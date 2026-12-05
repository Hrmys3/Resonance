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
    assert.throws(() => modal.modalChord(0, 10));
});
test('planet longitude selects three stable regions', () => {
    for (let i = 0; i < 3; i++) {
        const angle = ((i + 0.5) * Math.PI * 2) / 3;
        assert.equal(modal.regionAt(Math.cos(angle), Math.sin(angle)), i);
    }
});

test('nine regions produce all 126 scale-based triads and sevenths', () => {
    assert.equal(modal.modalRegions.length, 9);
    for (let region = 0; region < 9; region++)
        for (let degree = 0; degree < 7; degree++)
            for (const seventh of [false, true]) {
                const chord = modal.modalChord(region, degree, seventh);
                const expected = (seventh ? [0, 2, 4, 6] : [0, 2, 4]).map(
                    (offset) =>
                        modal.modalRegions[region].notes[(degree + offset) % 7] +
                        Math.floor((degree + offset) / 7) * 12,
                );
                assert.deepEqual(chord.notes, expected);
                assert.ok(m.identifyChord(chord.notes), `${region}:${degree}:${seventh}`);
                assert.equal(new Set(chord.notes.map((n) => n % 12)).size, seventh ? 4 : 3);
            }
    assert.deepEqual(modal.modalChord(7, 0, true).notes, [64, 67, 71, 75]);
    assert.match(modal.modalChord(7, 0, true).name, /Minor Major 7/);
    assert.match(modal.modalChord(7, 2).name, /Augmented/);
    assert.match(modal.modalChord(7, 6, true).name, /Diminished 7/);
    assert.match(modal.modalChord(8, 0, true).name, /Minor Major 7/);
    assert.match(modal.modalChord(4, 0, true).cards[0], /F#4/);
    assert.match(modal.modalChord(7, 6).cards[0], /D#5/);
});
test('all fixed crystals lie inside their nine equal-area patches', () => {
    for (let region = 0; region < 9; region++)
        for (let degree = 0; degree < 10; degree++) {
            const [x, y, z] = modal.regionDirection(region, degree);
            assert.equal(modal.regionAt(x, z, y), region);
            const bounds = modal.regionBounds(region);
            assert.ok(Math.acos(y) > bounds.thetaStart && Math.acos(y) < bounds.thetaEnd);
        }
    const counts = Array(9).fill(0);
    for (let y = 0; y < 90; y++)
        for (let lon = 0; lon < 90; lon++) {
            const height = 1 - ((y + 0.5) * 2) / 90,
                r = Math.sqrt(1 - height * height),
                angle = ((lon + 0.5) * Math.PI * 2) / 90;
            counts[modal.regionAt(r * Math.cos(angle), r * Math.sin(angle), height)]++;
        }
    assert.deepEqual(counts, Array(9).fill(900));
});
test('region transitions distinguish shared roots, shared collections and tonal arrivals', () => {
    assert.match(modal.regionTransition(2, 4).text, /主音保持不变/);
    assert.match(modal.regionTransition(0, 2).text, /音集相同/);
    const transition = modal.regionTransition(0, 7);
    assert.match(transition.text, /属七/);
    assert.deepEqual(transition.chords[1], [71, 75, 78, 81]);
    assert.deepEqual(transition.chords[2], [64, 67, 71]);
    for (let from = 0; from < 9; from++)
        for (let to = 0; to < 9; to++)
            assert.ok(
                modal.regionTransition(from, to).chords.every((notes) => m.identifyChord(notes)),
            );
});

test('all 108 tonalities provide ten distinct triads and matching seventh chords', () => {
    try {
        for (let mode = 0; mode < 9; mode++)
            for (let tonic = 0; tonic < 12; tonic++) {
                modal.configureRegion(0, { tonic, mode });
                const signatures = new Set();
                for (let degree = 0; degree < 10; degree++) {
                    const triad = modal.modalChord(0, degree);
                    const seventh = modal.modalChord(0, degree, true);
                    assert.equal(triad.notes.length, 3);
                    assert.equal(seventh.notes.length, 4);
                    assert.deepEqual(seventh.notes.slice(0, 3), triad.notes);
                    assert.ok(m.identifyChord(triad.notes));
                    assert.ok(m.identifyChord(seventh.notes));
                    signatures.add(
                        triad.notes
                            .map((n) => n % 12)
                            .sort((a, b) => a - b)
                            .join(','),
                    );
                    if (degree >= 7) assert.match(triad.cards[0], /借用|副属/);
                }
                assert.equal(signatures.size, 10, `${tonic}:${mode}`);
            }
    } finally {
        modal.restoreRegionSettings(null);
    }
});

test('regional tonality restore validates data, preserves other regions and updates transition targets', () => {
    try {
        const original = modal.modalChord(1, 0).notes;
        modal.configureRegion(0, { tonic: 9, mode: 7 });
        assert.deepEqual(modal.modalChord(0, 0).notes, [69, 72, 76]);
        assert.deepEqual(modal.modalChord(1, 0).notes, original);
        assert.deepEqual(modal.regionTransition(1, 0).chords[2], [69, 72, 76]);
        const saved = JSON.parse(
            JSON.stringify(modal.modalRegions.map(({ tonic, mode }) => ({ tonic, mode }))),
        );
        modal.restoreRegionSettings(null);
        modal.restoreRegionSettings(saved);
        assert.equal(modal.modalRegions[0].mode, 7);
        assert.equal(modal.modalRegions[0].tonic, 9);
        modal.restoreRegionSettings([{ tonic: 12, mode: 0 }, null, { tonic: 2, mode: 99 }]);
        assert.equal(modal.modalRegions[0].tonic, 0);
        assert.equal(modal.modalRegions[1].tonic, 9);
        assert.equal(modal.modalRegions[2].mode, 2);
        assert.throws(() => modal.configureRegion(0, { tonic: NaN, mode: 0 }));
    } finally {
        modal.restoreRegionSettings(null);
    }
});

test('transposed enharmonic note labels retain their written octave', () => {
    try {
        modal.configureRegion(0, { tonic: 6, mode: 4 });
        assert.match(modal.modalChord(0, 3).cards[0], /B#4/);
        modal.configureRegion(1, { tonic: 6, mode: 4 });
        assert.match(modal.regionTransition(0, 1).text, /没有改变调性/);
    } finally {
        modal.restoreRegionSettings(null);
    }
});
