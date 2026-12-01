const assert = require('assert');
require('ts-node/register/transpile-only');
const DialogueVoices = require('../../src/game/lba3/voices').default;
const script = require('../../src/game/lba3/dialogue.json');
const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
    const context = {
        state: 'suspended', currentTime: 0, sources: [],
        destination: {},
        createGain: () => ({gain: {value: 0}, connect() {}, disconnect() {}}),
        resume() { this.state = 'running'; return Promise.resolve(); },
        decodeAudioData: async () => ({duration: 10}),
        createBufferSource() {
            const source = {connect() {}, disconnect() {},
                start(when, offset) { this.offset = offset; this.started = true; },
                stop() { this.stopped = true; }};
            this.sources.push(source);
            return source;
        }
    };
    const voices = new DialogueVoices(context);
    return {context, voices};
}

(async () => {
    global.document = {baseURI: 'http://localhost:8080/'};
    global.fetch = async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(8)});
    const {context, voices} = fixture();
    voices.play(script.opening[0]);
    assert.strictEqual(voices.state, 'blocked', 'Do not silently discard the first line before activation');
    assert.strictEqual(context.sources.length, 0);
    await voices.activate(); await settle();
    assert.strictEqual(voices.state, 'playing', 'Activation starts the pending first line');
    context.currentTime = 2.25;
    voices.pause();
    assert(context.sources[0].stopped);
    voices.resume(); await settle();
    assert.strictEqual(context.sources[1].offset, 2.25, 'Resume at the paused position');
    context.sources[1].onended();
    voices.pause(); voices.resume(); await settle();
    assert.strictEqual(context.sources.length, 2, 'Pause after an ended voice must not replay it');

    let release;
    global.fetch = () => new Promise(resolve => { release = resolve; });
    voices.play(script.opening[1]);
    voices.play(script.opening[0]);
    await settle();
    const active = context.sources[context.sources.length - 1];
    release({ok: true, arrayBuffer: async () => new ArrayBuffer(8)});
    await settle(); await settle();
    assert.strictEqual(context.sources[context.sources.length - 1], active,
        'A delayed previous download must never interrupt the current speaker');

    voices.stop();
    global.fetch = async () => ({ok: false});
    voices.play(script.invitation[0]); await settle();
    assert.strictEqual(voices.state, 'error', 'Missing audio is reported instead of silently ignored');
    global.fetch = async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(8)});
    voices.replay(); await settle();
    assert.strictEqual(voices.state, 'playing', 'Failed downloads can be retried');
    voices.dispose();
    assert.strictEqual(voices.state, 'idle');
    console.log('Voice playback: activation, pause/resume, stale downloads, error recovery passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
