import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
function module(path) {
    let source = fs.readFileSync(new URL(path, import.meta.url), 'utf8');
    if (path.includes('Composition'))
        source = source.replace('../music/MusicTheory', module('../src/music/MusicTheory.ts'));
    if (path.includes('CompositionStore'))
        source = source.replace('./Composition', module('../src/creation/Composition.ts'));
    return `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64')}`;
}
const { Composition } = await import(module('../src/creation/Composition.ts'));
test('composition builds chords and ordered sequences; pitch edits remove invalid structures', () => {
    const c = new Composition();
    const ids = [60, 64, 67].map((p) => c.add(p, [1, 2, 3]).id);
    const chord = c.combine(ids);
    assert.equal(c.identify(ids).name, 'C Major');
    assert.equal(c.combine([...ids].reverse()).id, chord.id);
    c.append(chord.id);
    c.append(chord.id);
    assert.deepEqual(c.sequence, [chord.id, chord.id]);
    c.change(ids[1], 63);
    assert.equal(c.identify(ids).name, 'C Minor');
    assert.equal(c.sequence.length, 2);
    c.change(ids[1], 62);
    assert.equal(c.chords.length, 0);
    assert.equal(c.sequence.length, 0);
    assert.throws(() => c.append(chord.id));
    c.clear();
    assert.equal(c.notes.length, 0);
    assert.equal(c.chords.length, 0);
});
test('composition validates bounds, unique notes, missing notes and sequence length', () => {
    const c = new Composition();
    assert.throws(() => c.add(128, [0, 0, 0]));
    assert.throws(() => c.add(60, [NaN, 0, 0]));
    const ids = [60, 64, 67].map((p) => c.add(p, [0, 0, 0]).id);
    assert.throws(() => c.combine([ids[0], ids[0], ids[2]]));
    assert.throws(() => c.combine([0, 1, 99]));
    const chord = c.combine(ids);
    for (let i = 0; i < 8; i++) c.append(chord.id);
    assert.throws(() => c.append(chord.id));
    for (let i = 3; i < 16; i++) c.add(60, [0, 0, 0]);
    assert.throws(() => c.add(60, [0, 0, 0]));
});

const { CompositionStore } = await import(module('../src/creation/CompositionStore.ts'));
function memory() {
    const entries = new Map();
    return {
        getItem: (key) => entries.get(key) ?? null,
        setItem: (key, value) => entries.set(key, value),
        removeItem: (key) => entries.delete(key),
    };
}
function composition() {
    const model = new Composition();
    const notes = [60, 64, 67].map((pitch, i) => model.add(pitch, [i, 2, 3]).id);
    model.append(model.combine(notes).id);
    return model;
}
test('saved composition restores exact positions, IDs, chords and sequence without shared references', () => {
    const original = composition();
    const store = new CompositionStore(() => memoryStore);
    const memoryStore = memory();
    assert.equal(store.save(original), true);
    const restored = new Composition();
    assert.equal(store.load(restored), 'loaded');
    assert.deepEqual(restored.snapshot(), original.snapshot());
    const added = restored.add(72, [4, 5, 6]);
    assert.equal(added.id, 4);
    const snapshot = original.snapshot();
    restored.restore(snapshot);
    snapshot.notes[0].position[0] = 999;
    snapshot.chords[0].notes[0] = 999;
    assert.deepEqual(restored.snapshot(), original.snapshot());
});
test('invalid saved graphs are rejected atomically', () => {
    const model = composition();
    const before = model.snapshot();
    const mutations = [
        (s) => (s.version = 2),
        (s) => (s.notes = null),
        (s) => (s.notes[0].pitch = 128),
        (s) => (s.notes[0].position = [0, NaN, 0]),
        (s) => (s.notes[0].position = [0, 1]),
        (s) => (s.notes[1].id = s.notes[0].id),
        (s) => (s.chords[0].id = s.notes[0].id),
        (s) => (s.chords[0].notes = [0, 1, 99]),
        (s) => (s.chords[0].notes = [0, 0, 2]),
        (s) => (s.sequence = [999]),
        (s) => (s.notes = Array(17).fill(s.notes[0])),
        (s) => (s.sequence = Array(9).fill(3)),
    ];
    for (const mutate of mutations) {
        const bad = structuredClone(before);
        mutate(bad);
        assert.equal(model.restore(bad), false);
        assert.deepEqual(model.snapshot(), before);
    }
});
test('storage failures and corrupt JSON leave the working composition intact', () => {
    const model = composition();
    const before = model.snapshot();
    const blocked = new CompositionStore(() => {
        throw new Error('blocked');
    });
    assert.equal(blocked.load(model), 'unavailable');
    assert.equal(blocked.save(model), false);
    assert.equal(blocked.clear(), false);
    const storage = memory();
    storage.setItem('resonance-composition-v1', '{broken');
    const store = new CompositionStore(() => storage);
    assert.equal(store.load(model), 'invalid');
    assert.deepEqual(model.snapshot(), before);
    assert.equal(storage.getItem('resonance-composition-v1'), '{broken');
});
test('clear removes persisted work and later saves start a fresh composition', () => {
    const storage = memory();
    const store = new CompositionStore(() => storage);
    const model = composition();
    store.save(model);
    model.clear();
    assert.equal(store.clear(), true);
    assert.equal(store.load(new Composition()), 'empty');
    model.add(65, [1, 2, 3]);
    store.save(model);
    const restored = new Composition();
    store.load(restored);
    assert.deepEqual(restored.snapshot(), model.snapshot());
});
test('pitch edits persist invalidated chord and sequence cleanup', () => {
    const model = composition();
    model.change(1, 62);
    const storage = memory();
    const store = new CompositionStore(() => storage);
    store.save(model);
    const restored = new Composition();
    store.load(restored);
    assert.equal(restored.notes[1].pitch, 62);
    assert.equal(restored.chords.length, 0);
    assert.equal(restored.sequence.length, 0);
});

test('diminished triads survive composition save and restore', () => {
    const model = new Composition();
    const ids = [59, 62, 65].map((pitch) => model.add(pitch, [10, 0, 0]).id);
    const chord = model.combine(ids);
    model.append(chord.id);
    const restored = new Composition();
    assert.equal(restored.restore(model.snapshot()), true);
    assert.equal(restored.identify(ids).type, 'diminished');
    assert.deepEqual(restored.sequence, [chord.id]);
});

test('triads and sevenths with shared voices remain distinct and restore safely', () => {
    const model = new Composition();
    const ids = [60, 64, 67, 71].map((pitch) => model.add(pitch, [10, 0, 0]).id);
    const triad = model.combine(ids.slice(0, 3));
    const seventh = model.combine(ids);
    assert.notEqual(triad.id, seventh.id);
    model.append(seventh.id);
    const restored = new Composition();
    assert.equal(restored.restore(model.snapshot()), true);
    assert.equal(restored.identify(seventh.notes).type, 'major7');
    assert.equal(restored.chords.length, 2);
});
