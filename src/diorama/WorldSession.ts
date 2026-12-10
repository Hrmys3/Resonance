import { islands, parentOf, type Destination, type IslandId } from './Atlas.ts';

export const formationTime = 4;
export const performancesNeeded = 5;
export type LandPhase = 'hidden' | 'forming' | 'ready';

export class WorldSession {
    readonly growth = Object.fromEntries(islands.map((id) => [id, 0])) as Record<IslandId, number>;
    readonly ready = new Set<IslandId>(['origin']);
    forming?: Destination;
    elapsed = 0;

    get awakened() {
        return this.growth.origin === performancesNeeded;
    }
    get complete() {
        return this.ready.size === islands.length;
    }

    discoverable(id: Destination) {
        return this.awakened && this.ready.has(parentOf(id));
    }

    beginFormation(id: Destination) {
        if (this.forming || !this.discoverable(id) || this.ready.has(id)) return false;
        this.forming = id;
        this.elapsed = 0;
        return true;
    }

    perform(region: IslandId) {
        if (!this.ready.has(region)) return;
        this.growth[region] = Math.min(performancesNeeded, this.growth[region] + 1);
    }

    advance(dt: number) {
        if (!this.forming || !Number.isFinite(dt) || dt <= 0) return;
        this.elapsed += dt;
        if (this.elapsed >= formationTime) {
            this.ready.add(this.forming);
            this.forming = undefined;
            this.elapsed = 0;
        }
    }
    phase(id: IslandId): LandPhase {
        return this.ready.has(id) ? 'ready' : this.forming === id ? 'forming' : 'hidden';
    }
    fraction(id: IslandId) {
        if (this.ready.has(id)) return 1;
        return this.forming === id ? Math.min(1, this.elapsed / formationTime) : 0;
    }
}
