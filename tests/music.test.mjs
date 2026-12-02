import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import ts from 'typescript';
const source = ts.transpileModule(
    fs.readFileSync(new URL('../src/music/MusicTheory.ts', import.meta.url), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } },
).outputText;
const m = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
test('note conversion round-trips every MIDI note, including enharmonics', () => {
    assert.equal(m.noteToMidi('C4'), 60);
    assert.equal(m.getNoteName(60), 'C4');
    assert.equal(m.noteToMidi('D#4'), m.noteToMidi('Eb4'));
    for (let i = 0; i < 128; i++) assert.equal(m.noteToMidi(m.getNoteName(i)), i);
    assert.equal(m.midiToFrequency(69), 440);
    for (const invalid of [-1, 128, NaN, 60.5]) assert.throws(() => m.getNoteName(invalid));
});
test('thirds, fifth and octave have correct semitone distances', () => {
    for (const [note, label] of [
        [63, 'm3'],
        [64, 'M3'],
        [67, 'P5'],
        [72, 'P8'],
    ])
        assert.equal(m.identifyInterval(60, note).shortName, label);
});
test('triads recognize inversions, octave displacement and doubled roots', () => {
    for (const notes of [
        [60, 64, 67],
        [64, 67, 72],
        [72, 55, 64, 60],
    ])
        assert.equal(m.identifyChord(notes).name, 'C Major');
    assert.equal(m.identifyChord([60, 63, 67]).name, 'C Minor');
    assert.equal(m.identifyChord([60, 62, 67]), null);
    assert.equal(m.identifyChord([60, 64]), null);
});
test('major scale and diatonic progression use correct MIDI pitches', () => {
    assert.deepEqual(m.majorScale(60), [60, 62, 64, 65, 67, 69, 71]);
    assert.deepEqual(
        m.createProgression(60, ['I', 'V', 'vi', 'IV']).map((c) => c.notes),
        [
            [60, 64, 67],
            [67, 71, 74],
            [69, 72, 76],
            [65, 69, 72],
        ],
    );
});

test('I IV V vi contain only C major pitch classes and retain their triad quality', () => {
    const scale = new Set(m.majorScale(60).map((note) => note % 12));
    const chords = m.createProgression(60, ['I', 'IV', 'V', 'vi']);
    assert.deepEqual(
        chords.map((chord) => chord.name),
        ['C Major', 'F Major', 'G Major', 'A Minor'],
    );
    for (const chord of chords) {
        assert.ok(chord.notes.every((note) => scale.has(note % 12)));
        assert.equal(m.identifyChord(chord.notes).type, chord.type);
        assert.equal(m.identifyInterval(chord.notes[0], chord.notes[2]).shortName, 'P5');
    }
});

const modalSource = fs
    .readFileSync(new URL('../src/music/ModalRegions.ts', import.meta.url), 'utf8')
    .replace(
        './MusicTheory',
        `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`,
    );
const modal = await import(
    `data:text/javascript;base64,${Buffer.from(ts.transpileModule(modalSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64')}`
);
test('all twenty-one regional triads stay in their scale with correct qualities', () => {
    const expected = [
        ['major', 'minor', 'minor', 'major', 'major', 'minor', 'diminished'],
        ['minor', 'diminished', 'major', 'minor', 'minor', 'major', 'major'],
        ['minor', 'minor', 'major', 'major', 'minor', 'diminished', 'major'],
    ];
    for (let region = 0; region < 3; region++) {
        for (let degree = 0; degree < 7; degree++) {
            const chord = modal.modalChord(region, degree);
            assert.equal(m.identifyChord(chord.notes).type, expected[region][degree]);
            assert.equal(chord.notes[0], modal.modalRegions[region].notes[degree]);
            assert.ok(
                chord.notes.every((n) =>
                    modal.modalRegions[region].notes.some((p) => p % 12 === n % 12),
                ),
            );
            assert.equal(chord.cards.length, 3);
        }
    }
    assert.deepEqual(modal.modalChord(0, 6).notes, [71, 74, 77]);
    assert.throws(() => modal.modalChord(0, 7));
});
test('planet longitude selects three stable regions', () => {
    for (let i = 0; i < 3; i++) {
        const angle = ((i + 0.5) * Math.PI * 2) / 3;
        assert.equal(modal.regionAt(Math.cos(angle), Math.sin(angle)), i);
    }
});
