import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// The fallback supports the development sandbox before npm dependencies are available.
// Normal checkouts resolve the project's own TypeScript dependency first.
const require = createRequire(import.meta.url);
let ts;
try {
    ts = require('typescript');
} catch {
    ts = require('/home/reptac22/.vscode-server/bin/69047191fc427f2f92828279aae1d90d8eeda7ab/extensions/node_modules/typescript/lib/typescript.js');
}
const temp = await mkdtemp(join(tmpdir(), 'resonance-tests-'));
const source = await readFile(
    new URL('../src/systems/ResonanceSystem.ts', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022, strict: true },
    reportDiagnostics: true,
});
assert.deepEqual(compiled.diagnostics, [], 'The state system must transpile without syntax errors');
const modulePath = join(temp, 'ResonanceSystem.mjs');
await writeFile(modulePath, compiled.outputText);
const { ResonanceSystem } = await import(pathToFileURL(modulePath));
after(() => rm(temp, { recursive: true, force: true }));

const KEY = 'resonance-world-v1';
let values;
beforeEach(() => {
    values = new Map();
    globalThis.localStorage = {
        getItem(key) {
            return values.get(key) ?? null;
        },
        setItem(key, value) {
            values.set(key, String(value));
        },
        removeItem(key) {
            values.delete(key);
        },
    };
});
const closeTo = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} must equal ${expected}`);

test('a new object awakens its region once; repeated discovery never farms resonance', () => {
    const world = new ResonanceSystem();
    world.touch('plant-0', 'plant', 'forest', 0.1, 0);
    closeTo(world.level, 0.06);
    for (let i = 0; i < 100; i++) world.discover('forest');
    closeTo(world.level, 0.06);
    world.discover('crystal');
    world.discover('echo');
    closeTo(world.level, 0.16);
    assert.deepEqual(world.memory.discovered, ['forest', 'crystal', 'echo']);
});

test('rapid repeated clicks do not fill the world and revisiting later recovers value', () => {
    const world = new ResonanceSystem();
    world.touch('crystal-0', 'crystal', 'crystal', 0.1, 0);
    const initial = world.level;
    for (let i = 1; i <= 200; i++) world.touch('crystal-0', 'crystal', 'crystal', 0.5, i * 0.1);
    closeTo(world.level, initial);
    world.touch('crystal-0', 'crystal', 'crystal', 0.6, 23);
    const warmGain = world.level - initial;
    assert.ok(
        warmGain > 0 && warmGain < 0.005,
        'a frequently touched object has diminishing value',
    );
    const beforeRecovery = world.level;
    world.touch('crystal-0', 'crystal', 'crystal', 0.7, 180);
    const recoveredGain = world.level - beforeRecovery;
    assert.ok(
        recoveredGain > warmGain * 3 && recoveredGain <= 0.015,
        'quiet time restores its contribution',
    );
});

test('exploring different objects contributes more than repeating one on the same timing', () => {
    const varied = new ResonanceSystem();
    const repeated = new ResonanceSystem();
    for (let i = 0; i < 25; i++) {
        varied.touch(`plant-${i}`, 'plant', 'forest', 0.2, i * 3);
        repeated.touch('plant-0', 'plant', 'forest', 0.2, i * 3);
    }
    assert.ok(varied.level > repeated.level * 1.5);
});

test('resonance stays bounded through many valid interactions and debug values', () => {
    const world = new ResonanceSystem();
    for (let i = 0; i < 500; i++) world.touch(`creature-${i}`, 'creature', 'forest', 0.5, i * 3);
    assert.equal(world.level, 1);
    world.debugLevel(-4);
    assert.equal(world.level, 0);
    world.debugLevel(7);
    assert.equal(world.level, 1);
    world.debugLevel(Number.NaN);
    assert.equal(world.level, 1, 'an invalid debug value must not poison the live world');
});

test('object memory is bounded when recording a touch, before any reload', () => {
    const world = new ResonanceSystem();
    world.touch('plant-0', 'plant', 'forest', 3, 0);
    assert.equal(world.memory.objects['plant-0'], 1);
    world.touch('plant-1', 'plant', 'forest', -0.4, 3);
    assert.equal(world.memory.objects['plant-1'], 0);
    world.touch('plant-2', 'plant', 'forest', Number.NaN, 6);
    assert.equal(world.memory.objects['plant-2'], 0);
});

test('save and reload retain touch traces and do not rediscover an old region', () => {
    const first = new ResonanceSystem();
    first.touch('plant-3', 'plant', 'forest', 0.8, 0);
    first.touch('orb-1', 'orb', 'echo', 0.4, 5);
    first.save();
    const restored = new ResonanceSystem();
    assert.deepEqual(restored.memory, first.memory);
    const previous = restored.level;
    restored.discover('forest');
    restored.discover('echo');
    assert.equal(restored.level, previous);
});

test('completion is saved immediately and remains one-shot after reload', () => {
    const world = new ResonanceSystem();
    world.debugLevel(1);
    assert.equal(world.completed, false);
    world.complete();
    assert.equal(world.completed, true);
    const restored = new ResonanceSystem();
    assert.equal(restored.level, 1);
    assert.equal(
        restored.completed,
        true,
        'the finale gate can suppress repeat playback after reload',
    );
    restored.touch('crystal-0', 'crystal', 'crystal', 0.4, 4);
    assert.equal(restored.completed, true);
    assert.equal(restored.level, 1);
});

test('reset removes progression, completion, object memory and interaction heat durably', () => {
    const world = new ResonanceSystem();
    for (let i = 0; i < 15; i++) world.touch('plant-0', 'plant', 'forest', 0.9, i * 0.1);
    world.debugLevel(1);
    world.complete();
    world.reset();
    assert.deepEqual(world.memory, { level: 0, objects: {}, discovered: [], completed: false });
    assert.deepEqual(new ResonanceSystem().memory, world.memory);
    world.touch('plant-0', 'plant', 'forest', 0.1, 1.5);
    closeTo(world.level, 0.06);
});

test('corrupt storage falls back safely and old out-of-range values are sanitized', () => {
    values.set(KEY, '{broken-json');
    assert.equal(new ResonanceSystem().level, 0);
    values.set(
        KEY,
        JSON.stringify({
            level: 7,
            objects: { a: 3, b: -5, c: 'bad' },
            discovered: ['forest', null, 2],
            completed: true,
        }),
    );
    const world = new ResonanceSystem();
    assert.equal(world.level, 1);
    assert.deepEqual(world.memory.objects, { a: 1, b: 0 });
    assert.deepEqual(world.memory.discovered, ['forest']);
});

test('blocked browser storage does not prevent interaction or reset', () => {
    globalThis.localStorage = {
        getItem() {
            throw new Error('Storage blocked');
        },
        setItem() {
            throw new Error('Storage blocked');
        },
    };
    const world = new ResonanceSystem();
    assert.doesNotThrow(() => {
        world.touch('plant-0', 'plant', 'forest', 0.1, 0);
        world.update(3);
        world.complete();
        world.reset();
    });
    assert.equal(world.level, 0);
});
