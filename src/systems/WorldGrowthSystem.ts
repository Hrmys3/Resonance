export enum WorldGrowthStage {
    SEED,
    NOTES,
    INTERVALS,
    TRIADS,
    SCALE,
    CHORDS,
    PROGRESSION,
    PLANET,
    CREATION,
}
/** Receives unlock events; contains no music-theory or challenge validation. */
export class WorldGrowthSystem {
    stage = WorldGrowthStage.SEED;
    progress = 0;
    target = 0;
    private from = 0;
    private elapsed = 0;
    readonly regions = new Set<string>(['seed']);
    readonly connections = new Set<string>();
    unlockStage(stage: WorldGrowthStage) {
        if (!Number.isInteger(stage) || stage < this.stage || stage > WorldGrowthStage.CREATION)
            return;
        this.stage = stage;
    }
    growTerrain(amount: number) {
        if (!Number.isFinite(amount) || amount <= 0) return;
        this.from = this.progress;
        this.target = Math.min(1, this.target + amount);
        this.elapsed = 0;
    }
    revealRegion(id: string) {
        if (this.regions.has(id)) return false;
        this.regions.add(id);
        return true;
    }
    createConnection(a: string, b: string) {
        if (a === b) return;
        this.connections.add([a, b].sort().join(':'));
    }
    update(dt: number) {
        if (!Number.isFinite(dt) || dt <= 0) return;
        this.elapsed = Math.min(4, this.elapsed + dt);
        const t = this.elapsed / 4;
        this.progress = this.from + (this.target - this.from) * t * t * (3 - 2 * t);
    }
    reset() {
        this.stage = WorldGrowthStage.SEED;
        this.progress = this.target = this.from = this.elapsed = 0;
        this.regions.clear();
        this.regions.add('seed');
        this.connections.clear();
    }
}
