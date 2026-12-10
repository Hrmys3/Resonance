export const chordDefinitions = {
    major9: { intervals: [0, 4, 7, 11, 14], name: 'Major 9', label: '大九和弦' },
    minor9: { intervals: [0, 3, 7, 10, 14], name: 'Minor 9', label: '小九和弦' },
    dominant9: { intervals: [0, 4, 7, 10, 14], name: 'Dominant 9', label: '属九和弦' },
    major: { intervals: [0, 4, 7], name: 'Major', label: '大三和弦' },
    minor: { intervals: [0, 3, 7], name: 'Minor', label: '小三和弦' },
    diminished: { intervals: [0, 3, 6], name: 'Diminished', label: '减三和弦' },
    augmented: { intervals: [0, 4, 8], name: 'Augmented', label: '增三和弦' },
    major7: { intervals: [0, 4, 7, 11], name: 'Major 7', label: '大七和弦' },
    dominant7: { intervals: [0, 4, 7, 10], name: 'Dominant 7', label: '属七和弦' },
    minor7: { intervals: [0, 3, 7, 10], name: 'Minor 7', label: '小七和弦' },
    halfDiminished7: { intervals: [0, 3, 6, 10], name: 'Half-diminished 7', label: '半减七和弦' },
    diminished7: { intervals: [0, 3, 6, 9], name: 'Diminished 7', label: '减七和弦' },
    minorMajor7: { intervals: [0, 3, 7, 11], name: 'Minor Major 7', label: '小大七和弦' },
    augmentedMajor7: { intervals: [0, 4, 8, 11], name: 'Augmented Major 7', label: '增大七和弦' },
} as const;
export type ChordType = keyof typeof chordDefinitions;
export interface Chord {
    root: number;
    type: ChordType;
    intervals: number[];
    notes: number[];
    name: string;
}
const names = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const natural: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function assertMidi(note: number): number {
    if (!Number.isInteger(note) || note < 0 || note > 127)
        throw new RangeError('MIDI note must be an integer from 0 to 127.');
    return note;
}
export function noteToMidi(name: string): number {
    const match = /^([A-G])([#b]?)(-?\d+)$/.exec(name);
    if (!match) throw new Error(`Invalid note: ${name}`);
    return assertMidi(
        (Number(match[3]) + 1) * 12 +
            natural[match[1]] +
            (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0),
    );
}
export function getNoteName(note: number): string {
    assertMidi(note);
    return `${names[note % 12]}${Math.floor(note / 12) - 1}`;
}
export function midiToFrequency(note: number): number {
    return 440 * 2 ** ((assertMidi(note) - 69) / 12);
}
export function identifyInterval(a: number, b: number) {
    const semitones = Math.abs(assertMidi(b) - assertMidi(a));
    const intervals = [
        ['Perfect Unison', 'P1'],
        ['Minor Second', 'm2'],
        ['Major Second', 'M2'],
        ['Minor Third', 'm3'],
        ['Major Third', 'M3'],
        ['Perfect Fourth', 'P4'],
        ['Tritone', 'TT'],
        ['Perfect Fifth', 'P5'],
        ['Minor Sixth', 'm6'],
        ['Major Sixth', 'M6'],
        ['Minor Seventh', 'm7'],
        ['Major Seventh', 'M7'],
        ['Perfect Octave', 'P8'],
    ];
    const [name, shortName] = intervals[semitones] ?? [`${semitones} semitones`, `${semitones} st`];
    return { semitones, name, shortName };
}
export function createChord(root: number, type: ChordType): Chord {
    assertMidi(root);
    const intervals = [...chordDefinitions[type].intervals];
    return {
        root,
        type,
        intervals,
        notes: intervals.map((i) => assertMidi(root + i)),
        name: `${names[root % 12]} ${chordDefinitions[type].name}`,
    };
}
export function identifyChord(notes: readonly number[]): Chord | null {
    const classes = [...new Set(notes.map((n) => assertMidi(n) % 12))];
    if (![3, 4, 5].includes(classes.length)) return null;
    for (const root of classes) {
        for (const type of Object.keys(chordDefinitions) as ChordType[]) {
            const chord = createChord(root, type);
            if (
                chord.intervals.length === classes.length &&
                chord.intervals.every((i) => classes.includes((root + i) % 12))
            ) {
                return {
                    ...chord,
                    root: Math.min(...notes.filter((n) => n % 12 === root)),
                    notes: [...notes],
                };
            }
        }
    }
    return null;
}
export function majorScale(root: number, includeOctave = false): number[] {
    return (includeOctave ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 4, 5, 7, 9, 11]).map((i) =>
        assertMidi(root + i),
    );
}
export function createProgression(
    root: number,
    degrees: readonly ('I' | 'IV' | 'V' | 'vi')[],
): Chord[] {
    const mapping = {
        I: [0, 'major'],
        IV: [5, 'major'],
        V: [7, 'major'],
        vi: [9, 'minor'],
    } as const;
    return degrees.map((degree) => createChord(root + mapping[degree][0], mapping[degree][1]));
}
export const MusicTheory = {
    noteToMidi,
    getNoteName,
    midiToFrequency,
    identifyInterval,
    createChord,
    identifyChord,
    majorScale,
    createProgression,
};
