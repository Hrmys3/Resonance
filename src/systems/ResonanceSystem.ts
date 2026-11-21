const KEY = 'resonance-world-v1';
export interface WorldMemory {
    level: number;
    objects: Record<string, number>;
    discovered: string[];
    completed: boolean;
}
const fresh = (): WorldMemory => ({ level: 0, objects: {}, discovered: [], completed: false });
export class ResonanceSystem {
    memory: WorldMemory = fresh();
    private touchHistory = new Map<string, { time: number; heat: number }>();
    private lastSave = 0;
    private dirty = false;
    constructor() {
        try {
            const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
            if (raw && Number.isFinite(raw.level)) {
                this.memory = {
                    level: Math.max(0, Math.min(1, raw.level)),
                    objects: Object.fromEntries(
                        Object.entries(raw.objects || {})
                            .filter(([, v]) => typeof v === 'number' && Number.isFinite(v))
                            .map(([k, v]) => [k, Math.max(0, Math.min(1, v as number))]),
                    ),
                    discovered: Array.isArray(raw.discovered)
                        ? raw.discovered.filter((v: unknown) => typeof v === 'string')
                        : [],
                    completed: raw.completed === true,
                };
            }
        } catch {
            /* Storage is optional in private browsing. */
        }
    }
    get level() {
        return this.memory.level;
    }
    get completed() {
        return this.memory.completed;
    }
    touch(id: string, kind: string, zone: string, objectMemory: number, time: number) {
        const prior = this.touchHistory.get(id);
        const heat = prior ? prior.heat * Math.exp(-(time - prior.time) / 18) : 0;
        const cooldown = prior ? Math.min(1, Math.max(0, (time - prior.time - 0.25) / 2)) : 1;
        const amount =
            ({ plant: 0.01, crystal: 0.015, orb: 0.012, creature: 0.02 } as Record<string, number>)[
                kind
            ] ?? 0.01;
        this.memory.level = Math.min(1, this.level + (amount * cooldown) / (1 + heat * 1.8));
        this.touchHistory.set(id, { time, heat: Math.min(9, heat + 0.7) });
        this.memory.objects[id] = Number.isFinite(objectMemory)
            ? Math.max(0, Math.min(1, objectMemory))
            : (this.memory.objects[id] ?? 0);
        this.discover(zone);
        this.dirty = true;
    }
    discover(zone: string) {
        if (!this.memory.discovered.includes(zone)) {
            this.memory.discovered.push(zone);
            this.memory.level = Math.min(1, this.level + 0.05);
            this.dirty = true;
        }
    }
    complete() {
        this.memory.completed = true;
        this.dirty = true;
        this.save();
    }
    update(time: number) {
        if (this.dirty && time - this.lastSave > 2) {
            this.save();
            this.lastSave = time;
        }
    }
    save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(this.memory));
            this.dirty = false;
        } catch {
            /* Experience remains usable without storage. */
        }
    }
    reset() {
        this.memory = fresh();
        this.touchHistory.clear();
        this.save();
    }
    debugLevel(value: number) {
        if (!Number.isFinite(value)) return;
        this.memory.level = Math.max(0, Math.min(1, value));
        this.dirty = true;
    }
}
