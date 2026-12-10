import type { Arrangement, HarmonySpan, Instrument, PerformanceNote } from './Arrangement.ts';
import type { RegionId } from './Profiles.ts';
import bank from '../../assets/manifest/performance-samples.json' with { type: 'json' };

interface Sample {
    instrument: string;
    file: string;
    midi: number;
    recordedMidi?: number;
    loopStart?: number;
    loopEnd?: number;
}

export interface PassagePlayback {
    key: '8' | '9' | '0';
    region: RegionId;
    start: number;
    elapsed: number;
    duration: number;
    beatSeconds: number;
    strength: number;
}

interface PassageInstance {
    key: PassagePlayback['key'];
    region: RegionId;
    duration: number;
    beatSeconds: number;
    scoreEnd: number;
    presentedStart?: number;
    releaseAt: number;
    releaseDuration: number;
}

interface Part {
    key: string;
    held: boolean;
    notes: PerformanceNote[];
    cursor: number;
    harmony?: readonly HarmonySpan[];
    began: number;
    until: number;
    pan: number;
    passage?: PassageInstance;
    chordRelease?: number;
    entrance?: boolean;
    tapGate?: number;
    onStart?: (at: number) => void;
}

interface Request {
    key: string;
    at: number;
    pan: number;
    tapGate: number;
    tapped: boolean;
    make: (at: number) => Arrangement | undefined;
    onStart: (at: number) => void;
    staged?: Part;
    nextBoundary?: (now: number) => number;
}

function launchOrder(key: string) {
    if (/^[890]$/.test(key)) return 0;
    return /^[1-7]$/.test(key) ? 1 : 2;
}

interface Voice {
    source: AudioScheduledSourceNode;
    envelope: GainNode;
    panner: StereoPannerNode;
    part: Part;
    note: PerformanceNote;
    start: number;
    end: number;
    releaseAt: number;
    originalReleaseEnd?: number;
    fallbackFade?: { at: number; level: number; softened: boolean };
    level: number;
    attack: number;
}

export interface ConcertCue {
    at: number;
    key: string;
    instrument: Instrument;
    midi: number;
    velocity: number;
    duration: number;
}

const lookAhead = 0.14;
export const voiceLimit = 48;
const releaseTime = 0.19;
// Played chords share one damper time across their voices. Plucked and electronic
// attacks clear sooner than bowed strings, leaving room for the next chord.
const chordReleaseTimes: Partial<Record<Instrument, number>> = {
    piano: 0.29,
    guitar: 0.27,
    'amp-guitar': 0.25,
    strings: 0.335,
    synth: 0.24,
    organ: 0.25,
    tine: 0.295,
    reed: 0.28,
};

const tailKneeTime = 0.8;
const tailKneeGain = 0.14;

function rampRelease(gain: AudioParam, start: number, end: number, chordLevel?: number) {
    if (chordLevel !== undefined) {
        // Ease the final fifth down from a quiet level before stopping the source.
        gain.linearRampToValueAtTime(
            chordLevel * tailKneeGain,
            start + (end - start) * tailKneeTime,
        );
    }
    gain.linearRampToValueAtTime(0, end);
}

function envelopeLevelAt(voice: Voice, time: number) {
    const fade = voice.fallbackFade;
    if (!fade || time < fade.at) {
        return voice.level * Math.max(0, Math.min(1, (time - voice.start) / voice.attack));
    }
    const fraction = (time - fade.at) / (voice.end - fade.at);
    if (!fade.softened) return fade.level * (1 - fraction);
    const gain =
        fraction <= tailKneeTime
            ? 1 - ((1 - tailKneeGain) * fraction) / tailKneeTime
            : (tailKneeGain * (1 - fraction)) / (1 - tailKneeTime);
    return fade.level * gain;
}
const passageTravelFade = 0.6;
const passageRestartFade = 0.16;
const passageAfterglow = 0.48;
const singlePassageGain = 0.82;
const previewGain = 0.7;
const noPassages: readonly PassagePlayback[] = [];
// DynamicsCompressorNode inserts a fixed 6 ms look-ahead in the master signal path.
const compressorDelay = 0.006;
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

function playbackRunning(context: BaseAudioContext) {
    return 'startRendering' in context || context.state === 'running';
}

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
    private accompaniment?: GainNode;
    private accompanimentLayers = 0;
    private illuminated = new Map<string, PassageInstance>();
    private buffers = new Map<string, AudioBuffer>();
    private waves = new Map<string, PeriodicWave>();
    private parts = new Map<string, Part>();
    private pending = new Map<string, Request>();
    private voices = new Set<Voice>();
    private previews = new Map<Exclude<RegionId, 'origin'>, Part>();
    private previewVoices = new Set<Voice>();
    private previewOnsets = new Map<Part, number>();
    private tails = new Set<Voice>();
    private cues: { at: number; voice: Voice; cue: ConcertCue }[] = [];
    private loading?: Promise<void>;
    private clock?: ReturnType<typeof setInterval>;
    private volume = 0.8;
    private muted = false;
    private disposed = false;
    private listeningForState = false;
    private wasRunning = false;
    private generation = 0;

    onInterrupted?: () => void;

    private readonly stateChanged = () => {
        const running = this.context?.state === 'running';
        if (this.wasRunning && !running) {
            this.releaseAll();
            this.onInterrupted?.();
        }
        this.wasRunning = running;
    };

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
        if (!this.listeningForState && !('startRendering' in context) && context.addEventListener) {
            this.wasRunning = context.state === 'running';
            context.addEventListener('statechange', this.stateChanged);
            this.listeningForState = true;
        }
        const resume =
            'resume' in context && !('startRendering' in context) && context.state === 'suspended'
                ? (context as AudioContext).resume()
                : Promise.resolve();
        this.loading ??= this.loadSamples(context);
        await Promise.all([resume, this.loading]);
    }

    private connect(context: BaseAudioContext) {
        this.bus = context.createGain();
        this.accompaniment = context.createGain();
        this.accompaniment.gain.value = singlePassageGain;
        this.accompaniment.connect(this.bus);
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

    get currentTime() {
        return this.context?.currentTime ?? 0;
    }

    private startClock() {
        if (!this.clock && this.context && !('startRendering' in this.context))
            this.clock = setInterval(() => this.update(), 20);
    }

    private part(key: string, arrangement: Arrangement, at: number, pan: number): Part {
        const score = arrangement.passage;
        const passage: PassageInstance | undefined =
            score && (key === '8' || key === '9' || key === '0')
                ? {
                      key,
                      region: score.region,
                      duration: score.duration,
                      beatSeconds: score.beatSeconds,
                      scoreEnd: at + score.duration,
                      releaseAt: Infinity,
                      releaseDuration: 0,
                  }
                : undefined;
        return {
            key,
            passage,
            chordRelease:
                arrangement.held && /^[1-7]$/.test(key)
                    ? (chordReleaseTimes[arrangement.notes[0].instrument] ?? 0.28)
                    : undefined,
            held: arrangement.held,
            harmony: arrangement.harmony,
            began: at,
            until: Infinity,
            notes: [...arrangement.notes].sort((a, b) => a.start - b.start),
            cursor: 0,
            pan: Math.max(-1, Math.min(1, pan)),
        };
    }

    /** Low-level immediate audition of an already prepared score. */
    play(key: string, arrangement: Arrangement, pan = 0) {
        if (!this.context || !this.bus || !arrangement.notes.length || this.disposed) return;
        const now = this.currentTime;
        this.update();
        this.discardPending(key);
        const previous = this.parts.get(key);
        if (previous) this.cut(previous, now, previous.passage ? passageRestartFade : 0.06);
        this.parts.delete(key);
        this.parts.set(key, this.part(key, arrangement, now, pan));
        this.update();
        this.startClock();
    }

    /** A short, fully scored entrance cue owns its sources independently of the player's keys. */
    playEntrancePreview(
        destination: Exclude<RegionId, 'origin'>,
        score: Arrangement,
        at: number,
        pan = 0,
        onStart?: (at: number) => void,
    ) {
        const context = this.context;
        if (
            !context ||
            !playbackRunning(context) ||
            !this.bus ||
            this.disposed ||
            !Number.isFinite(at) ||
            !score.notes.length
        )
            return;
        const now = context.currentTime;
        const start = Math.max(now, at);
        const previous = this.previews.get(destination);
        if (previous) this.cut(previous, now, 0.06);
        const preview = this.part(destination, score, start, pan);
        preview.entrance = true;
        this.previews.set(destination, preview);
        // The complete two-second score already exists. Submit it to the audio thread in one
        // pass, so a slow terrain-generation frame cannot delay its answer or cadence.
        for (const note of preview.notes) {
            const when = start + note.start;
            this.sound(preview, note, when, when + note.duration);
        }
        if (onStart) {
            preview.onStart = onStart;
            this.previewOnsets.set(preview, start + preview.notes[0].start);
            this.startClock();
        }
        return start;
    }

    pendingTime(key: string) {
        const time = this.pending.get(key)?.at;
        return time !== undefined && time > this.currentTime ? time : undefined;
    }

    /** Keep one unplayed launch per physical key. The sounding owner continues up to its boundary. */
    queue(
        key: string,
        at: number,
        make: (at: number) => Arrangement | undefined,
        pan: number,
        tapGate: number,
        onStart: (at: number) => void,
        nextBoundary?: (now: number) => number,
    ) {
        if (
            !this.context ||
            !playbackRunning(this.context) ||
            !this.bus ||
            this.disposed ||
            !Number.isFinite(at)
        )
            return false;
        this.update();
        const previous = this.pending.get(key);
        // A second tap on a pending key takes ownership of its already promised boundary.
        const target = previous?.at ?? (nextBoundary ? at : Math.max(this.currentTime, at));
        this.invalidateFrom(target, launchOrder(key) - (previous ? 1 : 0));
        this.pending.delete(key);
        this.pending.set(key, {
            key,
            at: target,
            make,
            pan,
            tapGate,
            tapped: false,
            onStart,
            nextBoundary,
        });
        this.update();
        this.startClock();
        return true;
    }

    release(key: string) {
        this.update();
        const waiting = this.pending.get(key);
        if (waiting) {
            if (!waiting.tapped) {
                waiting.tapped = true;
                if (waiting.staged?.held) {
                    const end = waiting.at + waiting.staged.notes[0].start + waiting.tapGate;
                    this.cut(waiting.staged, end);
                    this.invalidateFrom(end);
                    this.update();
                }
            }
            return;
        }
        const part = this.parts.get(key);
        if (part?.held) {
            const firstAttack = part.began + part.notes[0].start;
            const end =
                firstAttack >= this.presentationTime(this.currentTime) && part.tapGate !== undefined
                    ? Math.max(firstAttack + part.tapGate, this.currentTime)
                    : this.currentTime;
            this.cut(part, end);
            if (end <= this.currentTime) this.parts.delete(key);
            this.invalidateFrom(end);
            this.update();
        }
    }

    releaseAll() {
        // Settle only voices already submitted to Web Audio. A delayed timer must never
        // create a new source just because the player is leaving the region.
        if (!this.disposed && this.context && playbackRunning(this.context)) {
            this.presentCues(this.currentTime);
        }
        this.generation++;
        for (const preview of this.previews.values()) this.cut(preview, this.currentTime, 0.06);
        this.previews.clear();
        for (const key of this.pending.keys()) this.discardPending(key);
        for (const part of this.parts.values()) {
            this.cut(part, this.currentTime, part.passage ? passageTravelFade : releaseTime);
        }
        this.parts.clear();
        this.accompanimentLayers = 0;
        if (this.disposed || !this.context || !playbackRunning(this.context))
            this.illuminated.clear();
        this.cues = [];
        for (const voice of this.voices) voice.releaseAt = -Infinity;
        if (this.clock) clearInterval(this.clock);
        this.clock = undefined;
    }

    private discardPending(key: string) {
        const record = this.pending.get(key);
        if (record?.staged) this.cut(record.staged, this.currentTime, releaseTime);
        this.pending.delete(key);
    }

    // A foundation can arrive after an ornament was staged for the same downbeat.
    // Cancel only future sources before revoicing that boundary against the new harmony.
    private invalidateFrom(at: number, afterRank = -1) {
        for (const request of this.pending.values()) {
            if (
                request.staged &&
                (request.at > at || (request.at === at && launchOrder(request.key) > afterRank))
            ) {
                this.cut(request.staged, this.currentTime, 0);
                request.staged = undefined;
            }
        }
    }

    // Independent arithmetic paths can place a score onset a few ULPs below the
    // quantized replacement on the very same audio sample.
    private sameOrLater(onset: number, boundary: number) {
        return onset >= boundary - 0.5 / this.context!.sampleRate;
    }

    private cut(part: Part, at: number, tail?: number) {
        if (at > part.until) return;
        part.until = at;
        if (part.passage) {
            part.passage.releaseAt = at;
            part.passage.releaseDuration = tail ?? releaseTime;
        }
        this.cues = this.cues.filter(
            (item) => item.voice.part !== part || !this.sameOrLater(item.at, at),
        );
        for (const item of this.cues) {
            if (item.voice.part === part)
                item.cue.duration = Math.min(item.cue.duration, at - item.at);
        }
        this.previewOnsets.delete(part);
        const owned = part.entrance ? this.previewVoices : [...this.voices, ...this.tails];
        for (const voice of owned) {
            if (voice.part !== part) continue;
            if (this.sameOrLater(voice.start, at) && voice.start > this.currentTime) {
                voice.source.stop(this.currentTime);
                voice.end = this.currentTime;
                this.voices.delete(voice);
                this.tails.delete(voice);
                this.previewVoices.delete(voice);
            } else {
                this.fadeVoice(voice, at, tail);
            }
        }
    }

    private fadeVoice(voice: Voice, now: number, forcedTail?: number) {
        if (voice.end <= now) return;
        voice.releaseAt = Math.min(voice.releaseAt, now);
        // Lookahead may already have queued the next note of a rolled chord.
        // A key-up before that onset must cancel it before its source can start.
        if (voice.start > now) {
            voice.source.stop(now);
            voice.end = now;
            return;
        }
        const param = voice.envelope.gain;
        const chordRelease = forcedTail === undefined ? voice.part.chordRelease : undefined;
        const horizon = Math.min(voice.end, now + (forcedTail ?? chordRelease ?? releaseTime));
        const level = envelopeLevelAt(voice, now);
        // Preserve the current envelope on early key-up, including an attack still in flight.
        if (typeof param.cancelAndHoldAtTime === 'function') {
            param.cancelAndHoldAtTime(now);
        } else {
            param.cancelScheduledValues(now);
            if (
                voice.fallbackFade ||
                (chordRelease !== undefined && now < voice.start + voice.attack)
            ) {
                param.linearRampToValueAtTime(level, now);
            } else {
                param.setValueAtTime(level, now);
            }
            if (chordRelease !== undefined || voice.fallbackFade) {
                voice.fallbackFade = { at: now, level, softened: chordRelease !== undefined };
            }
        }
        if (chordRelease !== undefined) voice.originalReleaseEnd = now + releaseTime;
        rampRelease(param, now, horizon, chordRelease !== undefined ? level : undefined);
        voice.source.stop(horizon + 0.002);
        voice.end = horizon;
    }

    update() {
        const context = this.context;
        if (this.disposed || !context || !playbackRunning(context)) return;
        const now = context.currentTime;
        const horizon = now + lookAhead;
        // A main-thread stall may have skipped the entire look-ahead window. Keep the
        // full gesture on its next legal grid, including a short tap whose gate elapsed.
        for (const request of this.pending.values()) {
            if (!request.staged && request.at < now && request.nextBoundary) {
                const next = request.nextBoundary(now);
                request.at = next;
                this.invalidateFrom(next, launchOrder(request.key) - 1);
            }
        }
        // Materialize in score time, even when several boundaries enter one look-ahead window.
        const requests = [...this.pending.values()]
            .filter((request) => !request.staged && request.at <= horizon)
            .sort((a, b) => a.at - b.at || launchOrder(a.key) - launchOrder(b.key));
        for (const request of requests) {
            const arrangement = request.make(request.at);
            if (!arrangement?.notes.length) {
                this.pending.delete(request.key);
                continue;
            }
            const part = this.part(request.key, arrangement, request.at, request.pan);
            part.onStart = request.onStart;
            part.tapGate = request.tapGate;
            if (request.tapped && part.held) {
                part.until = request.at + part.notes[0].start + request.tapGate;
            }
            request.staged = part;
            const previous = this.parts.get(request.key);
            if (previous) {
                this.cut(previous, request.at, previous.passage ? passageRestartFade : 0.06);
            }
        }
        for (const part of this.parts.values()) this.scheduleNotes(part, now, horizon);
        for (const request of this.pending.values()) {
            if (request.staged) this.scheduleNotes(request.staged, now, horizon);
        }
        const reached = [...this.pending.values()]
            .filter((request) => request.staged && request.at <= now)
            .sort((a, b) => a.at - b.at || launchOrder(a.key) - launchOrder(b.key));
        for (const request of reached) {
            this.parts.delete(request.key);
            this.parts.set(request.key, request.staged!);
            this.pending.delete(request.key);
        }

        this.mixPassages(now);
        this.presentCues(now);

        for (const [key, part] of this.parts) {
            if (part.until <= now) {
                this.parts.delete(key);
                continue;
            }
            if (part.held || part.cursor < part.notes.length) continue;
            if (![...this.voices].some((voice) => voice.part === part)) this.parts.delete(key);
        }
        if (
            !this.parts.size &&
            !this.pending.size &&
            !this.cues.length &&
            !this.previewOnsets.size &&
            this.clock
        ) {
            clearInterval(this.clock);
            this.clock = undefined;
        }
    }

    private mixPassages(now: number) {
        let count = 0;
        for (const part of this.parts.values()) {
            if (part.passage && now < Math.min(part.until, part.passage.scoreEnd)) count++;
        }
        if (count === this.accompanimentLayers) return;
        this.accompanimentLayers = count;
        if (count > 0) {
            this.accompaniment?.gain.setTargetAtTime(
                singlePassageGain / Math.sqrt(count),
                now,
                0.09,
            );
        }
    }

    private presentCues(now: number) {
        // A delayed JS wake-up can cover several onsets. Deliver each at most once and in
        // musical order; Web Audio has already taken care of their sample-accurate attacks.
        const generation = this.generation;
        const presented = this.presentationTime(now);
        for (const [preview, at] of this.previewOnsets) {
            if (at > presented) continue;
            this.previewOnsets.delete(preview);
            preview.onStart?.(at);
            if (generation !== this.generation) return;
        }
        const due = this.cues.filter((item) => item.at <= presented);
        this.cues = this.cues.filter((item) => item.at > presented);
        due.sort((a, b) => a.at - b.at || launchOrder(a.cue.key) - launchOrder(b.cue.key));
        for (const { at, voice, cue } of due) {
            const passage = voice.part.passage;
            if (passage && passage.presentedStart === undefined) {
                passage.presentedStart = at;
                this.illuminated.set(passage.region + '/' + passage.key, passage);
            }
            const started = voice.part.onStart;
            voice.part.onStart = undefined;
            started?.(at);
            if (generation !== this.generation) break;
            this.onNote(cue);
            if (generation !== this.generation) break;
        }
    }

    // AudioContext.currentTime is the rendering head. Long-output-latency devices can
    // actually play several buffers behind it; timestamps map that output back to score time.
    private presentationTime(now: number) {
        const context = this.context as AudioContext;
        const stamp = context.getOutputTimestamp?.();
        if (stamp?.performanceTime && stamp.contextTime !== undefined) {
            const elapsed = (performance.now() - stamp.performanceTime) / 1000;
            return Math.min(now, stamp.contextTime + Math.max(0, elapsed)) - compressorDelay;
        }
        return now;
    }

    private scheduleNotes(part: Part, now: number, horizon: number) {
        while (part.cursor < part.notes.length) {
            const note = part.notes[part.cursor];
            const start = part.began + note.start;
            if (start > horizon || this.sameOrLater(start, part.until)) break;
            part.cursor++;
            const end = Math.min(start + note.duration, part.until);
            if (end <= now) continue;
            const at = Math.max(start, now);
            const voice = this.sound(part, note, at, end);
            this.cues.push({
                at,
                voice,
                cue: {
                    key: part.key,
                    at,
                    midi: note.midi,
                    instrument: note.instrument,
                    velocity: note.velocity,
                    duration: end - at,
                },
            });
        }
    }

    private sound(part: Part, note: PerformanceNote, start: number, end: number) {
        const context = this.context!;
        const preview = part.entrance;
        // The extra few milliseconds should ring out without lowering the next attack's gain
        // or taking one of its voice slots. The source still stops on its own envelope.
        if (!preview) {
            for (const voice of this.voices) {
                if (
                    voice.originalReleaseEnd !== undefined &&
                    voice.originalReleaseEnd + 0.002 <= context.currentTime
                ) {
                    this.voices.delete(voice);
                    this.tails.add(voice);
                }
            }
        }
        if (!preview && this.voices.size >= voiceLimit) {
            // With 24 physical keys and 48 voice slots we can preserve at least one
            // attack per unplayed gesture when dense chords share a boundary.
            const firstAttacks = new Map<Part, number>();
            for (const voice of this.voices) {
                if (
                    voice.part.onStart &&
                    voice.start === voice.part.began + voice.part.notes[0].start
                ) {
                    firstAttacks.set(voice.part, (firstAttacks.get(voice.part) ?? 0) + 1);
                }
            }
            let victim: Voice | undefined;
            let bestRank = Infinity;
            for (const voice of this.voices) {
                const onlyAttack =
                    firstAttacks.get(voice.part) === 1 &&
                    voice.start === voice.part.began + voice.part.notes[0].start;
                const protectsAttack = onlyAttack && voice.start >= start;
                const rank = (protectsAttack ? 2 : 0) + (voice.part.passage ? 0 : 1);
                if (!victim || rank < bestRank || (rank === bestRank && voice.end < victim.end)) {
                    victim = voice;
                    bestRank = rank;
                }
            }
            if (victim) {
                // Voices already scheduled for a later attack must remain cancellable
                // until they end, even after this polyphony slot is reassigned.
                if (victim.start >= start && victim.start > context.currentTime) {
                    victim.source.stop(context.currentTime);
                    this.cues = this.cues.filter((item) => item.voice !== victim);
                } else {
                    this.fadeVoice(victim, start, 0.012);
                    this.tails.add(victim);
                }
                this.voices.delete(victim);
            }
        }
        const source = this.sourceFor(note);
        const envelope = context.createGain();
        const panner = context.createStereoPanner();
        const attack =
            note.instrument === 'pad' ? 0.055 : note.instrument === 'reed' ? 0.032 : 0.006;
        const gain = preview ? previewGain : 1 / Math.sqrt(1 + this.voices.size * 0.08);
        const level = gain * amplitude[note.instrument] * Math.min(1, Math.max(0, note.velocity));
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
        envelope.connect(panner).connect(part.passage ? this.accompaniment! : this.bus!);
        const peak = Math.min(start + attack, end);
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(level, peak);
        // A tap released before look-ahead already has its gate when this voice is created.
        const chordRelease =
            note.duration === Infinity && Number.isFinite(end) ? part.chordRelease : undefined;
        const tail = chordRelease ?? (note.instrument === 'drums' ? 0.07 : releaseTime);
        if (Number.isFinite(end)) {
            envelope.gain.setValueAtTime(level, end);
            rampRelease(
                envelope.gain,
                end,
                end + tail,
                chordRelease !== undefined ? level : undefined,
            );
        }
        const voice: Voice = {
            source,
            envelope,
            panner,
            part,
            note,
            start,
            end: end + tail,
            releaseAt: end,
            originalReleaseEnd: chordRelease === undefined ? undefined : end + releaseTime,
            fallbackFade:
                chordRelease !== undefined &&
                typeof envelope.gain.cancelAndHoldAtTime !== 'function'
                    ? { at: end, level, softened: true }
                    : undefined,
            level,
            attack,
        };
        const pool = preview ? this.previewVoices : this.voices;
        pool.add(voice);
        source.onended = () => {
            pool.delete(voice);
            this.tails.delete(voice);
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

    private *partsAt(at: number) {
        for (const part of this.parts.values()) {
            if (part.began <= at && at < part.until) yield part;
        }
        for (const request of this.pending.values()) {
            const part = request.staged;
            if (part && part.began <= at && at < part.until) yield part;
        }
    }

    harmonyAt(at: number): HarmonySpan | undefined {
        let held: HarmonySpan | undefined;
        let sequenced: HarmonySpan | undefined;
        let heldSince = -Infinity;
        let sequencedSince = -Infinity;
        for (const part of this.partsAt(at)) {
            const span = part.harmony?.find(
                (s) => at >= part.began + s.start && at < part.began + s.end,
            );
            if (!span) continue;
            if (part.held && part.began >= heldSince) {
                held = span;
                heldSince = part.began;
            } else if (!part.held && part.began >= sequencedSince) {
                sequenced = span;
                sequencedSince = part.began;
            }
        }
        return held ?? sequenced;
    }

    get activeHarmony() {
        return this.harmonyAt(this.currentTime);
    }

    /** One output-clock envelope per sounding region/key, including its release on the old island. */
    get presentedPassages(): readonly PassagePlayback[] {
        if (!this.context || this.illuminated.size === 0) return noPassages;
        const now = this.presentationTime(this.currentTime);
        const result: PassagePlayback[] = [];
        for (const [id, part] of this.illuminated) {
            const natural = (part.scoreEnd + passageAfterglow - now) / passageAfterglow;
            const release =
                now < part.releaseAt
                    ? 1
                    : part.releaseDuration > 0
                      ? 1 - (now - part.releaseAt) / part.releaseDuration
                      : 0;
            const strength = Math.min(1, natural, release);
            if (strength <= 0) {
                this.illuminated.delete(id);
                continue;
            }
            const start = part.presentedStart!;
            result.push({
                key: part.key,
                region: part.region,
                start,
                elapsed: Math.max(0, now - start),
                duration: part.duration,
                beatSeconds: part.beatSeconds,
                strength,
            });
        }
        return result;
    }

    /** Pitch center and intensity of sustained expression voices that have reached their onset. */
    get heldExpression() {
        if (!this.context) return undefined;
        const now = this.presentationTime(this.currentTime);
        let weight = 0,
            pitches = 0,
            strength = 0;
        for (const voice of this.voices) {
            if (
                !voice.part.held ||
                voice.part.harmony ||
                voice.note.duration !== Infinity ||
                voice.start > now ||
                voice.releaseAt <= now
            )
                continue;
            const { midi, velocity } = voice.note;
            weight += velocity;
            pitches += midi * velocity;
            strength = Math.max(strength, velocity);
        }
        return weight > 0 ? { midi: pitches / weight, strength } : undefined;
    }

    notesAt(at: number): number[] {
        const notes = new Set<number>();
        for (const voice of this.voices) {
            // The quiet acoustic extension should not change how the next chord is voiced.
            const voicingEnd = Math.min(voice.end, voice.originalReleaseEnd ?? Infinity);
            if (voice.note.instrument !== 'drums' && voice.start <= at && voicingEnd > at)
                notes.add(voice.note.midi);
        }
        // During batch arrangement some simultaneous new voices have not been allocated yet.
        for (const part of this.partsAt(at)) {
            for (let i = part.cursor; i < part.notes.length; i++) {
                const note = part.notes[i];
                const start = part.began + note.start;
                if (start > at) break;
                if (note.instrument !== 'drums' && start + note.duration > at) notes.add(note.midi);
            }
        }
        return [...notes];
    }

    get activeNotes() {
        return this.notesAt(this.currentTime);
    }

    get stats() {
        return {
            voices: this.voices.size,
            samples: this.buffers.size,
            parts: this.parts.size,
            pending: this.pending.size,
        };
    }

    dispose() {
        if (this.disposed) return;
        this.disposed = true;
        if (this.listeningForState)
            this.context?.removeEventListener('statechange', this.stateChanged);
        this.releaseAll();
        if (this.clock) clearInterval(this.clock);
        this.accompaniment?.disconnect();
        this.bus?.disconnect();
        this.master?.disconnect();
        this.buffers.clear();
        const context = this.context;
        if (
            context &&
            !('startRendering' in context) &&
            context.state !== 'closed' &&
            'close' in context
        ) {
            void (context as AudioContext).close();
        }
    }
}
