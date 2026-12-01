import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
function module(path) {
    let source = fs.readFileSync(new URL(path, import.meta.url), 'utf8');
    if (path.includes('Challenge'))
        source = source.replace('../music/MusicTheory', module('../src/music/MusicTheory.ts'));
    return `data:text/javascript;base64,${Buffer.from(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64')}`;
}
const { ChallengeSystem } = await import(module('../src/challenges/ChallengeSystem.ts'));
for (const [id, correct, wrong] of [
    ['interval', [60, 67], [60, 64]],
    ['chord', [60, 64, 67], [60, 63, 67]],
]) {
    test(`${id}: start, incorrect, correct, complete and reset`, () => {
        const challenge = new ChallengeSystem(id);
        assert.equal(challenge.submit(correct), false);
        challenge.start();
        assert.equal(challenge.submit(wrong), false);
        assert.equal(challenge.completed, false);
        assert.equal(challenge.submit(correct), true);
        assert.equal(challenge.completed, true);
        challenge.reset();
        assert.equal(challenge.started, false);
        assert.equal(challenge.completed, false);
    });
}
test('chord accepts octave equivalence, interval requires an ascending fifth above C4', () => {
    const chord = new ChallengeSystem('chord');
    chord.start();
    assert.equal(chord.validate([64, 67, 72]), true);
    assert.equal(chord.validate([60, 64, NaN]), false);
    const interval = new ChallengeSystem('interval');
    interval.start();
    assert.equal(interval.validate([60, 53]), false);
    assert.equal(interval.validate([62, 69]), false);
});

const { ProgressionChallenge } = await import(module('../src/challenges/ProgressionChallenge.ts'));
test('progression requires order; mistakes reset gently and replay cannot advance it', () => {
    const challenge = new ProgressionChallenge();
    assert.equal(challenge.submit(0), false);
    challenge.start();
    assert.equal(challenge.submit(0), true);
    assert.equal(challenge.submit(1), false);
    assert.equal(challenge.progress, 0);
    for (const index of [0, 2, 3, 1]) assert.equal(challenge.submit(index), true);
    assert.equal(challenge.completed, true);
    challenge.reset();
    assert.equal(challenge.started, false);
    assert.equal(challenge.completed, false);
    assert.equal(challenge.progress, 0);
    challenge.start();
    assert.equal(challenge.submit(99), false);
});
