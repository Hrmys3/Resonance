import classical from '../../data/performance/styles/classical.json' with { type: 'json' };
import bebop from '../../data/performance/styles/bebop.json' with { type: 'json' };
import blues from '../../data/performance/styles/blues.json' with { type: 'json' };
import bossa from '../../data/performance/styles/bossa.json' with { type: 'json' };
import electronic from '../../data/performance/styles/electronic.json' with { type: 'json' };
import cinematic from '../../data/performance/styles/cinematic.json' with { type: 'json' };
import { profiles, type Profile, type RegionId } from './Profiles.ts';

interface StyleScore {
    region: RegionId;
    id: string;
    name: string;
    originalName: string;
    bpm: Profile['bpm'];
    instrument: Profile['instrument'];
    bassInstrument: Profile['bassInstrument'];
    strokes: Profile['strokes'];
    progressions: Profile['progressions'];
    expressions: Profile['expressions'];
}

interface PlayingStyle {
    id: string;
    name: string;
    profile: Profile;
}

const scores = [classical, bebop, blues, bossa, electronic, cinematic] as StyleScore[];
const variations = new Map<RegionId, PlayingStyle[]>();

for (const { region, id, name, originalName, expressions, ...settings } of scores) {
    const original = profiles[region];
    variations.set(region, [
        { id: 'original', name: originalName, profile: original },
        {
            id,
            name,
            profile: {
                ...original,
                ...settings,
                styleId: id,
                expressions: { ...original.expressions, ...expressions },
            },
        },
    ]);
}

export function stylesFor(region: RegionId): readonly PlayingStyle[] {
    return variations.get(region) ?? [];
}
