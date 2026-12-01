import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(
    fs.readFileSync(new URL('../src/systems/WorldGrowthSystem.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { WorldGrowthSystem, WorldGrowthStage: S } = await import(
    `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
test('terrain grows continuously across four seconds and stages never regress', () => {
    const g = new WorldGrowthSystem();
    g.unlockStage(S.INTERVALS);
    g.growTerrain(0.55);
    assert.equal(g.progress, 0);
    g.update(2);
    assert.equal(g.progress, 0.275);
    g.update(2);
    assert.equal(g.progress, 0.55);
    g.unlockStage(S.SEED);
    assert.equal(g.stage, S.INTERVALS);
    g.unlockStage(S.TRIADS);
    g.growTerrain(0.45);
    g.update(4);
    assert.equal(g.progress, 1);
});
test('region and bridge events are idempotent; reset clears all growth', () => {
    const g = new WorldGrowthSystem();
    assert.equal(g.revealRegion('next'), true);
    assert.equal(g.revealRegion('next'), false);
    g.createConnection('seed', 'next');
    g.createConnection('next', 'seed');
    assert.equal(g.connections.size, 1);
    g.growTerrain(10);
    g.update(4);
    assert.equal(g.progress, 1);
    g.reset();
    assert.equal(g.stage, S.SEED);
    assert.equal(g.progress, 0);
    assert.equal(g.target, 0);
    assert.equal(g.connections.size, 0);
    assert.deepEqual([...g.regions], ['seed']);
});
test('invalid deltas and amounts cannot poison growth', () => {
    const g = new WorldGrowthSystem();
    g.growTerrain(NaN);
    g.update(Infinity);
    g.unlockStage(99);
    assert.equal(g.progress, 0);
    assert.equal(g.stage, S.SEED);
});

const formationSource = ts.transpileModule(
    fs.readFileSync(new URL('../src/systems/PlanetFormationSystem.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { PlanetFormationSystem } = await import(
    `data:text/javascript;base64,${Buffer.from(formationSource).toString('base64')}`
);
test('planet formation is one-shot, lasts fifteen seconds, restores and resets', () => {
    const planet = new PlanetFormationSystem();
    planet.update(10);
    assert.equal(planet.progress, 0);
    assert.equal(planet.start(), true);
    assert.equal(planet.start(), false);
    planet.update(7.5);
    assert.equal(planet.progress, 0.5);
    for (const dt of [NaN, Infinity, -3]) planet.update(dt);
    assert.equal(planet.progress, 0.5);
    planet.update(7.5);
    assert.equal(planet.completed, true);
    planet.update(50);
    assert.equal(planet.progress, 1);
    planet.reset();
    assert.equal(planet.started, false);
    assert.equal(planet.progress, 0);
    planet.restore();
    assert.equal(planet.completed, true);
    assert.equal(planet.start(), false);
});
