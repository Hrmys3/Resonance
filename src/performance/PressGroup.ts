/** Nearby simultaneous keydowns contribute one growth impulse. Each key keeps its own sound. */
export class PressGroup {
    private held = new Set<string>();
    private members = new Set<string>();
    private began = -Infinity;

    down(key: string, now: number): 'repeat' | 'combined' | 'new' {
        if (this.held.has(key)) return 'repeat';
        const combined = this.held.size > 0 && now - this.began <= 50 && !this.members.has(key);
        if (!combined) {
            this.began = now;
            this.members.clear();
        }
        this.held.add(key);
        this.members.add(key);
        return combined ? 'combined' : 'new';
    }

    up(key: string) {
        this.held.delete(key);
    }

    clear() {
        this.held.clear();
        this.members.clear();
        this.began = -Infinity;
    }
}
