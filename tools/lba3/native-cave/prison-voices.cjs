'use strict';
const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const root = path.resolve(__dirname, '../../..');
require('ts-node').register({ transpileOnly: true });
const { PRISON_LINES, PRISON_VOICES } = require(path.join(root, 'src/game/lba3/nativeCave/prisonDialogues.ts'));
const dir = path.join(root, 'www/audio/lba3/prison');
fs.mkdirSync(dir, { recursive: true });
const revision = 'prison-20261130-theatrical-native-v2';
const oldManifest = path.join(dir, 'manifest.json');
const archive = path.join(dir, 'revisions', 'v1-original-smooth');
if (fs.existsSync(oldManifest) && !fs.existsSync(archive)) {
    fs.mkdirSync(archive, { recursive: true });
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isFile() && /\.(wav|json)$/.test(entry.name)) fs.copyFileSync(path.join(dir, entry.name), path.join(archive, entry.name));
    }
}
const source = { revision, engine: 'OmniVoice local, native LBA2 acting references', language: 'fr', voices: PRISON_VOICES, lines: PRISON_LINES };
fs.writeFileSync(path.join(dir, 'script.json'), JSON.stringify(source, null, 2));
const manifest = fs.existsSync(oldManifest) ? JSON.parse(fs.readFileSync(oldManifest)) : { lines: {} };
manifest.revision = revision; manifest.engine = source.engine; manifest.language = 'fr';
manifest.lines = Object.fromEntries(Object.entries(manifest.lines).filter(([id]) => PRISON_LINES.some(line => line.id === id)));
fs.writeFileSync(oldManifest, JSON.stringify(manifest, null, 2));
if (process.argv.includes('--prepare-only')) { console.log('PRISON_VOICE_SCRIPT', PRISON_LINES.length, Object.keys(PRISON_VOICES).length); process.exit(0); }
if (!process.argv.includes('--validate') && !process.argv.includes('--transcribe-samples')) {
    const { HQR } = require('@lbalab/hqr');
    const { parseTextLBA2 } = require(path.join(root, 'src/resources/parsers/text2'));
    const readArchive = name => {
        const bytes = fs.readFileSync(path.join(root, 'www/data/LBA2', name));
        return HQR.fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
    };
    const texts = readArchive('TEXT.HQR');
    const bank = parseTextLBA2({ getEntry: index => texts.entries[index].content }, 6, { index: 1, charmap: 'default' });
    const voices = readArchive('VOX/FR_000_AAC.VOX');
    const ffmpeg = require('ffmpeg-cli').path;
    const refDir = path.join(dir, 'references'); fs.mkdirSync(refDir, { recursive: true });
    const references = {};
    for (const [speaker, profile] of Object.entries(PRISON_VOICES)) {
        const text = bank[profile.referenceTextId];
        if (!text) throw Error('Missing native voice reference text: ' + speaker);
        const entry = voices.entries[text.index];
        const parts = [entry, ...(entry.hiddenEntries || [])].map((audio, part) => {
            const file = path.join(refDir, `${speaker}-${profile.referenceTextId}-${part}.m4a`);
            if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(audio.content));
            return file;
        });
        const output = path.join(refDir, speaker + '.wav');
        if (!fs.existsSync(output)) {
            const concat = parts.map((_, index) => `[${index}:a]`).join('') + `concat=n=${parts.length}:v=0:a=1[a]`;
            const converted = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...parts.flatMap(file => ['-i', file]),
                '-filter_complex', concat, '-map', '[a]', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', output], { windowsHide: true, encoding: 'utf8' });
            if (converted.status !== 0) throw Error(converted.stderr || String(converted.error));
        }
        references[speaker] = { file: 'references/' + speaker + '.wav', text: text.value.replace(/@/g, ' '),
            provenance: 'Locally imported LBA2 French game resources, VOX/FR_000_AAC.VOX; no new download',
            textArchive: 'TEXT.HQR', textBank: 0, textId: profile.referenceTextId, voiceEntry: text.index };
    }
    fs.writeFileSync(path.join(refDir, 'manifest.json'), JSON.stringify({ revision, references }, null, 2));
    console.log('PRISON_ACTING_REFERENCES', Object.keys(references).length);
    if (process.argv.includes('--references-only')) process.exit(0);
}
const python = path.join(root, '.tools/python/tools/python.exe');
const child = spawn(python, ['-u', path.join(__dirname, 'prison-voices.py'), ...process.argv.slice(2)], {
    cwd: root, stdio: 'inherit', windowsHide: true,
    env: { ...process.env, HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1',
        HF_HOME: path.join(root, '.tools/huggingface'), PYTHONIOENCODING: 'utf-8',
        TEMP: path.join(root, '.tools/tmp'), TMP: path.join(root, '.tools/tmp') }
});
child.on('error', error => { console.error(error.message); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = Number.isInteger(code) ? code : 1; });
