import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as nodeModule from 'node:module';
import test from 'node:test';

// Test the real audio module with a small, inspectable Web Audio graph.
// No renderer, browser install, network access, or Three.js runtime is needed.
class Parameter {
    value = 0;
    events = [];
    setValueAtTime(value, time) {
        this.events.push({ method: 'set', value, time });
        this.value = value;
    }
    setTargetAtTime(value, time, constant) {
        this.events.push({ method: 'target', value, time, constant });
    }
    exponentialRampToValueAtTime(value, time) {
        assert(value > 0, 'exponential envelopes must never target zero or a negative value');
        this.events.push({ method: 'exponential', value, time });
    }
    cancelScheduledValues(time) {
        this.events.push({ method: 'cancel', time });
    }
}

class AudioNode {
    connections = [];
    starts = [];
    stops = [];
    disconnected = false;
    constructor(kind) {
        this.kind = kind;
        for (const key of [
            'gain',
            'frequency',
            'threshold',
            'knee',
            'ratio',
            'attack',
            'release',
            'positionX',
            'positionY',
            'positionZ',
        ])
            this[key] = new Parameter();
    }
    connect(node) {
        assert(node, 'audio outputs must connect to a defined node');
        this.connections.push(node);
        return node;
    }
    disconnect() {
        this.disconnected = true;
    }
    start(time = 0) {
        this.starts.push(time);
    }
    stop(time = 0) {
        this.stops.push(time);
    }
}

class FakeAudioContext {
    static instances = [];
    currentTime = 0;
    sampleRate = 8000;
    state = 'suspended';
    nodes = [];
    listener = {};
    destination = new AudioNode('destination');
    constructor() {
        FakeAudioContext.instances.push(this);
        for (const prefix of ['position', 'forward', 'up'])
            for (const axis of ['X', 'Y', 'Z']) this.listener[prefix + axis] = new Parameter();
    }
    node(kind) {
        const node = new AudioNode(kind);
        this.nodes.push(node);
        return node;
    }
    createGain() {
        return this.node('gain');
    }
    createDynamicsCompressor() {
        return this.node('compressor');
    }
    createConvolver() {
        return this.node('convolver');
    }
    createBiquadFilter() {
        return this.node('filter');
    }
    createBufferSource() {
        return this.node('bufferSource');
    }
    createPanner() {
        return this.node('panner');
    }
    createOscillator() {
        return this.node('oscillator');
    }
    createBuffer(channels, length) {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { getChannelData: (index) => data[index] };
    }
    async resume() {
        this.state = 'running';
    }
    async suspend() {
        this.state = 'suspended';
    }
    advance(seconds) {
        this.currentTime += seconds;
        for (const node of this.nodes) {
            if (!node.ended && node.stops.length && node.stops.at(-1) <= this.currentTime) {
                node.ended = true;
                node.onended?.();
            }
        }
    }
}

const listeners = new Map();
globalThis.AudioContext = FakeAudioContext;
globalThis.document = {
    hidden: false,
    addEventListener(name, fn) {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(fn);
    },
};

let source = await readFile(new URL('../src/audio/AudioManager.ts', import.meta.url), 'utf8');
source = source.replace(
    /import\s*\{\s*Camera,\s*Vector3\s*\}\s*from\s*'three';/,
    `
class Vector3 {
  x = 0; y = 0; z = 0;
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  applyQuaternion() { return this; }
}
`,
);
let compiled;
if (typeof nodeModule.stripTypeScriptTypes === 'function')
    compiled = nodeModule.stripTypeScriptTypes(source);
else {
    const { default: ts } = await import('typescript');
    compiled = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    }).outputText;
}
const { AudioManager, scaleFrequency } = await import(
    `data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`
);
const latest = () => FakeAudioContext.instances.at(-1);
const lastTarget = (parameter) =>
    parameter.events.filter((event) => event.method === 'target').at(-1);
const close = (actual, expected, epsilon = 0.001) =>
    assert(Math.abs(actual - expected) < epsilon, `${actual} ≈ ${expected}`);

test('all scale degrees, including negative drag offsets, remain in C major pentatonic', () => {
    close(scaleFrequency(0, 4), 261.625565);
    close(scaleFrequency(-1, 4), 220);
    for (let degree = -15; degree <= 25; degree++) {
        const midi = Math.round(69 + 12 * Math.log2(scaleFrequency(degree) / 440));
        assert([0, 2, 4, 7, 9].includes(((midi % 12) + 12) % 12));
        close(scaleFrequency(degree + 5), scaleFrequency(degree) * 2);
    }
});

test('audio unlock is lazy and the entire graph routes through the muted master and safety processors', async () => {
    const before = FakeAudioContext.instances.length;
    const audio = new AudioManager();
    assert.equal(FakeAudioContext.instances.length, before);
    assert.equal(audio.ready, false);
    audio.setMuted(true);
    await audio.start();
    const context = latest();
    assert.equal(audio.ready, true);
    assert.equal(audio.master.gain.value, 0);
    assert.equal(
        context.nodes.filter((node) => node.connections.includes(context.destination)).length,
        1,
    );
    const processors = context.nodes.filter((node) => node.kind === 'compressor');
    assert.equal(processors.length, 2);
    assert.equal(processors[1].threshold.value, -3);
    assert.equal(processors[1].ratio.value, 20);
    audio.setVolume(0.4);
    assert.equal(lastTarget(audio.master.gain).value, 0);
    audio.setMuted(false);
    close(lastTarget(audio.master.gain).value, 0.4);
    audio.setVolume(8);
    assert.equal(audio.volume, 1);
    await audio.start();
    assert.equal(
        FakeAudioContext.instances.length,
        before + 1,
        'repeated entry must reuse its context',
    );
});

test('simultaneous objects all sound, with immediate safe envelopes, harmonic drag and spatial positions', async () => {
    const audio = new AudioManager();
    await audio.start();
    const context = latest();
    const start = context.nodes.length;
    const position = { x: -7, y: 3, z: 8 };
    for (const kind of ['crystal', 'plant', 'orb', 'creature'])
        audio.note(kind, 1, position, 0.8, 2);
    const created = context.nodes.slice(start);
    const panners = created.filter((node) => node.kind === 'panner');
    assert.equal(panners.length, 4, 'notes on the same audio frame must not suppress one another');
    for (const panner of panners) {
        assert.equal(panner.panningModel, 'HRTF');
        assert.equal(panner.positionX.value, -7);
        assert.equal(panner.positionY.value, 3);
        assert.equal(panner.positionZ.value, 8);
        assert(panner.rolloffFactor > 0);
    }
    const crystal = created.filter((node) => node.kind === 'oscillator').slice(0, 3);
    for (let i = 0; i < crystal.length; i++)
        close(crystal[i].frequency.value, scaleFrequency(3, 4) * 2 ** i);
    const envelopes = created.filter((node) => node.kind === 'gain' && node.events?.length);
    assert.equal(envelopes.length, 0); // Automation is owned by each gain's AudioParam.
    const ramps = created.filter((node) =>
        node.gain.events.some((event) => event.method === 'exponential'),
    );
    assert.equal(ramps.length, 4);
    for (const node of ramps) {
        const [attack, decay] = node.gain.events.filter((event) => event.method === 'exponential');
        assert(attack.time <= 0.035, 'impact envelope must become audible within 100 ms');
        close(attack.value, 0.16);
        assert(decay.time > attack.time);
        assert(decay.value <= 0.0001);
    }
});

test('resonance introduces musical layers and emits matching visual callbacks', async () => {
    const audio = new AudioManager();
    await audio.start();
    const context = latest();
    const beats = [];
    audio.onBeat = (kind, index) => beats.push({ kind, index });
    const cycle = (level) => {
        audio.reset();
        audio.setResonance(level);
        beats.length = 0;
        for (let i = 0; i < 18; i++) {
            context.advance(0.72);
            audio.tick(0.016);
        }
        return new Set(beats.map((beat) => beat.kind));
    };
    assert.deepEqual(cycle(0), new Set(['melody']));
    assert.deepEqual(cycle(0.3), new Set(['pad', 'melody']));
    assert.deepEqual(cycle(0.6), new Set(['pad', 'bass', 'rhythm', 'melody']));
    const high = cycle(0.9);
    assert(high.has('melody'));
    assert(beats.every((beat) => beat.index >= 0 && beat.index < 10));
});

test('finale resolves softly, manual instruments remain playable and reset cancels lingering voices', async () => {
    const audio = new AudioManager();
    await audio.start();
    const context = latest();
    audio.setResonance(1);
    audio.finale(0.2);
    audio.tick(0.016);
    const peak = lastTarget(audio.ambient.gain).value;
    audio.finale(0.98);
    audio.tick(0.016);
    assert(lastTarget(audio.ambient.gain).value < peak * 0.2);
    audio.finale(1);
    audio.tick(0.016);
    assert(lastTarget(audio.ambient.gain).value < 0.1);
    const count = audio.activeVoices;
    audio.note('crystal', 0, { x: 0, y: 0, z: 10 });
    assert.equal(audio.activeVoices, count + 1);
    const active = [...audio.transientVoices];
    audio.reset();
    assert.equal(audio.resonance, 0);
    assert.equal(audio.finalProgress, -1);
    for (const voice of active) {
        assert(voice.gain.gain.events.some((event) => event.method === 'cancel'));
        assert(
            voice.oscillators.every(
                (oscillator) => oscillator.stops.at(-1) <= context.currentTime + 0.15,
            ),
        );
    }
    context.advance(0.2);
    assert.equal(audio.activeVoices, 0);
});

test('listener follows the camera, and leaving the tab pauses playback', async () => {
    const audio = new AudioManager();
    await audio.start();
    const context = latest();
    audio.updateListener({
        quaternion: {},
        getWorldPosition: (target) => target.set(4, 5, 23),
        getWorldDirection: (target) => target.set(0, 0, -1),
    });
    assert.equal(lastTarget(context.listener.positionX).value, 4);
    assert.equal(lastTarget(context.listener.positionZ).value, 23);
    assert.equal(lastTarget(context.listener.forwardZ).value, -1);
    document.hidden = true;
    for (const listener of listeners.get('visibilitychange')) listener();
    assert.equal(context.state, 'suspended');
    document.hidden = false;
    for (const listener of listeners.get('visibilitychange')) listener();
    assert.equal(context.state, 'running');
});

test('MIDI teaching voices preserve Eb and E and can start without a drone', async () => {
    const audio = new AudioManager();
    await audio.start({ atmosphere: false });
    const context = latest();
    assert.equal(context.nodes.filter((n) => n.kind === 'oscillator').length, 0);
    const position = { x: 2, y: 3, z: -1 };
    for (const note of [60, 63, 64, 67]) {
        const before = context.nodes.length;
        audio.playNote(note, { position });
        const oscillators = context.nodes.slice(before).filter((n) => n.kind === 'oscillator');
        assert.equal(oscillators[0].frequency.value, 440 * 2 ** ((note - 69) / 12));
    }
    assert.throws(() => audio.playNote(128, { position }), RangeError);
});

test('chord MIDI voices share a start time and retain all three pitches', async () => {
    const audio = new AudioManager();
    await audio.start({ atmosphere: false });
    const context = latest();
    context.currentTime = 4;
    const positions = [
        { x: -3, y: 1, z: 1 },
        { x: 0, y: 2.8, z: -2 },
        { x: 3, y: 4.15, z: 1 },
    ];
    for (const chord of [
        [60, 64, 67],
        [60, 63, 67],
    ]) {
        const before = context.nodes.length;
        audio.playChord(chord, { positions });
        const oscillators = context.nodes.slice(before).filter((n) => n.kind === 'oscillator');
        assert.equal(oscillators.length, 9);
        chord.forEach((note, i) =>
            assert.equal(oscillators[i * 3].frequency.value, 440 * 2 ** ((note - 69) / 12)),
        );
        oscillators.forEach((oscillator) => assert.deepEqual(oscillator.starts, [4]));
    }
    const before = context.nodes.length;
    assert.throws(() => audio.playChord([60, 128, 67], { positions }), RangeError);
    assert.equal(context.nodes.length, before, 'invalid chords cannot partially sound');
});

test('scale notes schedule on audio time in order and reset cancels future notes', async () => {
    const audio = new AudioManager();
    await audio.start({ atmosphere: false });
    const context = latest();
    context.currentTime = 10;
    const notes = [60, 62, 64, 65, 67, 69, 71, 72];
    const positions = notes.map((_, i) => ({ x: i, y: i, z: 0 }));
    const before = context.nodes.length;
    const times = audio.playScale(notes, { positions, step: 0.5 });
    const oscillators = context.nodes.slice(before).filter((n) => n.kind === 'oscillator');
    notes.forEach((note, i) => {
        assert.equal(times[i], 10.04 + i * 0.5);
        assert.deepEqual(oscillators[i * 3].starts, [times[i]]);
        assert.equal(oscillators[i * 3].frequency.value, 440 * 2 ** ((note - 69) / 12));
    });
    audio.reset();
    oscillators.forEach((node) => assert.equal(node.stops.at(-1), 10.15));
    assert.throws(
        () => audio.playScale([60, 128], { positions: positions.slice(0, 2) }),
        RangeError,
    );
});

test('progression schedules simultaneous triads on the audio clock and cancels future voices', async () => {
    const audio = new AudioManager();
    await audio.start({ atmosphere: false });
    const context = latest();
    context.currentTime = 5;
    const chords = [
        [60, 64, 67],
        [67, 71, 74],
        [69, 72, 76],
        [65, 69, 72],
    ].map((notes) => ({
        notes,
        positions: notes.map((_, i) => ({ x: i, y: 0, z: 0 })),
    }));
    const before = context.nodes.length;
    const times = audio.playProgression(chords);
    const oscillators = context.nodes.slice(before).filter((n) => n.kind === 'oscillator');
    chords.forEach((chord, i) =>
        chord.notes.forEach((note, j) => {
            const osc = oscillators[i * 9 + j * 3];
            assert.deepEqual(osc.starts, [5.04 + i * 1.6]);
            assert.equal(osc.frequency.value, 440 * 2 ** ((note - 69) / 12));
            assert.equal(times[i], osc.starts[0]);
        }),
    );
    audio.reset();
    oscillators.forEach((osc) => assert.equal(osc.stops.at(-1), 5.15));
    const count = context.nodes.length;
    assert.throws(
        () =>
            audio.playProgression([...chords, { notes: [128], positions: [{ x: 0, y: 0, z: 0 }] }]),
        RangeError,
    );
    assert.equal(context.nodes.length, count);
});

test('piano feedback follows scheduled fundamentals, overlap, mute and cancellation', async () => {
    const audio = new AudioManager();
    await audio.start({ atmosphere: false });
    const context = latest();
    const position = { x: 0, y: 0, z: 0 };
    audio.playProgression([{ notes: [24, 64, 100], positions: [position, position, position] }]);
    assert.deepEqual(audio.getPianoVoices(), [], 'scheduled notes must not light early');
    context.advance(0.05);
    assert.deepEqual(
        audio.getPianoVoices().map((v) => v.note),
        [24, 64, 100],
    );
    audio.playNote(64, { position });
    assert.equal(audio.getPianoVoices().filter((v) => v.note === 64).length, 2);
    audio.note('orb', 0, position);
    assert.equal(
        audio.getPianoVoices().length,
        4,
        'percussion and oscillator partials are excluded',
    );
    audio.setMuted(true);
    assert.deepEqual(audio.getPianoVoices(), []);
    audio.setMuted(false);
    assert.equal(audio.getPianoVoices().length, 4);
    context.advance(3);
    assert.deepEqual(audio.getPianoVoices(), []);
    audio.playScale([60, 62], { positions: [position, position] });
    audio.reset();
    context.advance(1);
    assert.deepEqual(audio.getPianoVoices(), [], 'stopped scheduled notes stay dark');
});
