const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const {HQR} = require('@lbalab/hqr');
const ffmpeg = require('ffmpeg-cli').path;
require('ts-node/register/transpile-only');
const {parseTextLBA2} = require('../../src/resources/parsers/text2');
const root = path.resolve(__dirname, '../..');
const destination = path.join(root, '.tools/voice-references');
fs.mkdirSync(destination, {recursive: true});
const read = (file) => {
    const bytes = fs.readFileSync(path.join(root, 'www/data/LBA2', file));
    return HQR.fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
};
const textArchive = read('TEXT.HQR');
const bank = parseTextLBA2({getEntry: index => textArchive.entries[index].content}, 6,
    {index: 1, charmap: 'default'});
const voices = read('VOX/FR_000_AAC.VOX');
// Text ids and speakers verified against the original scene scripts.
const definitions = {
    Twinsen: {name: 'twinsen', ids: [24, 117], origin: 'LBA2 FR, Twinsen, text ids 24 and 117'},
    'Le Grobo': {name: 'grobo', ids: [74, 75], origin: 'LBA2 FR, grobo_with_hat, scene 7 actor 2'},
    Arthur: {name: 'arthur', ids: [376], origin: 'LBA2 FR, quetch_in_love, scene 45 actor 5'},
    Luc: {name: 'luc', ids: [47], origin: 'LBA2 FR, Luc, scene 3 actor 5'}
};
const references = {};
for (const [speaker, definition] of Object.entries(definitions)) {
    const files = [];
    for (const id of definition.ids) {
        const line = bank[id];
        const entry = voices.entries[line.index];
        for (const [part, audio] of [entry, ...(entry.hiddenEntries || [])].entries()) {
            const file = path.join(destination, `${definition.name}-${id}-${part}.m4a`);
            fs.writeFileSync(file, Buffer.from(audio.content));
            files.push(file);
        }
    }
    const output = path.join(destination, `${definition.name}.wav`);
    const inputs = files.flatMap(file => ['-i', file]);
    const concat = files.map((_, i) => `[${i}:a]`).join('') + `concat=n=${files.length}:v=0:a=1[a]`;
    const result = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...inputs,
        '-filter_complex', concat, '-map', '[a]', '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', output],
        {windowsHide: true, encoding: 'utf8'});
    if (result.status !== 0) { throw new Error(result.stderr || String(result.error)); }
    references[speaker] = {audio: output, text: definition.ids.map(id => bank[id].value).join(' '),
        origin: definition.origin};
    console.log(`${speaker}: ${references[speaker].origin}`);
}
fs.writeFileSync(path.join(destination, 'references.json'), JSON.stringify(references, null, 2));
console.log('French game voice references extracted locally.');
