export interface PrisonSpokenLine { id: string; speaker: string; text: string; }
interface Recording { file: string; text: string; speaker: string; }

/** New original French performances, generated locally; never repurpose original dialogue. */
export class PrisonVoices {
    state = 'idle';
    activated = false;
    onChange = () => {};
    private manifest: Promise<{ lines: { [id: string]: Recording } }>;
    private source: AudioBufferSourceNode;
    private generation = 0;
    private current: PrisonSpokenLine;
    private buffers = new Map<string, Promise<AudioBuffer>>();
    private gain: GainNode;

    constructor(private context: AudioContext, private volume: () => number) {
        this.gain = context.createGain();
        this.gain.connect(context.destination);
        this.manifest = fetch('/audio/lba3/prison/manifest.json').then(response => {
            if (!response.ok) throw Error('Voix de la prison indisponibles');
            return response.json();
        });
        this.manifest.catch(() => {});
    }

    async activate() {
        try {
            await this.context.resume();
            this.activated = this.context.state === 'running';
            if (this.activated && this.current) this.play(this.current);
            this.onChange();
        } catch { this.state = 'blocked'; this.onChange(); }
    }

    async play(line: PrisonSpokenLine) {
        this.stop(); this.current = line;
        if (!this.activated || this.context.state !== 'running') {
            this.state = 'blocked'; this.onChange(); return;
        }
        const generation = ++this.generation;
        this.state = 'loading'; this.onChange();
        try {
            const manifest = await this.manifest;
            const entry = manifest.lines[line.id];
            if (!entry || entry.text !== line.text) throw Error('Enregistrement non correspondant : ' + line.id);
            if (!this.buffers.has(line.id)) {
                const buffer = fetch('/audio/lba3/prison/' + entry.file).then(response => {
                    if (!response.ok) throw Error('Voix manquante');
                    return response.arrayBuffer();
                }).then(bytes => this.context.decodeAudioData(bytes));
                this.buffers.set(line.id, buffer);
                buffer.catch(() => this.buffers.delete(line.id));
            }
            const buffer = await this.buffers.get(line.id);
            if (generation !== this.generation) return;
            const source = this.context.createBufferSource(); source.buffer = buffer;
            this.gain.gain.value = Math.max(0, Math.min(1, this.volume()));
            source.connect(this.gain); this.source = source;
            source.onended = () => {
                source.disconnect();
                if (this.source === source) { this.source = null; this.state = 'idle'; this.onChange(); }
            };
            source.start(); this.state = 'playing'; this.onChange();
        } catch {
            if (generation === this.generation) { this.state = 'error'; this.onChange(); }
        }
    }
    replay() { if (this.current) this.activate(); }
    stop() {
        this.generation++;
        if (this.source) { this.source.onended = null; this.source.stop(); this.source.disconnect(); this.source = null; }
        this.state = 'idle'; this.current = null;
    }
    dispose() { this.stop(); this.gain.disconnect(); }
}
