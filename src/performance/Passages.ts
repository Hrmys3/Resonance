import type { Arrangement, PerformanceNote } from './Arrangement.ts';
import { modeSteps, type Instrument, type Profile } from './Profiles.ts';
import origin from '../../data/performance/passages/origin.json' with { type: 'json' };
import classical from '../../data/performance/passages/classical.json' with { type: 'json' };
import bebop from '../../data/performance/passages/bebop.json' with { type: 'json' };
import blues from '../../data/performance/passages/blues.json' with { type: 'json' };
import bossa from '../../data/performance/passages/bossa.json' with { type: 'json' };
import electronic from '../../data/performance/passages/electronic.json' with { type: 'json' };
import cinematic from '../../data/performance/passages/cinematic.json' with { type: 'json' };
import funk from '../../data/performance/passages/funk.json' with { type: 'json' };
import neosoul from '../../data/performance/passages/neosoul.json' with { type: 'json' };
import rock from '../../data/performance/passages/rock.json' with { type: 'json' };
import reggae from '../../data/performance/passages/reggae.json' with { type: 'json' };
import tango from '../../data/performance/passages/tango.json' with { type: 'json' };
import hiphop from '../../data/performance/passages/hiphop.json' with { type: 'json' };

type Phrase = 'call' | 'reply' | 'space' | 'cadence';
type NoteCell = [beat: number, step: number, length: number][];
interface PassageScore {
    title: string;
    changes: number[];
    form: Phrase[];
    lead: Instrument;
    response: Instrument;
    register: number;
    call: NoteCell;
    reply: NoteCell;
    cadence: NoteCell;
    bass: NoteCell;
    harmony: [beat: number, length: number][];
    percussion: [beat: number, drum: number][];
}

const collections: Record<Profile['id'], Record<string, unknown>> = {
    origin,
    classical,
    bebop,
    blues,
    bossa,
    electronic,
    cinematic,
    funk,
    neosoul,
    rock,
    reggae,
    tango,
    hiphop,
};

export function passageScores(profile: Profile): readonly PassageScore[] {
    // The score tests validate imported pitch, timing and articulation tuples for every style.
    return collections[profile.id][profile.styleId ?? 'original'] as PassageScore[];
}

function near(pitch: number, target: number) {
    return pitch + 12 * Math.round((target - pitch) / 12);
}

function placeLine(register: number, active: readonly number[]) {
    let best = register;
    let bestCost = Infinity;
    for (const offset of [0, -12, 12]) {
        const center = register + offset;
        if (center < 38 || center > 78) continue;
        let cost = Math.abs(offset) / 4;
        for (const note of active) cost += Math.max(0, 5 - Math.abs(note - center));
        if (cost < bestCost) {
            best = center;
            bestCost = cost;
        }
    }
    return best;
}

export function arrangePassage(
    profile: Profile,
    index: number,
    tonic: number,
    mode: string,
    active: readonly number[],
    harmonize: (degree: number) => { chord: number[]; voicing: number[] },
): Arrangement {
    const score = passageScores(profile)[index];
    const sequence = profile.progressions[index];
    const beatSeconds = 60 / profile.bpm;
    const scale = modeSteps[mode];
    const notes: PerformanceNote[] = [];
    const leadRegister = placeLine(score.register, active);
    const bassRegister = placeLine([40, 47, 52][index], active);
    const level = 1 / (1 + active.length * 0.03);
    let beats = 0;
    const spans = score.changes.map((length, i) => {
        const degree = sequence.degrees[i % sequence.degrees.length];
        const { chord, voicing } = harmonize(degree);
        const start = beats;
        beats += length;
        // The blues melody uses six pitches while its keyboard accompaniment has seven slots.
        const root = (chord[0] - tonic + 12) % 12;
        const rootIndex =
            scale.length === 7
                ? degree - 1
                : scale.reduce((nearest, pitch, i) => {
                      const distance = (pc: number) => Math.abs(near(pc, root) - root);
                      return distance(pitch) < distance(scale[nearest]) ? i : nearest;
                  }, 0);
        return { start, end: beats, degree, chord, voicing, rootIndex };
    });
    const spanAt = (at: number) => spans.find((s) => at < s.end)!;

    function add(
        role: NonNullable<PerformanceNote['role']>,
        instrument: Instrument,
        midi: number,
        start: number,
        length: number,
        velocity: number,
    ) {
        notes.push({
            role,
            instrument,
            midi,
            start: start * beatSeconds,
            duration: Math.min(length, beats - start) * beatSeconds,
            velocity: velocity * level,
        });
    }

    // One phrase unit is four quarter notes, including two notated bars of bossa.
    for (const [bar, phrase] of score.form.entries()) {
        const downbeat = bar * 4;
        const cadence = phrase === 'cadence';
        const space = phrase === 'space';
        for (const [offset, step, length] of score.bass) {
            const at = downbeat + offset;
            const span = spanAt(at);
            const pitch = span.chord[step % span.chord.length];
            const root = near(span.chord[0], bassRegister);
            const pitchAboveRoot = root + ((pitch - span.chord[0]) % 12);
            const midi = pitchAboveRoot > 70 ? pitchAboveRoot - 12 : pitchAboveRoot;
            add(
                'bass',
                profile.bassInstrument ?? 'bass',
                midi,
                at,
                Math.min(length, span.end - at),
                (offset === 0 ? 0.43 : 0.33) * (space ? 0.8 : 1),
            );
        }
        for (const [offset, length] of score.harmony) {
            const at = downbeat + offset;
            const span = spanAt(at);
            // A root in the bass leaves two middle voices available for a guide-tone shell.
            const colors =
                span.chord.length > 3
                    ? [span.chord[1], span.chord[3]]
                    : [span.chord[1], span.chord[2]];
            const pitches = span.voicing.filter((midi) =>
                colors.some((tone) => tone % 12 === midi % 12),
            );
            for (const midi of pitches) {
                add(
                    'harmony',
                    profile.instrument,
                    midi,
                    at,
                    Math.min(length, span.end - at),
                    (space ? 0.25 : 0.29) / Math.sqrt(pitches.length),
                );
            }
        }
        // The kit leaves the holes in the melody exposed and drops out for the close.
        if (!cadence && !space) {
            for (const [offset, midi] of score.percussion) {
                add('rhythm', 'drums', midi, downbeat + offset, 0.12, midi === 36 ? 0.34 : 0.25);
            }
        }
        if (space) continue;
        const instrument = phrase === 'reply' ? score.response : score.lead;
        for (const [offset, step, length] of score[phrase]) {
            const at = downbeat + offset;
            const span = spanAt(at);
            const degree = span.rootIndex + step;
            const pitch = scale[((degree % scale.length) + scale.length) % scale.length];
            const contour = pitch + Math.floor(degree / scale.length) * 12 - scale[span.rootIndex];
            const midi = near(tonic + scale[span.rootIndex], leadRegister) + contour;
            // Fold only outer-register notes by octaves; preserve their authored pitch classes.
            const bounded = midi > 91 ? midi - 12 : midi < 32 ? midi + 12 : midi;
            add('melody', instrument, bounded, at, length, cadence ? 0.36 : 0.44);
        }
    }
    notes.sort((a, b) => a.start - b.start);
    return {
        held: false,
        degree: spans[0].degree,
        label: score.title,
        voicing: spans[0].voicing,
        harmony: spans.map(({ start, end, degree, voicing }) => ({
            start: start * beatSeconds,
            end: end * beatSeconds,
            degree,
            voicing,
        })),
        passage: { region: profile.id, duration: beats * beatSeconds, beatSeconds },
        notes,
    };
}
