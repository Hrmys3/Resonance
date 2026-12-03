import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(
    fs.readFileSync(new URL('../src/player/Movement.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext } },
).outputText;
const { walkable, triggerDistance } = await import(
    `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
test('island edges and bridge only allow unlocked ground', () => {
    assert.equal(walkable(0, 0, 0), true);
    assert.equal(walkable(5, 0, 0), false);
    assert.equal(walkable(5, 0, 0.55), true);
    assert.equal(walkable(5, 2, 0.55), false);
    assert.equal(walkable(11, -4, 1), true);
    assert.equal(walkable(18, 0, 1), false);
});
test('keyboard distance uses ground footprints, sphere distance follows surface', () => {
    assert.equal(triggerDistance([0, 0, 0], [0, 8, 0]), 0);
    assert.equal(triggerDistance([0, 0, 0], [3, 5, 4]), 5);
    assert.ok(Math.abs(triggerDistance([10, 0, 0], [0, 12, 0], [0, 0, 0]) - 5 * Math.PI) < 1e-8);
    assert.equal(triggerDistance([10, 0, 0], [12, 0, 0], [0, 0, 0]), 0);
});
