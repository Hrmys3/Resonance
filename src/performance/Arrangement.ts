import { createChord, getNoteName, identifyChord, type ChordType } from '../music/MusicTheory.ts';
import {
    modeSteps,
    profiles,
    type Expression,
    type ExpressionKey,
    type Instrument,
    type Profile,
    type RegionId,
} from './Profiles.ts';

export type { Instrument } from './Profiles.ts';
export interface PerformanceNote {
    midi: number;
    start: number;
    duration: number;
    velocity: number;
    instrument: Instrument;
}
export interface HarmonySpan {
    start: number;
    end: number;
    degree: number;
    voicing: number[];
}
export interface Arrangement {
    harmony?: HarmonySpan[];
    held: boolean;
    degree: number;
    voicing: number[];
    label: string;
    notes: PerformanceNote[];
}
export interface HarmonyContext {
    degree?: number;
    previous?: readonly number[];
    activeNotes?: readonly number[];
}

const bluesSlots: Record<string, [number, ChordType][]> = {
    'major-blues': [
        [0, 'dominant7'],
        [2, 'minor7'],
        [3, 'major'],
        [5, 'dominant7'],
        [7, 'dominant7'],
        [9, 'minor'],
        [10, 'major7'],
    ],
    'minor-blues': [
        [0, 'minor7'],
        [2, 'halfDiminished7'],
        [3, 'major'],
        [5, 'minor7'],
        [7, 'dominant7'],
        [8, 'major'],
        [10, 'dominant7'],
    ],
};

function cycle(steps: readonly number[], index: number) {
    const octave = Math.floor(index / steps.length);
    return steps[index - octave * steps.length] + 12 * octave;
}

/** The root comes first, including when a later voicing inverts the chord. */
export function degreeChord(profile: Profile, tonic: number, mode: string, degree: number) {
    const slot = degree - 1;
    if (bluesSlots[mode]) {
        const [root, quality] = bluesSlots[mode][slot];
        return createChord(48 + tonic + root, quality).notes;
    }
    const scale = modeSteps[mode];
    const size = profile.chordSizes[slot];
    return Array.from({ length: size }, (_, voice) => 48 + tonic + cycle(scale, slot + 2 * voice));
}

function nearestOctave(pitch: number, target: number) {
    return pitch + 12 * Math.round((target - pitch) / 12);
}

function separationCost(pitch: number, active: readonly number[]) {
    let cost = 0;
    for (const other of active) {
        const gap = Math.abs(pitch - other);
        if (gap === 1) cost += pitch < 60 ? 18 : 10;
        if (gap === 2 && Math.min(pitch, other) < 57) cost += 8;
        if (gap === 0) cost += 2;
    }
    return cost;
}

/** Compare closed inversions and drop-two shapes by register, previous voices and sounding neighbors. */
export function voiceChord(
    chord: readonly number[],
    register: number,
    context: HarmonyContext = {},
) {
    const classes = chord.map((note) => note % 12).sort((a, b) => a - b);
    let bestCost = Infinity;
    let best: number[] = [];
    const previous = context.previous ?? [];
    const active = context.activeNotes ?? [];
    for (let inversion = 0; inversion < classes.length; inversion++) {
        const ascending = classes.map((_, index) => cycle(classes, inversion + index));
        const mean = ascending.reduce((a, b) => a + b, 0) / ascending.length;
        const centered = nearestOctave(mean, register) - mean;
        for (const offset of [centered, centered - 12, centered + 12]) {
            for (const spread of [false, true]) {
                const pitches = ascending
                    .map((note, i) =>
                        Math.round(note + offset - (spread && i === ascending.length - 2 ? 12 : 0)),
                    )
                    .sort((a, b) => a - b);
                if (pitches[0] < 43 || pitches.at(-1)! > 86) continue;
                let cost = 0;
                for (let voice = 0; voice < pitches.length; voice++) {
                    const pitch = pitches[voice];
                    cost += 0.22 * Math.abs(pitch - register) + separationCost(pitch, active);
                    if (previous.length) {
                        const neighbor = Math.round(
                            (voice * (previous.length - 1)) / (pitches.length - 1),
                        );
                        cost += 0.8 * Math.abs(pitch - previous[neighbor]);
                    }
                    if (voice && pitch < 59 && pitch - pitches[voice - 1] < 3) cost += 15;
                }
                if (cost < bestCost) {
                    bestCost = cost;
                    best = pitches;
                }
            }
        }
    }
    return best;
}

interface Stroke {
    beat: number;
    part: 'all' | 'upper' | 'bass' | 'top';
    length: number;
    velocity: number;
}

// Positions and lengths here are fractions of one harmony's allotted time.
const strokes: Record<RegionId, Stroke[]> = {
    origin: [{ beat: 0, part: 'all', length: 0.86, velocity: 0.7 }],
    classical: [{ beat: 0, part: 'all', length: 0.86, velocity: 0.67 }],
    bebop: [
        { beat: 0, part: 'bass', length: 0.45, velocity: 0.67 },
        { beat: 1 / 3, part: 'upper', length: 0.22, velocity: 0.59 },
        { beat: 0.5, part: 'bass', length: 0.43, velocity: 0.48 },
    ],
    blues: [
        { beat: 0, part: 'all', length: 0.22, velocity: 0.67 },
        { beat: 1 / 3, part: 'top', length: 0.1, velocity: 0.5 },
        { beat: 0.5, part: 'bass', length: 0.23, velocity: 0.7 },
        { beat: 5 / 6, part: 'upper', length: 0.13, velocity: 0.51 },
    ],
    bossa: [
        { beat: 0, part: 'bass', length: 0.38, velocity: 0.64 },
        { beat: 0, part: 'upper', length: 0.14, velocity: 0.5 },
        { beat: 0.375, part: 'upper', length: 0.16, velocity: 0.61 },
        { beat: 0.5, part: 'bass', length: 0.31, velocity: 0.56 },
        { beat: 0.75, part: 'upper', length: 0.19, velocity: 0.57 },
    ],
    electronic: [
        { beat: 0, part: 'all', length: 0.77, velocity: 0.51 },
        { beat: 0.25, part: 'bass', length: 0.1, velocity: 0.55 },
        { beat: 0.5, part: 'bass', length: 0.1, velocity: 0.59 },
        { beat: 0.75, part: 'top', length: 0.15, velocity: 0.5 },
    ],
    cinematic: [
        { beat: 0, part: 'bass', length: 0.96, velocity: 0.55 },
        { beat: 0, part: 'all', length: 0.94, velocity: 0.61 },
    ],
};

function renderExpression(
    expression: Expression,
    chord: number[],
    tonic: number,
    mode: string,
    degree: number,
    active: readonly number[],
    beat: number,
) {
    const anchor = nearestOctave(chord[0], expression.register);
    const offsets = chord.map((n) => n - chord[0]);
    const scale = modeSteps[mode];
    // The blues accompaniment has seven slots but its melody collection has six tones.
    // Start a scale-relative phrase on the nearest member of the local collection.
    let scaleRoot = degree - 1;
    if (expression.source === 'scale' && scale.length !== 7) {
        const root = (chord[0] - tonic) % 12;
        const distance = (pitch: number) =>
            Math.min(Math.abs(pitch - root), 12 - Math.abs(pitch - root));
        scaleRoot = scale.reduce(
            (best, pitch, i) => (distance(pitch) < distance(scale[best]) ? i : best),
            0,
        );
    }
    const notes = expression.steps.map(
        ([onset, index, length, accent, instrument = expression.instrument], step) => {
            let pitch = anchor;
            switch (expression.source) {
                case 'chord':
                    // Compound extensions can reach past the octave. Keep the sequence ascending when repeated.
                    pitch +=
                        offsets[((index % offsets.length) + offsets.length) % offsets.length] +
                        Math.floor(index / offsets.length) * (offsets.at(-1)! >= 12 ? 24 : 12);
                    break;
                case 'scale':
                    pitch =
                        nearestOctave(tonic + scale[scaleRoot], anchor) +
                        cycle(scale, scaleRoot + index) -
                        scale[scaleRoot];
                    break;
                case 'tonic':
                    pitch = nearestOctave(tonic, expression.register) + cycle(scale, index);
                    break;
                case 'enclosure':
                    pitch += offsets[1] + index;
                    break;
                case 'approach':
                    pitch += index;
                    break;
                case 'drum':
                    pitch = index;
                    break;
            }
            const strength = accent === undefined ? 0.69 - (step % 3) * 0.055 : 0.69 * accent;
            const velocity = strength / (1 + active.length * 0.026);
            return {
                midi: pitch,
                start: onset * beat,
                duration: expression.held ? Infinity : length * beat,
                velocity,
                instrument,
            };
        },
    );
    if (expression.source === 'drum') return notes;

    // Shift a whole line together so a turn, enclosure or octave leap keeps its contour.
    let shift = 0;
    let lowestCost = Infinity;
    for (const offset of [0, -12, 12, -24, 24]) {
        let cost = Math.abs(offset) * notes.length * 0.35;
        for (const note of notes) {
            const pitch = note.midi + offset;
            if (pitch < 32 || pitch > 91) cost += 1000;
            cost += separationCost(pitch, active);
        }
        if (cost < lowestCost) {
            lowestCost = cost;
            shift = offset;
        }
    }
    for (const note of notes) note.midi += shift;
    return notes;
}

export function arrange(
    region: RegionId,
    input: string,
    tonic: number,
    mode: string,
    context: HarmonyContext = {},
): Arrangement | undefined {
    const profile = profiles[region];
    if (!profile.modes.includes(mode) || !Number.isInteger(tonic) || tonic < 0 || tonic > 11)
        return;
    const key = input.toUpperCase();
    const beat = 60 / profile.bpm;
    const active = context.activeNotes ?? [];
    const degree = /^[1-7]$/.test(key) ? Number(key) : (context.degree ?? 1);
    if (!Number.isInteger(degree) || degree < 1 || degree > 7) return;
    const chord = degreeChord(profile, tonic, mode, degree);
    const voicing = voiceChord(chord, profile.register, context);

    if (/^[1-7]$/.test(key)) {
        const label =
            identifyChord(chord)?.name ?? `${getNoteName(chord[0])} · ${voicing.length} voices`;
        const velocity = 0.82 / (Math.sqrt(voicing.length) * (1 + 0.026 * active.length));
        const notes = voicing.map((midi) => ({
            midi,
            start: 0,
            duration: Infinity,
            velocity,
            instrument: profile.instrument,
        }));
        return {
            held: true,
            degree,
            voicing,
            label,
            notes,
            harmony: [{ start: 0, end: Infinity, degree, voicing }],
        };
    }
    const sequenceIndex = ['8', '9', '0'].indexOf(key);
    if (sequenceIndex !== -1) {
        const sequence = profile.progressions[sequenceIndex];
        const notes: PerformanceNote[] = [];
        let previous = context.previous;
        let start = 0;
        const timeline: HarmonySpan[] = [];
        for (const [index, slot] of sequence.degrees.entries()) {
            const harmony = degreeChord(profile, tonic, mode, slot);
            const voices = voiceChord(harmony, profile.register, { previous, activeNotes: active });
            const span = sequence.beats[index] * beat;
            previous = voices;
            timeline.push({ start, end: start + span, degree: slot, voicing: voices });
            for (const stroke of strokes[region]) {
                const bass = stroke.part === 'bass';
                const upper = voices.filter((n) => n % 12 !== harmony[0] % 12);
                const pitches = bass
                    ? [nearestOctave(harmony[0], 43)]
                    : stroke.part === 'top'
                      ? [voices.at(-1)!]
                      : stroke.part === 'upper'
                        ? upper
                        : voices;
                const instrument =
                    bass && region !== 'bossa' && region !== 'electronic'
                        ? 'bass'
                        : profile.instrument;
                const velocity =
                    stroke.velocity / (Math.sqrt(pitches.length) * (1 + 0.026 * active.length));
                for (const midi of pitches)
                    notes.push({
                        midi,
                        start: start + span * stroke.beat,
                        duration: span * stroke.length,
                        velocity,
                        instrument,
                    });
            }
            start += span;
        }
        return {
            held: false,
            degree: sequence.degrees[0],
            voicing: timeline[0].voicing,
            harmony: timeline,
            label: sequence.label,
            notes,
        };
    }
    const expression = profile.expressions[key as ExpressionKey];
    if (!Object.hasOwn(profile.expressions, key) || !expression) return;
    return {
        held: expression.held,
        degree,
        voicing,
        label: expression.label,
        notes: renderExpression(expression, chord, tonic, mode, degree, active, beat),
    };
}
