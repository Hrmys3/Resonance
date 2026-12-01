/** One-shot, resumable visual milestone, independent of resonance and music validation. */
export class PlanetFormationSystem {
    elapsed = 0;
    started = false;
    completed = false;
    readonly duration = 15;

    get progress() {
        return this.elapsed / this.duration;
    }

    start() {
        if (this.started) return false;
        this.started = true;
        return true;
    }

    update(dt: number) {
        if (!this.started || this.completed || !Number.isFinite(dt) || dt <= 0) return;
        this.elapsed = Math.min(this.duration, this.elapsed + dt);
        this.completed = this.elapsed === this.duration;
    }

    restore() {
        this.started = this.completed = true;
        this.elapsed = this.duration;
    }

    reset() {
        this.started = this.completed = false;
        this.elapsed = 0;
    }
}
