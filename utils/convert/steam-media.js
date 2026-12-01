'use strict';

// Import the extracted Common folders shipped with the current Steam Classic games.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');
const { HQR, HQREntry, HQRVirtualEntry, CompressionType } = require('@lbalab/hqr');
const ffmpeg = require('ffmpeg-cli').path;
const game = process.argv[2];
if (!['LBA', 'LBA2'].includes(game)) { throw new Error('Specify LBA or LBA2'); }
const base = path.resolve(__dirname, '../../www/data', game);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), `lba-media-${game}-`));
const toArrayBuffer = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
let serial = 0;

function run(args) {
    return new Promise((resolve, reject) => {
        const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...args], { windowsHide: true });
        let error = '';
        child.stderr.on('data', chunk => { error = (error + chunk).slice(-8000); });
        child.on('error', reject);
        child.on('close', code => code === 0 ? resolve() : reject(new Error(`FFmpeg failed (${code}): ${error}`)));
    });
}

async function pool(items, task, concurrency = 6) {
    let cursor = 0;
    const results = new Array(items.length);
    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
        while (cursor < items.length) {
            const index = cursor++;
            results[index] = await task(items[index], index);
        }
    }));
    return results;
}

async function audioEntry(entry) {
    const id = serial++;
    const input = path.join(temp, `${id}.${game === 'LBA2' ? 'wav' : 'voc'}`);
    const output = path.join(temp, `${id}.m4a`);
    const bytes = Buffer.from(new Uint8Array(entry.content));
    bytes[0] = game === 'LBA2' ? 0x52 : 0x43;
    fs.writeFileSync(input, bytes);
    try {
        await run(['-threads', '1', '-i', input, '-vn', '-c:a', 'aac', '-b:a', '128k', '-threads', '1', output]);
        return new HQREntry(toArrayBuffer(fs.readFileSync(output)), CompressionType.NONE);
    } finally {
        fs.rmSync(input, { force: true }); fs.rmSync(output, { force: true });
    }
}

async function archive(input, output) {
    if (fs.existsSync(output)) { console.log(`Already converted: ${path.relative(base, output)}`); return; }
    const source = HQR.fromArrayBuffer(toArrayBuffer(fs.readFileSync(input)));
    const target = new HQR();
    let completed = 0;
    target.entries = await pool(source.entries, async entry => {
        if (!entry || entry instanceof HQRVirtualEntry) { return null; }
        const converted = await audioEntry(entry);
        for (const hidden of entry.hiddenEntries) { converted.hiddenEntries.push(await audioEntry(hidden)); }
        completed++;
        if (completed % 100 === 0) { console.log(`${path.basename(input)}: ${completed}/${source.entries.length}`); }
        return converted;
    });
    source.entries.forEach((entry, index) => {
        if (entry instanceof HQRVirtualEntry) {
            target.entries[index] = new HQRVirtualEntry(target, entry.target, entry.metadata);
        }
    });
    fs.writeFileSync(`${output}.tmp`, Buffer.from(target.toArrayBuffer()));
    fs.renameSync(`${output}.tmp`, output);
    console.log(`Converted ${path.relative(base, output)} (${source.entries.length} entries)`);
}

async function music() {
    const folder = path.join(base, game === 'LBA2' ? 'MUSIC' : 'MIDI');
    const outputFolder = path.join(base, 'MUSIC');
    fs.mkdirSync(outputFolder, { recursive: true });
    const files = fs.readdirSync(folder).filter(name => /\.(ogg|mp3|wav)$/i.test(name));
    await pool(files, async file => {
        let name;
        if (game === 'LBA') {
            const match = /^LBA1-(\d+)\.mp3$/i.exec(file);
            if (!match) { return; }
            name = `mus_${String(Number(match[1]) - 1).padStart(2, '0')}`;
        } else {
            name = path.parse(file).name.toUpperCase().replace(/^TRACK(\d+)$/, 'TADPCM$1');
        }
        const output = path.join(outputFolder, `${name}.m4a`);
        if (fs.existsSync(output)) { return; }
        // Decode OGG to PCM first: direct OGG->AAC can stutter in browser Web Audio.
        const wav = path.join(temp, `music-${serial++}.wav`);
        const pending = path.join(temp, `music-${serial++}.m4a`);
        try {
            await run(['-i', path.join(folder, file), '-c:a', 'pcm_s16le', wav]);
            await run(['-i', wav, '-c:a', 'aac', '-b:a', '128k', pending]);
            fs.copyFileSync(pending, output);
        } finally { fs.rmSync(wav, { force: true }); fs.rmSync(pending, { force: true }); }
        console.log(`Converted MUSIC/${name}.m4a`);
    }, 3);
}

async function videos() {
    if (game !== 'LBA2') { return; } // The upstream engine does not support LBA1 FLA video.
    const folder = path.join(base, 'VIDEO');
    const source = HQR.fromArrayBuffer(toArrayBuffer(fs.readFileSync(path.join(folder, 'VIDEO.HQR'))));
    for (let index = 0; index < source.entries.length; index++) {
        const entry = source.entries[index];
        if (!entry) { continue; }
        const name = `VIDEO${String(index + 1).padStart(2, '0')}`;
        const input = path.join(temp, `${name}.smk`);
        fs.writeFileSync(input, Buffer.from(entry.content));
        try {
            const tracks = index + 1 === 17 ? [['EN', 4], ['DE', 3], ['FR', 2]] : [['', -1]];
            for (const [language, track] of tracks) {
                const output = path.join(folder, `${name}${language ? `_${language}` : ''}.mp4`);
                if (fs.existsSync(output)) { continue; }
                const maps = track === -1 ? [] : ['-filter_complex', `[0:1][0:${track}]amerge=inputs=2[mix]`, '-map', '0:v:0', '-map', '[mix]'];
                const pending = path.join(temp, `${path.basename(output)}`);
                await run(['-i', input, ...maps, '-c:v', 'libx264', '-preset', 'fast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', pending]);
                fs.copyFileSync(pending, output);
                fs.unlinkSync(pending);
                console.log(`Converted ${path.basename(output)}`);
            }
        } finally { fs.rmSync(input, { force: true }); }
    }
}

async function main() {
    await archive(path.join(base, 'SAMPLES.HQR'), path.join(base, 'SAMPLES_AAC.HQR'));
    await music();
    const voices = path.join(base, 'VOX');
    // Convert startup banks first, then the remaining dialogue archives.
    const files = fs.readdirSync(voices).filter(name => /\.vox$/i.test(name) && !/_AAC\.VOX$/i.test(name));
    files.sort((a,b) => Number(!/_(000|GAM)\./i.test(a)) - Number(!/_(000|GAM)\./i.test(b)) || a.localeCompare(b));
    for (const name of files) { await archive(path.join(voices, name), path.join(voices, name.replace(/\.vox$/i, '_AAC.VOX'))); }
    await videos();
    fs.rmdirSync(temp);
    console.log(`${game}: all media ready`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
