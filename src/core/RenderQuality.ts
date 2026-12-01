/** Changes only canvas resolution. Uses sustained samples and hysteresis, never a single stall. */
export class RenderQuality {
    scale = 1;
    automatic = true;
    private elapsed = 0;
    private frames = 0;
    private fastWindows = 0;

    setAutomatic(automatic: boolean) {
        this.automatic = automatic;
        this.scale = 1;
        this.clearSamples();
    }

    clearSamples() {
        this.elapsed = 0;
        this.frames = 0;
        this.fastWindows = 0;
    }

    sample(seconds: number): boolean {
        if (!this.automatic || !Number.isFinite(seconds) || seconds <= 0 || seconds > 0.25)
            return false;
        this.elapsed += seconds;
        this.frames++;
        if (this.elapsed < 2) return false;
        const average = this.elapsed / this.frames;
        this.elapsed = 0;
        this.frames = 0;
        const previous = this.scale;
        if (average > 1 / 30) {
            this.scale = Math.max(0.6, Math.round((this.scale - 0.1) * 10) / 10);
            this.fastWindows = 0;
        } else if (average < 1 / 55) {
            if (++this.fastWindows >= 3) {
                this.scale = Math.min(1, Math.round((this.scale + 0.1) * 10) / 10);
                this.fastWindows = 0;
            }
        } else this.fastWindows = 0;
        return previous !== this.scale;
    }
}
