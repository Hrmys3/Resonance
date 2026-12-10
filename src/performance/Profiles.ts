import origin from '../../data/performance/origin.json' with { type: 'json' };
import classical from '../../data/performance/classical.json' with { type: 'json' };
import bebop from '../../data/performance/bebop.json' with { type: 'json' };
import blues from '../../data/performance/blues.json' with { type: 'json' };
import bossa from '../../data/performance/bossa.json' with { type: 'json' };
import electronic from '../../data/performance/electronic.json' with { type: 'json' };
import cinematic from '../../data/performance/cinematic.json' with { type: 'json' };

export const regionIds = [
    'origin',
    'classical',
    'bebop',
    'blues',
    'bossa',
    'electronic',
    'cinematic',
] as const;
export type RegionId = (typeof regionIds)[number];
export const expressionRows = [
    ['T', 'Y', 'U', 'I', 'O', 'P'],
    ['G', 'H', 'J', 'K', 'L'],
    ['B', 'N', 'M'],
] as const;
export const expressionKeys = expressionRows.flat();
export type ExpressionKey = (typeof expressionKeys)[number];
export type Instrument =
    | 'piano'
    | 'guitar'
    | 'strings'
    | 'sax'
    | 'bass'
    | 'drums'
    | 'brass'
    | 'synth'
    | 'pad'
    | 'organ'
    | 'flute';

export const modeNames: Record<string, string> = {
    major: 'Major',
    'natural-minor': 'Natural minor',
    'harmonic-minor': 'Harmonic minor',
    dorian: 'Dorian',
    mixolydian: 'Mixolydian',
    lydian: 'Lydian',
    'major-blues': 'Major blues',
    'minor-blues': 'Minor blues',
};
export const modeSteps: Record<string, readonly number[]> = {
    major: [0, 2, 4, 5, 7, 9, 11],
    'natural-minor': [0, 2, 3, 5, 7, 8, 10],
    'harmonic-minor': [0, 2, 3, 5, 7, 8, 11],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11],
    'major-blues': [0, 2, 3, 4, 7, 9],
    'minor-blues': [0, 3, 5, 6, 7, 10],
};
export interface Progression {
    label: string;
    degrees: number[];
    beats: number[];
}
export interface Expression {
    label: string;
    source: 'chord' | 'scale' | 'tonic' | 'approach' | 'enclosure' | 'drum';
    instrument: Instrument;
    register: number;
    held: boolean;
    steps: [
        beat: number,
        index: number,
        duration: number,
        accent?: number,
        instrument?: Instrument,
    ][];
}
export interface Profile {
    id: RegionId;
    name: string;
    tonic: number;
    modes: string[];
    bpm: number;
    instrument: Instrument;
    chordSizes: number[];
    register: number;
    progressions: Progression[];
    expressions: Partial<Record<ExpressionKey, Expression>>;
}
// JSON is authored in scale degrees. The compatibility suite validates every profile and tuple.
export const profiles = { origin, classical, bebop, blues, bossa, electronic, cinematic } as Record<
    RegionId,
    Profile
>;
