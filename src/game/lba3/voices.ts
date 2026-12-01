import manifest from '../../../www/audio/lba3/manifest.json';

export interface SpokenLine { id?: string; speaker: string; text: string; }

/** Dialogue shares the game's audio context, unlocked once by the start button. */
export default class DialogueVoices {
    private files: { [id: string]: { file: string; text: string } } = manifest.lines;
    private buffers = new Map<string, Promise<AudioBuffer>>();
    private source: AudioBufferSourceNode;
    private gain: GainNode;
    private current: SpokenLine;
    private generation = 0;
    private offset = 0;
    private startedAt = 0;
    private paused = false;
    private resumePending = false;
    activated = false;
    state: 'idle' | 'loading' | 'playing' | 'blocked' | 'error' = 'idle';
    onChange = () => {};
    getVolume = () => .9;
    enabled = true;

    constructor(private context: AudioContext) {
        this.gain = context.createGain();
        this.gain.connect(context.destination);
    }

    get available() { return Object.keys(this.files).length > 0; }
    canPlay(line: SpokenLine) { return !!line?.id && this.files[line.id]?.text === line.text; }

    async activate() {
        // Resume inside the real click/key handler, before any fetch.
        try {
            await this.context.resume();
            if (this.context.state !== 'running') { this.setState('blocked'); return; }
            this.activated = true;
            if (this.current && !this.paused) { this.play(this.current); }
            else { this.onChange(); }
        } catch (_) { this.setState('blocked'); }
    }

    private load(line: SpokenLine) {
        if (!this.buffers.has(line.id)) {
            const url = new URL(`audio/lba3/${this.files[line.id].file}`, document.baseURI);
            const buffer = fetch(url.href).then((response) => {
                if (!response.ok) { throw new Error(`Voix introuvable : ${line.id}`); }
                return response.arrayBuffer();
            }).then(data => this.context.decodeAudioData(data));
            this.buffers.set(line.id, buffer);
            buffer.catch(() => this.buffers.delete(line.id));
        }
        return this.buffers.get(line.id);
    }

    play(line: SpokenLine) {
        this.stop();
        this.current = line;
        if (!this.enabled || !this.canPlay(line)) { return; }
        if (!this.activated || this.context.state !== 'running') {
            this.setState('blocked');
            return;
        }
        this.start();
    }

    private async start() {
        const generation = ++this.generation;
        this.setState('loading');
        try {
            const buffer = await this.load(this.current);
            if (generation !== this.generation || this.paused) { return; }
            const source = this.context.createBufferSource();
            source.buffer = buffer;
            this.gain.gain.value = Math.max(0, Math.min(1, this.getVolume()));
            source.connect(this.gain);
            this.source = source;
            this.startedAt = this.context.currentTime;
            source.onended = () => {
                source.disconnect();
                if (source === this.source) {
                    this.source = null;
                    this.offset = 0;
                    this.setState('idle');
                }
            };
            source.start(0, Math.min(this.offset, buffer.duration));
            this.setState('playing');
        } catch (_) {
            if (generation === this.generation) { this.setState('error'); }
        }
    }

    replay() {
        if (!this.activated || this.context.state !== 'running') { this.activate(); }
        else if (this.current) { this.play(this.current); }
    }

    pause() {
        this.resumePending = this.state === 'playing' || this.state === 'loading';
        this.paused = true;
        this.generation += 1;
        if (this.source) {
            this.offset += this.context.currentTime - this.startedAt;
            this.releaseSource();
        }
        this.setState('idle');
    }

    resume() {
        if (!this.paused) { return; }
        this.paused = false;
        if (this.resumePending && this.current && this.enabled && this.canPlay(this.current)) {
            const generation = this.generation;
            if (this.activated) {
                this.context.resume().then(() => {
                    if (generation === this.generation && !this.paused) { this.start(); }
                }).catch(() => this.setState('blocked'));
            }
            else { this.setState('blocked'); }
        }
    }

    stop() {
        this.generation += 1;
        this.releaseSource();
        this.current = null;
        this.offset = 0;
        this.paused = false;
        this.resumePending = false;
        this.setState('idle');
    }

    dispose() { this.stop(); this.gain.disconnect(); }

    private releaseSource() {
        if (!this.source) { return; }
        this.source.onended = null;
        this.source.stop();
        this.source.disconnect();
        this.source = null;
    }

    private setState(state: DialogueVoices['state']) { this.state = state; this.onChange(); }
}
