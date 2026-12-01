import { identifyChord, identifyInterval } from '../music/MusicTheory';
export class ChallengeSystem {
    started = false;
    completed = false;
    constructor(readonly id: 'interval' | 'chord') {}
    start() {
        this.started = true;
        this.completed = false;
    }
    validate(notes: readonly number[]): boolean {
        if (!this.started || notes.some((n) => !Number.isInteger(n) || n < 0 || n > 127))
            return false;
        if (this.id === 'interval')
            return (
                notes.length === 2 &&
                notes[0] === 60 &&
                notes[1] > notes[0] &&
                identifyInterval(notes[0], notes[1]).semitones === 7
            );
        const chord = identifyChord(notes);
        return notes.length === 3 && (chord?.root ?? -1) % 12 === 0 && chord?.type === 'major';
    }
    submit(notes: readonly number[]): boolean {
        if (this.completed) return true;
        if (!this.validate(notes)) return false;
        this.onSuccess();
        return true;
    }
    onSuccess() {
        this.completed = true;
    }
    reset() {
        this.started = false;
        this.completed = false;
    }
}
