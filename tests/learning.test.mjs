import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(
    fs.readFileSync(new URL('../src/learning/LearningSystem.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { LearningSystem } = await import(
    `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
const intervalActions = [
    { kind: 'touch', note: 62 },
    { kind: 'touch', note: 60 },
    ...[64, 67, 63].map((note) => ({ kind: 'move', note })),
];
test('discovery and manipulation gate lessons; replay and wrong notes cannot skip them', () => {
    const learning = new LearningSystem();
    assert.equal(learning.dispatch({ kind: 'play', third: 64 }), false);
    assert.equal(learning.dispatch({ kind: 'move', note: 64 }), false);
    intervalActions.forEach((event) => assert.equal(learning.dispatch(event), true));
    assert.deepEqual(learning.completedLessons, ['intervals']);
    assert.equal(learning.triads, false);
    assert.equal(learning.dispatch({ kind: 'move', note: 67 }), false);
    learning.dispatch({ kind: 'continue' });
    assert.equal(learning.triads, true);
    learning.dispatch({ kind: 'touch', note: 67 });
    assert.equal(learning.dispatch({ kind: 'play', third: 63 }), false);
    learning.dispatch({ kind: 'play', third: 64 });
    learning.dispatch({ kind: 'move', note: 63 });
    learning.dispatch({ kind: 'move', note: 64 });
    assert.equal(learning.complete, true);
    assert.deepEqual(learning.completedLessons, ['intervals', 'triads']);
    assert.equal(learning.dispatch({ kind: 'continue' }), false);
});
test('completed lessons survive reload and reset clears them', () => {
    const values = new Map();
    const storage = {
        getItem: (k) => values.get(k) ?? null,
        setItem: (k, v) => values.set(k, v),
        removeItem: (k) => values.delete(k),
    };
    const learning = new LearningSystem(storage);
    intervalActions.forEach((event) => learning.dispatch(event));
    const restored = new LearningSystem(storage);
    assert.equal(restored.step.id, 'discover-fifth');
    restored.reset();
    assert.equal(new LearningSystem(storage).step.id, 'discover');
    assert.deepEqual(restored.unlockedConcepts, []);
});
test('unavailable or corrupt storage does not block learning', () => {
    const storage = {
        getItem: () => '{broken',
        setItem: () => {
            throw Error();
        },
        removeItem: () => {
            throw Error();
        },
    };
    const learning = new LearningSystem(storage);
    assert.equal(learning.dispatch({ kind: 'touch', note: 60 }), true);
    learning.reset();
    assert.equal(learning.step.id, 'discover');
});
