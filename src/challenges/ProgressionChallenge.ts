export const progressionOrder = [0, 2, 3, 1] as const;

export class ProgressionChallenge {
    started = false;
    completed = false;
    progress = 0;

    start() {
        this.reset();
        this.started = true;
    }

    submit(index: number): boolean {
        if (!this.started) return false;
        if (this.completed) return true;
        if (index !== progressionOrder[this.progress]) {
            this.progress = 0;
            return false;
        }
        this.progress++;
        this.completed = this.progress === progressionOrder.length;
        return true;
    }

    reset() {
        this.started = false;
        this.completed = false;
        this.progress = 0;
    }
}
