import { destinations, islands, parentOf, type Destination, type IslandId } from './Atlas.ts';

export const formationTime = 4;
export const performancesNeeded = 5;
export type LandPhase = 'hidden' | 'forming' | 'ready';

export class WorldSession {
    readonly growth = Object.fromEntries(islands.map((id) => [id, 0])) as Record<IslandId, number>;
    readonly expansion = Object.fromEntries(destinations.map((id) => [id, 0])) as Record<
        Destination,
        number
    >;
    readonly ready = new Set<IslandId>(['origin']);
    target?: Destination;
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

    select(id: Destination) {
        if (!this.discoverable(id) || this.ready.has(id) || id === this.forming) return false;
        this.target = id;
        this.beginIfReady();
        return true;
    }

    perform(region: IslandId) {
        if (!this.ready.has(region)) return;
        this.growth[region] = Math.min(performancesNeeded, this.growth[region] + 1);
        if (this.target) {
            this.expansion[this.target] = Math.min(
                performancesNeeded,
                this.expansion[this.target] + 1,
            );
            this.beginIfReady();
        }
    }

    private beginIfReady() {
        if (this.forming || !this.target || this.expansion[this.target] < performancesNeeded)
            return;
        this.forming = this.target;
        this.target = undefined;
        this.elapsed = 0;
    }

    advance(dt: number) {
        if (!this.forming || !Number.isFinite(dt) || dt <= 0) return;
        this.elapsed += dt;
        if (this.elapsed >= formationTime) {
            this.ready.add(this.forming);
            this.forming = undefined;
            this.elapsed = 0;
            this.beginIfReady();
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
