const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const script = require(path.join(root, 'src/game/lba3/dialogue.json'));
const audioRoot = path.join(root, 'www/audio/lba3');
const manifest = require(path.join(audioRoot, 'manifest.json'));
assert.strictEqual(manifest.engine, 'OmniVoice');
let count = 0;
for (const line of [...script.opening, ...script.invitation, ...script.home, ...script.residents]) {
    const entry = manifest.lines[line.id];
    assert(entry, `Missing voice: ${line.id}`);
    assert.strictEqual(entry.text, line.text, `Outdated recording: ${line.id}`);
    if (script.voices[line.speaker].requires_reference) {
        assert(entry.reference && entry.reference.startsWith('LBA2 FR,'),
            `Original French voice reference required for ${line.speaker}`);
    }
    const file = fs.readFileSync(path.join(audioRoot, entry.file));
    assert.strictEqual(file.toString('ascii', 0, 4), 'RIFF');
    assert.strictEqual(file.toString('ascii', 8, 12), 'WAVE');
    let rate, channels, bits, samples;
    for (let offset = 12; offset + 8 <= file.length;) {
        const type = file.toString('ascii', offset, offset + 4);
        const size = file.readUInt32LE(offset + 4);
        if (type === 'fmt ') {
            assert.strictEqual(file.readUInt16LE(offset + 8), 1, 'Expected PCM audio');
            channels = file.readUInt16LE(offset + 10);
            rate = file.readUInt32LE(offset + 12);
            bits = file.readUInt16LE(offset + 22);
        }
        if (type === 'data') { samples = file.subarray(offset + 8, offset + 8 + size); }
        offset += 8 + size + size % 2;
    }
    assert.strictEqual(rate, 24000);
    assert.strictEqual(channels, 1);
    assert.strictEqual(bits, 16);
    const seconds = samples.length / 2 / rate;
    assert(seconds > .5 && seconds < 30, `Invalid duration: ${line.id}`);
    let energy = 0;
    for (let i = 0; i < samples.length; i += 2) {
        const value = samples.readInt16LE(i) / 32768;
        energy += value * value;
    }
    assert(Math.sqrt(energy / (samples.length / 2)) > .005, `Silent voice: ${line.id}`);
    count += 1;
}
console.log(`${count} OmniVoice recordings: matching French text, valid audible PCM audio.`);
