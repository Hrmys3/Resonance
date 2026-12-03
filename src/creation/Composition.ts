import { assertMidi, identifyChord } from '../music/MusicTheory';

export interface CompositionNote {
    id: number;
    pitch: number;
    position: [number, number, number];
}

export interface CompositionSnapshot {
    version: 1;
    notes: CompositionNote[];
    chords: { id: number; notes: number[] }[];
    sequence: number[];
}

/** Serializable musical state; rendering and audio consume the same notes. */
export class Composition {
    notes: CompositionNote[] = [];
    chords: { id: number; notes: number[] }[] = [];
    sequence: number[] = [];
    private nextId = 0;

    add(pitch: number, position: [number, number, number]) {
        assertMidi(pitch);
        if (this.notes.length >= 16) throw new Error('最多放置 16 个音符。');
        if (!position.every(Number.isFinite)) throw new Error('无效位置。');
        const note = { id: this.nextId++, pitch, position };
        this.notes.push(note);
        return note;
    }

    change(id: number, pitch: number) {
        assertMidi(pitch);
        const note = this.notes.find((n) => n.id === id);
        if (!note) return;
        note.pitch = pitch;
        this.chords = this.chords.filter((c) => this.identify(c.notes));
        this.sequence = this.sequence.filter((id) => this.chords.some((c) => c.id === id));
    }

    identify(ids: number[]) {
        const notes = ids.map((id) => this.notes.find((n) => n.id === id));
        if (notes.some((n) => !n)) return null;
        return identifyChord(notes.map((n) => n!.pitch));
    }

    combine(ids: number[]) {
        if (
            ![3, 4].includes(ids.length) ||
            new Set(ids).size !== ids.length ||
            !this.identify(ids)
        ) {
            throw new Error('请选择三个或四个音组成三和弦或七和弦。');
        }
        const existing = this.chords.find(
            (c) => c.notes.length === ids.length && c.notes.every((id) => ids.includes(id)),
        );
        if (existing) return existing;
        if (this.chords.length >= 8) throw new Error('最多构建 8 个和弦。');
        const chord = { id: this.nextId++, notes: [...ids] };
        this.chords.push(chord);
        return chord;
    }

    append(id: number) {
        if (!this.chords.some((c) => c.id === id)) throw new Error('先选择一个已构建的和弦。');
        if (this.sequence.length >= 8) throw new Error('序列最多包含 8 个和弦。');
        this.sequence.push(id);
    }

    snapshot(): CompositionSnapshot {
        return {
            version: 1,
            notes: this.notes.map((note) => ({ ...note, position: [...note.position] })),
            chords: this.chords.map((chord) => ({ ...chord, notes: [...chord.notes] })),
            sequence: [...this.sequence],
        };
    }

    restore(data: unknown): boolean {
        if (!data || typeof data !== 'object') return false;
        const value = data as Partial<CompositionSnapshot>;
        if (
            value.version !== 1 ||
            !Array.isArray(value.notes) ||
            value.notes.length > 16 ||
            !Array.isArray(value.chords) ||
            value.chords.length > 8 ||
            !Array.isArray(value.sequence) ||
            value.sequence.length > 8
        )
            return false;
        const validId = (id: number) =>
            Number.isSafeInteger(id) && id >= 0 && id < Number.MAX_SAFE_INTEGER - 32;
        const ids = new Set<number>();
        const candidate = new Composition();
        for (const note of value.notes) {
            if (
                !note ||
                !validId(note.id) ||
                ids.has(note.id) ||
                !Number.isInteger(note.pitch) ||
                note.pitch < 0 ||
                note.pitch > 127 ||
                !Array.isArray(note.position) ||
                note.position.length !== 3 ||
                !note.position.every((n) => Number.isFinite(n) && Math.abs(n) < 1000)
            )
                return false;
            ids.add(note.id);
            candidate.notes.push({ id: note.id, pitch: note.pitch, position: [...note.position] });
        }
        for (const chord of value.chords) {
            if (
                !chord ||
                !validId(chord.id) ||
                ids.has(chord.id) ||
                !Array.isArray(chord.notes) ||
                ![3, 4].includes(chord.notes.length) ||
                new Set(chord.notes).size !== chord.notes.length ||
                !candidate.identify(chord.notes)
            )
                return false;
            ids.add(chord.id);
            candidate.chords.push({ id: chord.id, notes: [...chord.notes] });
        }
        if (value.sequence.some((id) => !candidate.chords.some((chord) => chord.id === id)))
            return false;
        this.notes = candidate.notes;
        this.chords = candidate.chords;
        this.sequence = [...value.sequence];
        this.nextId = Math.max(-1, ...ids) + 1;
        return true;
    }

    clear() {
        this.notes = [];
        this.chords = [];
        this.sequence = [];
        this.nextId = 0;
    }
}
