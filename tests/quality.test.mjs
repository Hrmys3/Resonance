import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(
    fs.readFileSync(new URL('../src/core/RenderQuality.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const { RenderQuality } = await import(
    `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
);
function frames(quality, count, dt) {
    for (let i = 0; i < count; i++) quality.sample(dt);
}
test('resolution responds to sustained slow frames and is bounded', () => {
    const quality = new RenderQuality();
    frames(quality, 10, 0.05);
    assert.equal(quality.scale, 1);
    frames(quality, 40, 0.05);
    assert.equal(quality.scale, 0.9);
    frames(quality, 500, 0.05);
    assert.equal(quality.scale, 0.6);
});
test('resolution recovery is slower and stable frames do not oscillate', () => {
    const quality = new RenderQuality();
    frames(quality, 500, 0.05);
    frames(quality, 150, 1 / 60);
    assert.equal(quality.scale, 0.6);
    frames(quality, 400, 1 / 60);
    assert.equal(quality.scale, 0.7);
    frames(quality, 500, 1 / 40);
    assert.equal(quality.scale, 0.7);
});
test('native quality, invalid deltas and tab changes do not cause unwanted resizing', () => {
    const quality = new RenderQuality();
    for (const value of [NaN, Infinity, -1, 0, 10]) assert.equal(quality.sample(value), false);
    quality.setAutomatic(false);
    frames(quality, 500, 0.05);
    assert.equal(quality.scale, 1);
    quality.setAutomatic(true);
    frames(quality, 30, 0.05);
    quality.clearSamples();
    frames(quality, 15, 0.05);
    assert.equal(quality.scale, 1);
});
