import { Camera, Vector3 } from 'three';

export type SoundKind = 'crystal' | 'plant' | 'orb' | 'creature';
export interface PianoVoice {
    note: number;
    start: number;
    duration: number;
    attack: number;
    velocity: number;
}

export type MusicBeat = 'bass' | 'rhythm' | 'melody' | 'pad';

// Every voice uses the same C major pentatonic lattice, including drag gestures.
const PENTATONIC = [0, 2, 4, 7, 9];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export function scaleFrequency(degree: number, octave = 4): number {
    const step = Math.round(degree);
    const semitone = PENTATONIC[((step % 5) + 5) % 5] + 12 * (octave + 1 + Math.floor(step / 5));
    return 440 * 2 ** ((semitone - 69) / 12);
}

/** Gesture-unlocked synthesis. Spatial voices and ambience share one safety bus. */
export class AudioManager {
    private pianoVoices: PianoVoice[] = [];
    private droneNotes: PianoVoice[] = [];
    private context?: AudioContext;
    private input?: GainNode;
    private master?: GainNode;
    private reverb?: ConvolverNode;
    private ambient?: GainNode;
    private droneGain?: GainNode;
    private windFilter?: BiquadFilterNode;
    private mutedValue = false;
    private resonance = 0;
    private activeVoices = 0;
    private epoch = 0;
    private nextBeat = 0;
    private beat = 0;
    private nextDrift = 0;
    private finalProgress = -1;
    private settled = false;
    private quietRecovery = 1;
    private recentNotes = [0, 2, 3, 1, 4, 2, 0, 3];
    private readonly transientVoices = new Set<{ oscillators: OscillatorNode[]; gain: GainNode }>();
    private readonly forward = new Vector3();
    private readonly up = new Vector3();
    private readonly cameraPosition = new Vector3();
    volume = 0.7;
    /** World uses this only for visual pulses; the matching note is already sounding. */
    onBeat?: (kind: MusicBeat, index: number) => void;

    constructor() {
        // Avoid playing behind another tab. The context is created only after a gesture.
        document.addEventListener('visibilitychange', () => {
            if (!this.context) return;
            if (document.hidden) void this.context.suspend().catch(() => {});
            else if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
        });
    }

    get ready(): boolean {
        return this.context?.state === 'running';
    }
    get muted(): boolean {
        return this.mutedValue;
    }

    async start(options: { atmosphere?: boolean } = {}): Promise<void> {
        if (!this.context) {
            this.context = new AudioContext({ latencyHint: 'interactive' });
            const context = this.context;
            this.input = context.createGain();
            this.input.gain.value = 0.52;
            const compressor = context.createDynamicsCompressor();
            compressor.threshold.value = -18;
            compressor.knee.value = 18;
            compressor.ratio.value = 5;
            compressor.attack.value = 0.003;
            compressor.release.value = 0.25;
            const limiter = context.createDynamicsCompressor();
            limiter.threshold.value = -3;
            limiter.knee.value = 0;
            limiter.ratio.value = 20;
            limiter.attack.value = 0.001;
            limiter.release.value = 0.12;
            this.master = context.createGain();
            this.master.gain.value = this.mutedValue ? 0 : this.volume;
            this.input.connect(compressor);
            compressor.connect(limiter);
            limiter.connect(this.master);
            this.master.connect(context.destination);

            this.reverb = context.createConvolver();
            const impulseLength = Math.floor(context.sampleRate * 2.6);
            const impulse = context.createBuffer(2, impulseLength, context.sampleRate);
            for (let channel = 0; channel < 2; channel++) {
                const samples = impulse.getChannelData(channel);
                for (let i = 0; i < impulseLength; i++) {
                    const fade = (1 - i / impulseLength) ** 3.6;
                    samples[i] = (Math.random() * 2 - 1) * fade * 0.5;
                }
            }
            this.reverb.buffer = impulse;
            const wet = context.createGain();
            wet.gain.value = 0.2;
            this.reverb.connect(wet);
            wet.connect(this.input);
            if (options.atmosphere !== false) this.createAtmosphere();
        }
        if (this.context.state === 'suspended') await this.context.resume();
    }

    note(kind: SoundKind, index: number, position: Vector3, velocity = 0.7, bend = 0): void {
        const degree = clamp(Math.round(index) + Math.round(bend), -5, 14);
        this.recentNotes.push(((degree % 10) + 10) % 10);
        this.recentNotes.shift();
        const octave = kind === 'orb' ? 2 : kind === 'creature' ? 3 : 4;
        this.synthesize(scaleFrequency(degree, octave), position, velocity, kind);
    }

    playNote(note: number, options: { position: Vector3; velocity?: number }): void {
        if (!Number.isInteger(note) || note < 0 || note > 127) {
            throw new RangeError('MIDI note must be an integer from 0 to 127.');
        }
        this.synthesize(
            440 * 2 ** ((note - 69) / 12),
            options.position,
            options.velocity ?? 0.65,
            'crystal',
        );
    }

    playChord(
        notes: readonly number[],
        options: { positions: readonly Vector3[]; velocity?: number },
    ): void {
        if (notes.length !== options.positions.length)
            throw new Error('Each note needs a spatial position.');
        for (const note of notes) {
            if (!Number.isInteger(note) || note < 0 || note > 127)
                throw new RangeError('Invalid MIDI note.');
        }
        const when = this.context?.currentTime ?? 0;
        notes.forEach((note, i) =>
            this.synthesize(
                440 * 2 ** ((note - 69) / 12),
                options.positions[i],
                options.velocity ?? 0.5,
                'crystal',
                when,
            ),
        );
    }

    playProgression(
        chords: readonly { notes: readonly number[]; positions: readonly Vector3[] }[],
        step = 1.6,
    ): number[] {
        if (
            !Number.isFinite(step) ||
            step < 0.5 ||
            chords.length > 8 ||
            chords.some(
                (c) =>
                    c.notes.length !== c.positions.length ||
                    c.notes.length > 6 ||
                    c.notes.some((n) => !Number.isInteger(n) || n < 0 || n > 127),
            )
        ) {
            throw new RangeError('Invalid progression schedule.');
        }
        if (!this.ready) return [];
        const start = this.currentTime + 0.04;
        return chords.map((chord, index) => {
            const when = start + index * step;
            chord.notes.forEach((note, voice) =>
                this.synthesize(
                    440 * 2 ** ((note - 69) / 12),
                    chord.positions[voice],
                    0.5,
                    'crystal',
                    when,
                ),
            );
            return when;
        });
    }

    get currentTime(): number {
        return this.context?.currentTime ?? 0;
    }

    playScale(
        notes: readonly number[],
        options: { positions: readonly Vector3[]; step?: number },
    ): number[] {
        const step = options.step ?? 0.55;
        if (
            notes.length !== options.positions.length ||
            notes.length > 16 ||
            !Number.isFinite(step) ||
            step < 0.1
        )
            throw new RangeError('Invalid scale schedule.');
        if (notes.some((note) => !Number.isInteger(note) || note < 0 || note > 127))
            throw new RangeError('Invalid MIDI note.');
        if (!this.ready) return [];
        const start = this.currentTime + 0.04;
        return notes.map((note, i) => {
            const when = start + i * step;
            this.synthesize(
                440 * 2 ** ((note - 69) / 12),
                options.positions[i],
                0.5,
                'crystal',
                when,
            );
            return when;
        });
    }

    /** Fundamental pitches only, timed against the same clock as the audio graph. */
    getPianoVoices(): PianoVoice[] {
        const now = this.currentTime;
        this.pianoVoices = this.pianoVoices.filter((voice) => now < voice.start + voice.duration);
        if (!this.ready || this.muted || this.volume === 0) return [];
        return [...this.droneNotes, ...this.pianoVoices].filter((voice) => now >= voice.start);
    }

    private trackPitch(
        frequency: number,
        start: number,
        duration: number,
        attack: number,
        velocity: number,
    ): void {
        this.pianoVoices.push({
            note: Math.round(69 + 12 * Math.log2(frequency / 440)),
            start,
            duration,
            attack,
            velocity,
        });
    }

    private synthesize(
        frequency: number,
        position: Vector3,
        velocity: number,
        kind: SoundKind,
        when?: number,
    ): void {
        const context = this.context;
        if (!context || context.state !== 'running' || !this.input || !this.reverb) return;
        if (this.activeVoices >= 48) return;
        const now = when ?? context.currentTime;
        const energy = clamp(velocity, 0.04, 1);
        const duration =
            kind === 'plant' ? 2.5 : kind === 'crystal' ? 2.1 : kind === 'orb' ? 0.55 : 0.7;

        const voice = context.createGain();
        voice.gain.setValueAtTime(0.0001, now);
        voice.gain.exponentialRampToValueAtTime(
            0.2 * energy,
            now + (kind === 'plant' ? 0.035 : 0.006),
        );
        voice.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        const spatial = context.createPanner();
        spatial.panningModel = 'HRTF';
        spatial.distanceModel = 'inverse';
        spatial.refDistance = 14;
        spatial.maxDistance = 100;
        spatial.rolloffFactor = 0.65;
        spatial.positionX.value = position.x;
        spatial.positionY.value = position.y;
        spatial.positionZ.value = position.z;
        voice.connect(spatial);
        spatial.connect(this.input);
        spatial.connect(this.reverb);

        const oscillators: OscillatorNode[] = [];
        const partialGains: GainNode[] = [];
        const partials = kind === 'crystal' ? [1, 2, 4] : kind === 'plant' ? [1, 2] : [1];
        for (let i = 0; i < partials.length; i++) {
            const oscillator = context.createOscillator();
            const partial = context.createGain();
            oscillator.type = kind === 'creature' ? 'triangle' : 'sine';
            oscillator.frequency.value = frequency * partials[i];
            partial.gain.value = i === 0 ? 1 : kind === 'crystal' ? 0.23 / i : 0.1;
            oscillator.connect(partial);
            partial.connect(voice);
            oscillator.start(now);
            oscillator.stop(now + duration + 0.05);
            oscillators.push(oscillator);
            partialGains.push(partial);
        }
        if (kind !== 'orb')
            this.trackPitch(frequency, now, duration, kind === 'plant' ? 0.035 : 0.006, energy);
        this.activeVoices++;
        const record = { oscillators, gain: voice };
        this.transientVoices.add(record);
        oscillators[0].onended = () => {
            for (const oscillator of oscillators) oscillator.disconnect();
            for (const partial of partialGains) partial.disconnect();
            voice.disconnect();
            spatial.disconnect();
            this.activeVoices = Math.max(0, this.activeVoices - 1);
            this.transientVoices.delete(record);
        };
    }

    private createAtmosphere(): void {
        const context = this.context!;
        this.ambient = context.createGain();
        this.ambient.gain.setValueAtTime(0, context.currentTime);
        this.ambient.gain.setTargetAtTime(0.7, context.currentTime, 2);
        this.ambient.connect(this.input!);
        this.ambient.connect(this.reverb!);
        this.droneGain = context.createGain();
        this.droneGain.gain.value = 0.055;
        this.droneGain.connect(this.ambient);
        for (const degree of [0, 3]) {
            const oscillator = context.createOscillator();
            oscillator.type = 'sine';
            oscillator.frequency.value = scaleFrequency(degree, 2);
            oscillator.connect(this.droneGain);
            oscillator.start();
            this.droneNotes.push({
                note: Math.round(69 + 12 * Math.log2(oscillator.frequency.value / 440)),
                start: context.currentTime,
                duration: Infinity,
                attack: 2,
                velocity: 0.12,
            });
        }
        const wind = context.createBufferSource();
        const texture = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
        const samples = texture.getChannelData(0);
        let smoothed = 0;
        for (let i = 0; i < samples.length; i++) {
            smoothed = (smoothed + (Math.random() * 2 - 1) * 0.025) / 1.025;
            samples[i] = smoothed;
        }
        wind.buffer = texture;
        wind.loop = true;
        this.windFilter = context.createBiquadFilter();
        this.windFilter.type = 'lowpass';
        this.windFilter.frequency.value = 420;
        const windGain = context.createGain();
        windGain.gain.value = 0.14;
        wind.connect(this.windFilter);
        this.windFilter.connect(windGain);
        windGain.connect(this.ambient);
        wind.start();
        this.nextBeat = context.currentTime + 1;
    }

    /** A soft generative voice. Timing stays on the same frame as its visual callback. */
    private musicVoice(
        degrees: number[],
        octave: number,
        amplitude: number,
        duration: number,
        attack: number,
        wave: OscillatorType = 'sine',
        pitched = true,
    ): void {
        const context = this.context;
        if (!context || !this.ambient || this.activeVoices >= 48) return;
        const now = context.currentTime;
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(0.0001, now);
        envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, amplitude), now + attack);
        envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        envelope.connect(this.ambient);
        const oscillators = degrees.map((degree) => {
            const oscillator = context.createOscillator();
            oscillator.type = wave;
            oscillator.frequency.value = scaleFrequency(degree, octave);
            if (pitched)
                this.trackPitch(
                    oscillator.frequency.value,
                    now,
                    duration,
                    attack,
                    Math.min(1, amplitude * 5),
                );
            oscillator.connect(envelope);
            oscillator.start(now);
            oscillator.stop(now + duration + 0.05);
            return oscillator;
        });
        const record = { oscillators, gain: envelope };
        this.transientVoices.add(record);
        this.activeVoices++;
        oscillators[0].onended = () => {
            for (const oscillator of oscillators) oscillator.disconnect();
            envelope.disconnect();
            this.transientVoices.delete(record);
            this.activeVoices = Math.max(0, this.activeVoices - 1);
        };
    }

    updateListener(camera: Camera): void {
        if (!this.context) return;
        const listener = this.context.listener;
        camera.getWorldPosition(this.cameraPosition);
        camera.getWorldDirection(this.forward);
        this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        const { x, y, z } = this.cameraPosition;
        if (listener.positionX) {
            const time = this.context.currentTime;
            listener.positionX.setTargetAtTime(x, time, 0.03);
            listener.positionY.setTargetAtTime(y, time, 0.03);
            listener.positionZ.setTargetAtTime(z, time, 0.03);
            listener.forwardX.setTargetAtTime(this.forward.x, time, 0.03);
            listener.forwardY.setTargetAtTime(this.forward.y, time, 0.03);
            listener.forwardZ.setTargetAtTime(this.forward.z, time, 0.03);
            listener.upX.setTargetAtTime(this.up.x, time, 0.03);
            listener.upY.setTargetAtTime(this.up.y, time, 0.03);
            listener.upZ.setTargetAtTime(this.up.z, time, 0.03);
        } else {
            listener.setPosition(x, y, z);
            listener.setOrientation(
                this.forward.x,
                this.forward.y,
                this.forward.z,
                this.up.x,
                this.up.y,
                this.up.z,
            );
        }
    }

    setResonance(level: number): void {
        this.resonance = clamp(level, 0, 1);
    }
    setMuted(muted: boolean): void {
        this.mutedValue = muted;
        this.syncVolume();
    }
    setVolume(volume: number): void {
        this.volume = clamp(volume, 0, 1);
        this.syncVolume();
    }
    private syncVolume(): void {
        if (this.context && this.master) {
            this.master.gain.setTargetAtTime(
                this.mutedValue ? 0 : this.volume,
                this.context.currentTime,
                0.045,
            );
        }
    }
    tick(dt: number): void {
        const context = this.context;
        if (!context || context.state !== 'running') return;
        this.epoch += Math.min(dt, 0.1);
        const now = context.currentTime;
        const isFinale = this.finalProgress >= 0 && this.finalProgress < 1;
        const level = isFinale ? 1 : this.resonance;
        // Last bars become quiet. A completed world can still be touched and played.
        if (this.settled) this.quietRecovery = Math.min(1, this.quietRecovery + dt / 28);
        const fade = isFinale
            ? 1 - clamp((this.finalProgress - 0.66) / 0.34, 0, 1) * 0.92
            : this.quietRecovery;
        this.ambient?.gain.setTargetAtTime((0.7 + level * 0.18) * fade, now, 0.5);
        if (now >= this.nextDrift) {
            this.nextDrift = now + 2.5 + Math.random() * 2;
            this.droneGain?.gain.setTargetAtTime(
                0.045 + Math.random() * 0.012 + level * 0.02,
                now,
                1.8,
            );
            this.windFilter?.frequency.setTargetAtTime(
                280 + Math.random() * 360 + level * 240,
                now,
                2,
            );
        }
        if (now < this.nextBeat) return;
        // Never catch up missed notes in a burst after a suspended tab.
        this.nextBeat = Math.max(this.nextBeat + 60 / 84, now + 0.15);
        const beat = this.beat++;
        const chord = Math.floor(beat / 16) % 2 === 0 ? [0, 2, 3] : [-1, 0, 2];
        if (level >= 0.25 && beat % 8 === 0) {
            this.musicVoice(chord, 3, 0.035 + level * 0.02, 5.8, 1.2);
            this.onBeat?.('pad', (chord[0] + 5) % 5);
        }
        if (level >= 0.5 && beat % 4 === 0) {
            this.musicVoice([chord[0]], 2, 0.11, 1.7, 0.05);
            this.onBeat?.('bass', (chord[0] + 5) % 5);
        }
        if (level >= 0.5 && beat % 2 === 0) {
            const degree = beat % 4 === 0 ? 0 : 3;
            this.musicVoice([degree], 2, 0.09, 0.2, 0.005, 'sine', false);
            this.onBeat?.('rhythm', degree);
        }
        if ((level >= 0.75 && beat % 2 === 1 && Math.random() > 0.2) || beat % 16 === 7) {
            const degree = this.recentNotes[Math.floor(beat / 2) % this.recentNotes.length];
            this.musicVoice([degree], 4, level >= 0.75 ? 0.05 : 0.024, 2.2, 0.015);
            this.onBeat?.('melody', degree);
        }
    }

    reset(): void {
        this.pianoVoices = [];
        this.resonance = 0;
        this.epoch = 0;
        this.beat = 0;
        this.finalProgress = -1;
        this.settled = false;
        this.quietRecovery = 1;
        this.recentNotes = [0, 2, 3, 1, 4, 2, 0, 3];
        if (this.context) {
            const now = this.context.currentTime;
            this.nextBeat = now + 1;
            for (const voice of this.transientVoices) {
                voice.gain.gain.cancelScheduledValues(now);
                voice.gain.gain.setTargetAtTime(0.0001, now, 0.025);
                for (const oscillator of voice.oscillators) oscillator.stop(now + 0.15);
            }
        }
    }

    finale(progress: number): void {
        if (this.settled) return;
        this.finalProgress = clamp(progress, 0, 1);
        if (this.finalProgress >= 1) {
            this.settled = true;
            this.quietRecovery = 0.08;
        }
    }
}
