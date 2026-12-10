import grooves from '../../data/performance/grooves.json' with { type: 'json' };
import type { RegionId } from './Profiles.ts';

const ticksPerQuarter = 120;
type Grid = 'sixteenth' | 'eighth' | 'triplet' | 'beat' | 'bar';

interface GrooveProfile {
    meter: number[];
    sixteenthTicks: number[];
    grids: Partial<Record<Grid, string>>;
}

interface LaunchGrid {
    period: number;
    offsets: readonly number[];
}

const styles: Record<string, GrooveProfile & { region: string }> = grooves.styles;

export interface TransportPosition {
    /** Bar, beat and groove subdivision are one-based. */
    bar: number;
    beat: number;
    subdivision: number;
    /** Fraction of the notated beat elapsed. */
    beatPhase: number;
}

/** All positions use the AudioContext timeline; polling frequency never advances the clock. */
export class MusicTransport {
    readonly bpm: number;
    readonly meter: readonly [number, number];
    readonly originTime: number;
    private readonly tickSeconds: number;
    private readonly beatTicks: number;
    private readonly barTicks: number;
    private readonly groove: GrooveProfile;
    private readonly keys = new Map<string, LaunchGrid>();
    private readonly entranceGrid: LaunchGrid;

    constructor(region: RegionId, bpm: number, styleId = 'original', originTime = 0) {
        if (!Number.isFinite(bpm) || bpm <= 0 || !Number.isFinite(originTime)) {
            throw new RangeError('A transport needs a positive tempo and a finite audio time.');
        }
        const style = styles[styleId];
        this.groove = style?.region === region ? style : grooves.regions[region];
        this.bpm = bpm;
        this.originTime = originTime;
        this.meter = [this.groove.meter[0], this.groove.meter[1]];
        this.tickSeconds = 60 / (bpm * ticksPerQuarter);
        this.beatTicks = (4 * ticksPerQuarter) / this.meter[1];
        this.barTicks = this.beatTicks * this.meter[0];
        const subdivisions = this.groove.sixteenthTicks;
        // Split each swung sixteenth into quarters. An arrival can answer promptly
        // while remaining in phase with the island the traveler is playing.
        this.entranceGrid = {
            period: ticksPerQuarter,
            offsets: subdivisions.flatMap((start, index) => {
                const end = subdivisions[index + 1] ?? ticksPerQuarter;
                return [0, 1, 2, 3].map((step) => start + (step * (end - start)) / 4);
            }),
        };
        const grids: Record<Grid, LaunchGrid> = {
            sixteenth: { period: ticksPerQuarter, offsets: subdivisions },
            eighth: { period: ticksPerQuarter, offsets: [0, subdivisions[2]] },
            triplet: { period: ticksPerQuarter, offsets: [0, 40, 80] },
            beat: { period: this.beatTicks, offsets: [0] },
            bar: { period: this.barTicks, offsets: [0] },
        };
        for (const grid of Object.keys(grids) as Grid[]) {
            for (const key of this.groove.grids[grid] ?? '') {
                this.keys.set(key, grids[grid]);
            }
        }
    }

    /** First legal launch at or after the input, including an exact boundary. */
    next(key: string, now: number): number {
        const grid = this.keys.get(key.toUpperCase());
        if (!grid || !Number.isFinite(now)) {
            throw new RangeError('Expected a playable key and a finite audio time.');
        }
        return this.nextOnGrid(grid, now);
    }

    nextEntrance(now: number): number {
        return this.nextOnGrid(this.entranceGrid, now);
    }

    private nextOnGrid(grid: LaunchGrid, now: number): number {
        const tick = this.elapsedTicks(now);
        const start = Math.floor(tick / grid.period) * grid.period;
        for (const offset of grid.offsets) {
            if (start + offset >= tick) {
                return Math.max(now, this.originTime + (start + offset) * this.tickSeconds);
            }
        }
        return this.originTime + (start + grid.period) * this.tickSeconds;
    }

    positionAt(time: number): TransportPosition {
        const tick = this.elapsedTicks(time);
        const beatPhase = (tick % this.beatTicks) / this.beatTicks;
        const quarterPhase = tick % ticksPerQuarter;
        let subdivision = 1;
        for (const offset of this.groove.sixteenthTicks.slice(1)) {
            if (quarterPhase >= offset) subdivision++;
        }
        return {
            bar: 1 + Math.floor(tick / this.barTicks),
            beat: 1 + Math.floor((tick % this.barTicks) / this.beatTicks),
            subdivision,
            beatPhase,
        };
    }

    /** An already released held gesture still gets a short, audible articulation. */
    tapGate(key: string): number {
        const fraction = /^[1-7]$/.test(key) ? 0.25 : 0.3;
        return Math.max(0.075, Math.min(0.18, (fraction * 60) / this.bpm));
    }

    private elapsedTicks(time: number): number {
        const elapsed = Math.max(0, (time - this.originTime) / this.tickSeconds);
        const nearest = Math.round(elapsed);
        // Recover integer boundaries lost to floating-point conversion, even on a long-running clock.
        const tolerance =
            8 * Number.EPSILON * Math.max(1, elapsed, Math.abs(time) / this.tickSeconds);
        return Math.abs(elapsed - nearest) <= tolerance ? nearest : elapsed;
    }
}
