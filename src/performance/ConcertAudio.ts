import type { Arrangement, HarmonySpan, Instrument, PerformanceNote } from './Arrangement.ts';
import bank from '../../assets/manifest/performance-samples.json' with { type: 'json' };

interface Sample {
    instrument: string;
    file: string;
    midi: number;
    recordedMidi?: number;
    loopStart?: number;
    loopEnd?: number;
}

interface Part {
    key: string;
    held: boolean;
    notes: PerformanceNote[];
    cursor: number;
    harmony?: readonly HarmonySpan[];
    began: number;
    pan: number;
}

interface Voice {
    source: AudioScheduledSourceNode;
    envelope: GainNode;
    panner: StereoPannerNode;
    part: Part;
    note: PerformanceNote;
    start: number;
    end: number;
    level: number;
    attack: number;
}

export interface ConcertCue {
    key: string;
    instrument: Instrument;
    midi: number;
    velocity: number;
    duration: number;
}

const lookAhead = 0.14;
export const voiceLimit = 48;
const releaseTime = 0.19;
const samples: readonly Sample[] = bank.samples;
const amplitude: Record<Instrument, number> = {
    bass: 0.45,
    brass: 0.3,
    drums: 0.38,
    flute: 0.3,
    guitar: 0.52,
    organ: 0.25,
    pad: 0.24,
    piano: 0.55,
    sax: 0.3,
    strings: 0.36,
    synth: 0.24,
    tine: 0.37,
    reed: 0.29,
    'amp-guitar': 0.4,
};

const driveCurve = Float32Array.from(
    { length: 1025 },
    (_, i) => Math.tanh(2.6 * (i / 512 - 1)) / Math.tanh(2.6),
);

const spectra: Partial<Record<Instrument, number[]>> = {
    pad: [1, 0.2, 0.18, 0.06, 0.06],
    organ: [1, 0.48, 0.11, 0.3, 0.05, 0.12],
    synth: [1, 0.3, 0.13, 0.09, 0.07, 0.04, 0.02],
    tine: [1, 0.32, 0.06, 0.13, 0.025, 0.1, 0.03],
    reed: [0.82, 0.69, 0.32, 0.41, 0.16, 0.18, 0.08, 0.1],
};

function roomImpulse(context: BaseAudioContext) {
    const length = Math.ceil(context.sampleRate * 0.56);
    const impulse = context.createBuffer(2, length, context.sampleRate);
    let seed = 82;
    for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const noise = seed / 0x80000000 - 1;
            data[i] = i < context.sampleRate * 0.016 ? 0 : noise * (1 - i / length) ** 4;
        }
    }
    return impulse;
}

export class ConcertAudio {
    private context?: BaseAudioContext;
    private bus?: GainNode;
    private master?: GainNode;
    private buffers = new Map<string, AudioBuffer>();
    private waves = new Map<string, PeriodicWave>();
    private parts = new Map<string, Part>();
    private voices = new Set<Voice>();
    private cues: { at: number; voice: Voice; cue: ConcertCue }[] = [];
    private loading?: Promise<void>;
    private clock?: ReturnType<typeof setInterval>;
    private volume = 0.8;
    private muted = false;
    private disposed = false;

    constructor(
        private onNote: (cue: ConcertCue) => void = () => {},
        context?: BaseAudioContext,
    ) {
        this.context = context;
    }

    async start() {
        if (this.disposed) return;
        const context = (this.context ??= new AudioContext({ latencyHint: 'interactive' }));
        if (!this.bus) this.connect(context);
        const resume =
            'resume' in context && !('startRendering' in context) && context.state === 'suspended'
                ? (context as AudioContext).resume()
                : Promise.resolve();
        this.loading ??= this.loadSamples(context);
        await Promise.all([resume, this.loading]);
    }

    private connect(context: BaseAudioContext) {
        this.bus = context.createGain();
        const reverb = context.createConvolver();
        reverb.buffer = roomImpulse(context);
        const wet = context.createGain();
        wet.gain.value = 0.11;
        const compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -15;
        compressor.knee.value = 8;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.16;
        const limiter = context.createWaveShaper();
        limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => {
            const x = i / 1024 - 1;
            return 0.9 * Math.tanh(x / 0.9);
        });
        this.master = context.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.bus.connect(compressor);
        this.bus.connect(reverb).connect(wet).connect(compressor);
        compressor.connect(limiter).connect(this.master).connect(context.destination);
    }

    private async loadSamples(context: BaseAudioContext) {
        // The first note still plays if input arrives before decoding or an asset is unavailable.
        await Promise.allSettled(
            samples.map(async (sample) => {
                const base = import.meta.env?.BASE_URL ?? './';
                const response = await fetch(base + sample.file);
                if (!response.ok) throw new Error('Sample unavailable: ' + sample.file);
                const buffer = await context.decodeAudioData(await response.arrayBuffer());
                if (!this.disposed) this.buffers.set(sample.file, buffer);
            }),
        );
    }

    play(key: string, arrangement: Arrangement, pan = 0) {
        if (!this.context || !this.bus || !arrangement.notes.length || this.disposed) return;
        this.stopPart(key, 0.06);
        const part: Part = {
            key,
            held: arrangement.held,
            harmony: arrangement.harmony,
            began: this.context.currentTime,
            notes: [...arrangement.notes].sort((a, b) => a.start - b.start),
            cursor: 0,
            pan: Math.max(-1, Math.min(1, pan)),
        };
        this.parts.set(key, part);
        this.update();
        if (!this.clock && !('startRendering' in this.context)) {
            this.clock = setInterval(() => this.update(), 30);
        }
    }

    release(key: string) {
        if (this.parts.get(key)?.held) this.stopPart(key, releaseTime);
    }

    releaseAll() {
        for (const key of this.parts.keys()) this.stopPart(key, releaseTime);
    }

    private stopPart(key: string, tail: number) {
        const part = this.parts.get(key);
        if (!part || !this.context) return;
        this.parts.delete(key);
        this.cues = this.cues.filter((item) => item.voice.part !== part);
        for (const voice of this.voices) {
            if (voice.part === part) this.fadeVoice(voice, this.context.currentTime, tail);
        }
    }

    private fadeVoice(voice: Voice, now: number, tail: number) {
        if (voice.end <= now) return;
        // Lookahead may already have queued the next note of a rolled chord.
        // A key-up before that onset must cancel it before its source can start.
        if (voice.start > now) {
            voice.source.stop(now);
            voice.end = now;
            return;
        }
        const param = voice.envelope.gain;
        const horizon = Math.min(voice.end, now + tail);
        // Preserve the current envelope on early key-up, including an attack still in flight.
        if (typeof param.cancelAndHoldAtTime === 'function') {
            param.cancelAndHoldAtTime(now);
        } else {
            param.cancelScheduledValues(now);
            const attackFraction = Math.max(0, Math.min(1, (now - voice.start) / voice.attack));
            param.setValueAtTime(voice.level * attackFraction, now);
        }
        param.linearRampToValueAtTime(0, horizon);
        voice.source.stop(horizon + 0.002);
        voice.end = horizon;
    }

    update() {
        if (!this.context) return;
        const now = this.context.currentTime;
        for (const part of this.parts.values()) {
            while (part.cursor < part.notes.length) {
                const note = part.notes[part.cursor];
                const start = part.began + note.start;
                if (start > now + lookAhead) break;
                part.cursor++;
                const end = start + note.duration;
                if (end <= now) continue;
                const voice = this.sound(part, note, Math.max(start, now), end);
                this.cues.push({
                    at: start,
                    voice,
                    cue: {
                        key: part.key,
                        midi: note.midi,
                        instrument: note.instrument,
                        velocity: note.velocity,
                        duration: note.duration,
                    },
                });
            }
        }
        const future = [];
        for (const item of this.cues) {
            if (item.at <= now) this.onNote(item.cue);
            else future.push(item);
        }
        this.cues = future;
        for (const [key, part] of this.parts) {
            if (part.held || part.cursor < part.notes.length) continue;
            if (![...this.voices].some((voice) => voice.part === part)) this.parts.delete(key);
        }
        if (!this.parts.size && !this.cues.length && this.clock) {
            clearInterval(this.clock);
            this.clock = undefined;
        }
    }

    private sound(part: Part, note: PerformanceNote, start: number, end: number) {
        const context = this.context!;
        if (this.voices.size >= voiceLimit) {
            // Prefer a voice already in its release. A short crossfade avoids a discontinuity.
            let victim: Voice | undefined;
            for (const voice of this.voices) {
                if (!victim || voice.end < victim.end) victim = voice;
            }
            if (victim) {
                this.fadeVoice(victim, context.currentTime, 0.012);
                this.voices.delete(victim);
                this.cues = this.cues.filter((item) => item.voice !== victim);
            }
        }
        const source = this.sourceFor(note);
        const envelope = context.createGain();
        const panner = context.createStereoPanner();
        const attack =
            note.instrument === 'pad' ? 0.055 : note.instrument === 'reed' ? 0.032 : 0.006;
        const level =
            (amplitude[note.instrument] * Math.min(1, Math.max(0, note.velocity))) /
            Math.sqrt(1 + this.voices.size * 0.08);
        panner.pan.value = part.pan * 0.65;
        let color: AudioNode | undefined;
        if (note.instrument === 'amp-guitar') {
            const drive = context.createWaveShaper();
            drive.curve = driveCurve;
            color = drive;
        } else if (note.instrument === 'tine') {
            // Hammer attack is bright. Upper partials fall away as the tine rings.
            const filter = context.createBiquadFilter();
            filter.type = 'lowpass';
            const fundamental = 440 * 2 ** ((note.midi - 69) / 12);
            filter.frequency.setValueAtTime(Math.min(10000, fundamental * 12), start);
            filter.frequency.setTargetAtTime(fundamental * 1.55, start + 0.01, 0.16);
            color = filter;
        }
        if (color) source.connect(color).connect(envelope);
        else source.connect(envelope);
        envelope.connect(panner).connect(this.bus!);
        const peak = Math.min(start + attack, end);
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(level, peak);
        const tail = note.instrument === 'drums' ? 0.07 : releaseTime;
        if (Number.isFinite(end)) {
            envelope.gain.setValueAtTime(level, end);
            envelope.gain.linearRampToValueAtTime(0, end + tail);
        }
        const voice: Voice = {
            source,
            envelope,
            panner,
            part,
            note,
            start,
            end: end + tail,
            level,
            attack,
        };
        this.voices.add(voice);
        source.onended = () => {
            this.voices.delete(voice);
            source.disconnect();
            color?.disconnect();
            envelope.disconnect();
            panner.disconnect();
        };
        source.start(start);
        if (Number.isFinite(end)) source.stop(end + tail + 0.002);
        return voice;
    }

    private sourceFor(note: PerformanceNote): AudioScheduledSourceNode {
        const context = this.context!;
        let sample: Sample | undefined;
        const sampleFamily = note.instrument === 'amp-guitar' ? 'guitar' : note.instrument;
        for (const item of samples) {
            if (item.instrument !== sampleFamily || !this.buffers.has(item.file)) continue;
            if (!sample || Math.abs(item.midi - note.midi) < Math.abs(sample.midi - note.midi))
                sample = item;
        }
        if (sample) {
            const player = context.createBufferSource();
            player.buffer = this.buffers.get(sample.file)!;
            player.playbackRate.value =
                note.instrument === 'drums'
                    ? 1
                    : 2 ** ((note.midi - (sample.recordedMidi ?? sample.midi)) / 12);
            if (sample.loopStart !== undefined && sample.loopEnd !== undefined) {
                player.loop = true;
                player.loopStart = sample.loopStart;
                player.loopEnd = sample.loopEnd;
            }
            return player;
        }
        const oscillator = context.createOscillator();
        const partials = spectra[note.instrument] ?? [1, 0.27, 0.08, 0.045];
        let wave = this.waves.get(note.instrument);
        if (!wave) {
            wave = context.createPeriodicWave(
                new Float32Array(partials.length + 1),
                new Float32Array([0, ...partials]),
            );
            this.waves.set(note.instrument, wave);
        }
        oscillator.setPeriodicWave(wave);
        oscillator.frequency.value = 440 * 2 ** ((note.midi - 69) / 12);
        return oscillator;
    }

    setMuted(muted: boolean) {
        this.muted = muted;
        this.setVolume(this.volume);
    }

    setVolume(volume: number) {
        this.volume = Math.min(1, Math.max(0, volume));
        if (this.master && this.context) {
            this.master.gain.setTargetAtTime(
                this.muted ? 0 : this.volume,
                this.context.currentTime,
                0.015,
            );
        }
    }

    get activeHarmony(): HarmonySpan | undefined {
        const now = this.context?.currentTime ?? 0;
        let held: HarmonySpan | undefined;
        let sequenced: HarmonySpan | undefined;
        // Parts retain keydown order. Reattacking a key moves its new part to the end.
        for (const part of this.parts.values()) {
            const span = part.harmony?.find(
                (s) => now >= part.began + s.start && now < part.began + s.end,
            );
            if (!span) continue;
            if (part.held) held = span;
            else sequenced = span;
        }
        return held ?? sequenced;
    }

    /** Pitch center and intensity of sustained expression voices that have reached their onset. */
    get heldExpression() {
        const now = this.context?.currentTime ?? 0;
        let weight = 0,
            pitches = 0,
            strength = 0;
        for (const voice of this.voices) {
            if (
                !voice.part.held ||
                voice.part.harmony ||
                voice.start > now ||
                voice.end !== Infinity
            )
                continue;
            const { midi, velocity } = voice.note;
            weight += velocity;
            pitches += midi * velocity;
            strength = Math.max(strength, velocity);
        }
        return weight > 0 ? { midi: pitches / weight, strength } : undefined;
    }

    get activeNotes(): number[] {
        const now = this.context?.currentTime ?? 0;
        const notes = new Set<number>();
        for (const voice of this.voices) {
            if (voice.note.instrument !== 'drums' && voice.start <= now && voice.end > now) {
                notes.add(voice.note.midi);
            }
        }
        return [...notes];
    }

    get stats() {
        return { voices: this.voices.size, samples: this.buffers.size, parts: this.parts.size };
    }

    dispose() {
        this.disposed = true;
        this.releaseAll();
        if (this.clock) clearInterval(this.clock);
        this.bus?.disconnect();
        this.master?.disconnect();
        this.buffers.clear();
        if (this.context && 'close' in this.context) void (this.context as AudioContext).close();
    }
}
