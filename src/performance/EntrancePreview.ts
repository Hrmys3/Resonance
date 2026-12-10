import type { Arrangement, PerformanceNote } from './Arrangement.ts';
import { modeSteps, profiles, type Instrument, type RegionId } from './Profiles.ts';

type Destination = Exclude<RegionId, 'origin'>;
type Strike = [beat: number, degree: number | number[], length: number];

// Beats are quarter notes at the destination's tempo. Pitched parts use one-based scale
// degrees; percussion uses the MIDI drum numbers of the existing sample bank.
function line(instrument: Instrument, octave: number, velocity: number, ...strikes: Strike[]) {
    return { instrument, octave, velocity, strikes };
}

interface Motif {
    title: string;
    lines: ReturnType<typeof line>[];
}

const motifs: Record<Destination, Motif> = {
    classical: {
        title: 'A bow at the gate',
        lines: [
            line(
                'strings',
                4,
                0.47,
                [0, 5, 0.65],
                [0.75, 6, 0.19],
                [1, 5, 0.45],
                [1.5, 4, 0.38],
                [2, 3, 1.19],
            ),
            line(
                'piano',
                3,
                0.38,
                [0, 1, 0.45],
                [0.5, [3, 5], 0.38],
                [1.5, [2, 5], 0.4],
                [2, [1, 5], 0.86],
            ),
        ],
    },
    bebop: {
        title: 'Corner pickup',
        lines: [
            line(
                'sax',
                4,
                0.53,
                [0, 3, 0.53],
                [0.64, 5, 0.23],
                [1, 7, 0.45],
                [1.64, 9, 0.23],
                [2, 8, 0.28],
                [2.33, 6, 0.28],
                [2.67, 7, 0.27],
                [3, 5, 0.48],
                [3.64, 3, 0.79],
            ),
            line(
                'piano',
                3,
                0.36,
                [0.64, [3, 7], 0.25],
                [2.64, [2, 6], 0.24],
                [3.64, [3, 7], 0.64],
            ),
            line('bass', 2, 0.4, [0, 1, 0.65], [1, 3, 0.7], [2, 4, 0.69], [3, 1, 0.84]),
        ],
    },
    blues: {
        title: 'Answer across the cut',
        lines: [
            line(
                'guitar',
                4,
                0.53,
                [0, 1, 0.48],
                [0.67, 3, 0.13],
                [0.83, 4, 0.41],
                [1.67, 5, 0.25],
                [2, 1, 0.7],
            ),
            line('bass', 2, 0.42, [0, 1, 0.52], [1, 5, 0.47], [2, 1, 0.49]),
        ],
    },
    bossa: {
        title: 'Thumb and treble',
        lines: [
            line('guitar', 2, 0.48, [0, 1, 0.7], [1, 5, 0.59], [2, 1, 0.68], [3, 5, 0.4]),
            line('guitar', 4, 0.38, [0.5, [3, 7], 0.28], [1.75, [2, 6], 0.32], [2.5, [3, 7], 0.26]),
            line(
                'flute',
                4,
                0.47,
                [0.75, 5, 0.64],
                [1.5, 6, 0.48],
                [2.5, 5, 0.22],
                [2.75, 3, 0.71],
            ),
        ],
    },
    electronic: {
        title: 'Relay closes',
        lines: [
            line(
                'synth',
                4,
                0.43,
                [0, 1, 0.12],
                [0.25, 5, 0.12],
                [0.5, 8, 0.13],
                [1, 2, 0.13],
                [1.25, 5, 0.13],
                [1.5, 9, 0.13],
                [2, 3, 0.13],
                [2.25, 5, 0.13],
                [2.75, 8, 0.49],
            ),
            line('pad', 3, 0.36, [0, [1, 5], 1.47], [2, [1, 3], 1.09]),
        ],
    },
    cinematic: {
        title: 'Horn beyond the bridge',
        lines: [
            line('strings', 3, 0.42, [0, 1, 2.14]),
            line('flute', 4, 0.44, [0.25, 2, 0.68], [1, 3, 0.71]),
            line('brass', 3, 0.52, [0.75, 5, 0.7], [1.5, 8, 0.72]),
        ],
    },
    funk: {
        title: 'Pocket on the corner',
        lines: [
            line(
                'bass',
                2,
                0.52,
                [0, 1, 0.3],
                [0.77, 8, 0.15],
                [1.5, 5, 0.21],
                [2.27, 1, 0.17],
                [2.75, 8, 0.42],
            ),
            line(
                'amp-guitar',
                3,
                0.36,
                [0.5, [3, 7], 0.12],
                [1.27, [3, 7], 0.1],
                [2, [3, 7], 0.16],
            ),
            line('brass', 4, 0.4, [2.75, [1, 5], 0.34]),
        ],
    },
    neosoul: {
        title: 'Sill voicing',
        lines: [
            line(
                'tine',
                3,
                0.47,
                [0, [1, 7], 0.82],
                [0.08, [3, 9], 0.76],
                [1.07, [4, 9], 0.52],
                [1.79, [3, 7], 0.53],
            ),
            line('bass', 2, 0.46, [0, 1, 0.7], [0.81, 5, 0.21], [1.76, 1, 0.51]),
            line('drums', 0, 0.28, [0.5, 42, 0.08], [1.07, 37, 0.12], [1.5, 42, 0.07]),
        ],
    },
    rock: {
        title: 'Ridge stop',
        lines: [
            line(
                'amp-guitar',
                2,
                0.51,
                [0, [1, 5], 0.59],
                [0.75, 1, 0.12],
                [1, 1, 0.13],
                [1.5, [3, 7], 0.4],
                [2.5, [1, 5, 8], 1.03],
            ),
            line('drums', 0, 0.39, [0, 36, 0.15], [1, 38, 0.13], [2.5, 36, 0.14]),
        ],
    },
    reggae: {
        title: 'Across the empty beat',
        lines: [
            line('bass', 2, 0.49, [0, 1, 0.66], [0.75, 3, 0.18], [1.25, 5, 0.38], [2, 1, 0.34]),
            line('guitar', 3, 0.41, [0.5, [3, 5, 8], 0.11], [1.5, [3, 5, 8], 0.11]),
            line('drums', 0, 0.34, [1, 42, 0.09], [2, [36, 37], 0.17]),
        ],
    },
    tango: {
        title: 'Three steps to the arch',
        lines: [
            line(
                'reed',
                4,
                0.5,
                [0, [1, 3], 0.55],
                [1.25, 2, 0.2],
                [1.5, [3, 5], 0.47],
                [2.75, 7, 0.21],
                [3, 8, 0.47],
            ),
            line('piano', 3, 0.43, [0, [1, 5], 0.31], [1.5, [4, 6], 0.32], [3, [1, 5], 0.46]),
        ],
    },
    hiphop: {
        title: 'Courtyard chop',
        lines: [
            line(
                'tine',
                3,
                0.45,
                [0, [3, 7, 9], 0.31],
                [0.82, [3, 7, 9], 0.13],
                [1.5, [2, 5, 8], 0.24],
                [2.29, [3, 7, 9], 0.55],
            ),
            line('bass', 2, 0.46, [0, 1, 0.48], [1.5, 5, 0.3], [2.29, 1, 0.47]),
            line(
                'drums',
                0,
                0.36,
                [0, 36, 0.21],
                [0.55, 42, 0.08],
                [1.04, 38, 0.18],
                [1.8, 36, 0.12],
                [2.55, 42, 0.09],
            ),
        ],
    },
};

export function entrancePreview(
    destination: Destination,
    tonic = profiles[destination].tonic,
    mode = profiles[destination].modes[0],
): Arrangement {
    const motif = motifs[destination];
    const beat = 60 / profiles[destination].bpm;
    const scale = modeSteps[mode];
    const notes: PerformanceNote[] = [];
    for (const { instrument, octave, velocity, strikes } of motif.lines) {
        for (const [onset, tones, gate] of strikes) {
            const pitches = Array.isArray(tones) ? tones : [tones];
            for (const tone of pitches) {
                const degree = tone - 1;
                const midi =
                    instrument === 'drums'
                        ? tone
                        : 12 * (octave + 1 + Math.floor(degree / scale.length)) +
                          tonic +
                          scale[degree % scale.length];
                notes.push({
                    instrument,
                    midi,
                    start: onset * beat,
                    duration: gate * beat,
                    velocity: velocity / Math.sqrt(pitches.length),
                });
            }
        }
    }
    notes.sort((a, b) => a.start - b.start);
    return { label: motif.title, held: false, degree: 1, voicing: [], notes };
}
