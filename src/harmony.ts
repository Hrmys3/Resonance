import { PianoDisplay } from './ui/PianoDisplay';
import { Traveler, type Playable } from './player/Traveler';
import { WorldDialogue } from './ui/WorldDialogue';
import { ChapterUI, type Chapter } from './ui/ChapterUI';
import { RenderQuality } from './core/RenderQuality';
import { CreationWorld } from './creation/CreationWorld';
import { PlanetFormation } from './world/PlanetFormation';
import { ChordRegion } from './world/ChordRegion';
import { ScaleRegion } from './world/ScaleRegion';
import { WorldGrowthSystem, WorldGrowthStage } from './systems/WorldGrowthSystem';
import { GrowingRegion } from './world/GrowingRegion';
import { ChallengeSystem } from './challenges/ChallengeSystem';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AudioManager } from './audio/AudioManager';
import { Entity } from './entities/Entity';
import { MusicalObject } from './entities/MusicalObject';
import { getNoteName, identifyInterval } from './music/MusicTheory';
import { ParticleSystem } from './particles/ParticleSystem';
import './interval.css';
import { LearningSystem, type LearningEvent } from './learning/LearningSystem';
import { HarmonyBuilder } from './harmony/HarmonyBuilder';

const sliceMode =
    document.body.dataset.experience === 'full' || location.pathname.endsWith('/experience.html');
const challengeMode = location.pathname.endsWith('/challenge.html');
let challenge = challengeMode ? new ChallengeSystem('interval') : undefined;
let selectedIndex = 1;
const learningMode = sliceMode || location.pathname.endsWith('/learn.html');
let storage: Storage | undefined;
try {
    storage = localStorage;
} catch {}
const learning = learningMode ? new LearningSystem(storage) : undefined;
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `<header><small>RESONANCE / 三和弦结构</small><h1>移动一个音，改变整个和弦。</h1><p>点击晶体聆听。拖动中央三音 E4 ↔ Eb4，比较两种和声色彩。</p><button id="enter">开始聆听</button><button id="replay" disabled>重听和弦</button><button id="mute" disabled>静音</button><a href="/interval.html">空间音程</a><button id="reset" disabled>重置 C Major</button></header><canvas aria-label="三和弦结构：拖动中央晶体；方向键上下调整音高" tabindex="0"></canvas><div id="root-label" class="label">C4 · 根音</div><div id="fifth-label" class="label">G4 · 五音</div><div id="edge-0" class="label"></div><div id="edge-1" class="label"></div><div id="edge-2" class="label"></div><div id="note-label" class="label"></div><div id="interval-label" class="label relationship" role="status"></div><footer>拖动空白处旋转视角 · 滚轮缩放 · ↑ ↓ 调整三音音高 · 空格触发头顶晶体<br>根音 + 三音 + 五音 = 三和弦。大、小三和弦具有不同结构与听觉色彩。</footer>`;
if (learning) {
    document.querySelector('small')!.textContent = 'RESONANCE / 探索与学习';
    document.querySelector('#replay')!.textContent = '重听结构';
    document.querySelector('#reset')!.textContent = '重置学习';
    document
        .querySelector('header')!
        .insertAdjacentHTML('beforeend', '<button id="continue" hidden>连接第三个音</button>');
    document.querySelector('h1')!.setAttribute('aria-live', 'polite');
}
if (challenge || sliceMode) {
    document.querySelector('small')!.textContent = 'RESONANCE / 构建音乐关系';
    document.querySelector('#reset')!.textContent = '重新挑战';
    document
        .querySelector('header')!
        .insertAdjacentHTML(
            'beforeend',
            '<button id="submit" disabled>验证结构</button><button id="target" disabled>听目标</button><button id="next-challenge" hidden>构建 C Major</button><p id="feedback" role="status"></p>',
        );
}
if (sliceMode) {
    document.querySelector('small')!.textContent = 'RESONANCE / 共鸣';
    document.querySelector('#reset')!.textContent = '重新开始';
    for (const id of ['submit', 'target'])
        document.querySelector<HTMLButtonElement>(`#${id}`)!.hidden = true;
    document.querySelector('header a')?.remove();
}
const canvas = document.querySelector('canvas')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#050b14');
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 10, 18);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
const quality = new RenderQuality();
try {
    quality.setAutomatic(localStorage.getItem('resonance-render-quality') !== 'native');
} catch {}
const qualityButton = document.createElement('button');
qualityButton.id = 'render-quality';
qualityButton.style.cssText = 'position:absolute;left:24px;bottom:112px;z-index:5;font-size:11px';
function applyQuality() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * quality.scale);
    qualityButton.textContent = quality.automatic ? '画质：自动' : '画质：清晰';
    qualityButton.setAttribute('aria-pressed', String(quality.automatic));
}
qualityButton.onclick = () => {
    quality.setAutomatic(!quality.automatic);
    try {
        localStorage.setItem('resonance-render-quality', quality.automatic ? 'auto' : 'native');
    } catch {}
    applyQuality();
};
document.body.append(qualityButton);
applyQuality();
document.addEventListener('visibilitychange', () => quality.clearSamples());

const controls = new OrbitControls(camera, canvas);
const traveler = sliceMode ? new Traveler(scene, canvas, camera, () => dragging) : undefined;
controls.target.set(0, 3, 0);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 12;
controls.maxDistance = 30;
controls.maxPolarAngle = Math.PI * 0.48;
scene.add(new THREE.HemisphereLight('#b9dfff', '#122135', 2));
const land = new THREE.Mesh(
    new THREE.CylinderGeometry(5, 2.8, 1.4, 7),
    new THREE.MeshStandardMaterial({ color: '#183541', flatShading: true }),
);
land.position.y = -0.8;
scene.add(land);
const audio = new AudioManager();
new PianoDisplay(audio);
const particles = new ParticleSystem(scene);
const growth = new WorldGrowthSystem();
const growingRegion =
    challengeMode || sliceMode ? new GrowingRegion(scene, growth, audio) : undefined;
const scaleRegion = sliceMode ? new ScaleRegion(scene, audio, particles) : undefined;
const chordRegion = sliceMode
    ? new ChordRegion(scene, audio, particles, () => {
          scaleRegion?.open();
          document.querySelector('h1')!.textContent = '一组音，成为一个区域。';
          document.querySelector('header p')!.textContent =
              '探索新岛的音阶晶体，听见它们如何向上、向下连接。';
      })
    : undefined;
const formation = chordRegion
    ? new PlanetFormation(scene, audio, chordRegion.notes, particles, growth)
    : undefined;
const creation = formation
    ? new CreationWorld(scene, formation, audio, particles, () => {
          chordRegion?.showOverview();
          scaleRegion?.close();
          growth.unlockStage(WorldGrowthStage.CREATION);
      })
    : undefined;
const chapterUI = sliceMode ? new ChapterUI() : undefined;
function chapter(): Chapter {
    if (creation?.active) return 'creation';
    if (formation?.state.started && !formation.state.completed) return 'forming';
    if (chordRegion?.path.active) return 'path';
    if (scaleRegion?.active) return 'scale';
    if (chordRegion?.inspecting) return 'chords';
    if (formation?.state.completed) return 'planet';
    return challenge ? 'challenge' : 'lesson';
}
function earlyChapter() {
    return !sliceMode || ['lesson', 'challenge'].includes(chapter());
}
let creationPointer: { x: number; y: number } | undefined;
if (chordRegion && formation)
    chordRegion.path.onComplete = () => {
        chordRegion.showOverview();
        formation.start(camera, controls.target);
    };
if (scaleRegion)
    scaleRegion.onChords = () => {
        scaleRegion.close();
        chordRegion?.open();
        document.querySelector('h1')!.textContent = '音符连接，形成和弦。';
        document.querySelector('header p')!.textContent =
            '探索四个三角结构，比较它们的组成音与整体声音。';
    };
if (sliceMode) {
    const hint = document.createElement('div');
    hint.id = 'scale-entry';
    hint.className = 'label';
    hint.hidden = true;
    document.body.append(hint);
}
if (growingRegion) {
    try {
        const stage = Number(storage?.getItem('resonance-growth-v2'));
        if (stage === WorldGrowthStage.INTERVALS || stage === WorldGrowthStage.TRIADS) {
            growth.unlockStage(stage);
            growth.revealRegion('resonant-island');
            growth.createConnection('seed', 'resonant-island');
            growth.growTerrain(stage === WorldGrowthStage.TRIADS ? 1 : 0.55);
        }
    } catch {}
}

const notes = [60, 64, 67].map((note, index) => {
    const entity = new Entity(
        'crystal',
        index,
        new THREE.Vector3([-3, 0, 3][index], 1 + (note - 60) * 0.45, index === 1 ? -4 : 1),
        0.55,
        index ? '#eac28d' : '#80c9dd',
        'crystal',
    );
    entity.group.quaternion.identity();
    const musical = new MusicalObject(entity, note, audio);
    scene.add(entity.group);
    return musical;
});
const builder = new HarmonyBuilder(notes, audio);
scene.add(builder.group);
const light = new THREE.PointLight('#eac28d', 12, 15);
light.position.set(0, 5, 1);
scene.add(light);
const grid = new THREE.GridHelper(8, 8, '#34535c', '#20323c');
scene.add(grid);
let enabled = false;
let dragging = false;
let dragStart = 0;
let startNote = 64;
let hover: MusicalObject | undefined;
const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const projectedUp = new THREE.Vector3();
const projectedBase = new THREE.Vector3();
let pixelsPerSemitone = 30;
const noteLabel = document.querySelector<HTMLElement>('#note-label')!;
const intervalLabel = document.querySelector<HTMLElement>('#interval-label')!;
function updateLesson() {
    if (!learning) return;
    let link = document.querySelector<HTMLAnchorElement>('#challenge-link');
    if (!link) {
        document
            .querySelector('header')!
            .insertAdjacentHTML(
                'beforeend',
                '<a id="challenge-link" href="/challenge.html">试试构建挑战</a>',
            );
        link = document.querySelector<HTMLAnchorElement>('#challenge-link')!;
    }
    link.hidden = !learning.complete;
    if (sliceMode) {
        link.href = '#build';
        link.onclick = (event) => {
            event.preventDefault();
            if (!enabled) return;
            challenge = new ChallengeSystem('interval');
            setupChallenge();
            link.hidden = true;
            for (const id of ['submit', 'target']) {
                const button = document.querySelector<HTMLButtonElement>(`#${id}`)!;
                button.hidden = false;
                button.disabled = false;
            }
            canvas.focus();
        };
    }
    document.querySelector('h1')!.textContent = learning.step?.title ?? '从距离，到和声结构。';
    document.querySelector('header p')!.textContent =
        learning.step?.text ??
        '你已探索两门课程。继续移动三音、旋转观察，并比较 C Major 与 C Minor。';
    document.querySelector<HTMLButtonElement>('#continue')!.hidden =
        learning.step?.id !== 'intervals-complete';
    document.querySelector('footer')!.textContent =
        '点击晶体发现声音 · 拖动中央晶体改变高度 · ↑ ↓ 调整 · 空格触发头顶晶体 · 空白处拖动旋转';
}
function lessonEvent(event: LearningEvent) {
    if (!challenge && learning?.dispatch(event)) updateLesson();
}

if (learning) {
    if (!learning.triads) {
        notes[1].setNote(62);
        notes[1].entity.basePosition.y = 1.9;
        notes[2].object3D.scale.setScalar(0.001);
    }
    updateLesson();
    document.querySelector<HTMLButtonElement>('#continue')!.onclick = () => {
        if (!enabled) return;
        lessonEvent({ kind: 'continue' });
        notes[1].setNote(64);
        notes[1].entity.basePosition.y = 2.8;
        canvas.focus();
    };
}
function setupChallenge() {
    if (!challenge) return;
    challenge.start();
    document.querySelector<HTMLButtonElement>('#submit')!.disabled = !enabled;
    selectedIndex = 1;
    const initial = challenge.id === 'interval' ? [60, 62, 67] : [60, 62, 65];
    notes.forEach((node, i) => {
        node.setNote(initial[i]);
        node.entity.basePosition.y = 1 + (initial[i] - 60) * 0.45;
        node.entity.group.position.copy(node.entity.basePosition);
    });
    document.querySelector('h1')!.textContent =
        challenge.id === 'interval' ? '在 C4 上构建纯五度。' : '构建 C Major。';
    document.querySelector('header p')!.textContent =
        challenge.id === 'interval'
            ? '沿箭头拖动中央晶体，构建纯五度。相距 7 个半音时，连接会自动稳定。'
            : '点击选择晶体，再上下拖动或用 ↑ ↓ 调音。候选音：C、D、Eb、E、F、G、A。提示：根音 + 大三度 + 纯五度。';
    document.querySelector('#feedback')!.textContent = '';
    document.querySelector<HTMLButtonElement>('#next-challenge')!.hidden = true;
}
if (challenge || sliceMode) {
    if (challenge) setupChallenge();
    document.querySelector<HTMLButtonElement>('#submit')!.onclick = () => {
        if (!enabled || !challenge) return;
        const firstSuccess = !challenge.completed;
        const result = challenge.submit(
            notes.slice(0, challenge.id === 'interval' ? 2 : 3).map((n) => n.note),
        );
        document.querySelector('#feedback')!.textContent = result
            ? '结构已形成。听听它们一起共鸣。'
            : '再听听、试试看。你可以继续移动晶体，保留现在的尝试。';
        replay();
        if (result) {
            document.querySelector<HTMLButtonElement>('#submit')!.disabled = true;
            if (firstSuccess) {
                growth.unlockStage(
                    challenge.id === 'interval'
                        ? WorldGrowthStage.INTERVALS
                        : WorldGrowthStage.TRIADS,
                );
                if (challenge.id === 'interval') {
                    growth.revealRegion('resonant-island');
                    growth.createConnection('seed', 'resonant-island');
                    growth.growTerrain(Math.max(0, 0.55 - growth.target));
                } else growth.growTerrain(1 - growth.target);
                try {
                    storage?.setItem('resonance-growth-v2', String(growth.stage));
                } catch {}
                document.querySelector('#feedback')!.textContent =
                    '结构已形成。光正在连接新的土地，试着触碰那里的晶体。';
            }
            try {
                const raw = JSON.parse(storage?.getItem('resonance-challenges-v2') ?? '[]');
                const completed = Array.isArray(raw)
                    ? raw.filter((id) => id === 'interval' || id === 'chord')
                    : [];
                storage?.setItem(
                    'resonance-challenges-v2',
                    JSON.stringify([...new Set([...completed, challenge.id])]),
                );
            } catch {}
            if (sliceMode && challenge.id === 'chord') {
                document.querySelector('h1')!.textContent = '你构建的和声，成为新的土地。';
                document.querySelector('header p')!.textContent =
                    '沿光桥看向新岛，触碰新生的晶体。你仍然可以演奏、调整和比较这个世界。';
            }
            document.querySelector<HTMLButtonElement>('#next-challenge')!.hidden =
                challenge.id !== 'interval';
        }
    };
    document.querySelector<HTMLButtonElement>('#target')!.onclick = () => {
        const target = challenge?.id === 'interval' ? [60, 67] : [60, 64, 67];
        audio.playChord(target, {
            positions: notes.slice(0, target.length).map((n) => n.position),
        });
        notes.slice(0, target.length).forEach((n) => n.entity.onClick(0.5));
    };
    document.querySelector<HTMLButtonElement>('#next-challenge')!.onclick = () => {
        challenge = new ChallengeSystem('chord');
        setupChallenge();
        canvas.focus();
    };
}
function relationship() {
    if (challenge) {
        document.querySelector('#root-label')!.textContent =
            `${getNoteName(notes[0].note)} · ${selectedIndex === 0 ? '已选中' : '节点'}`;
        document.querySelector('#fifth-label')!.textContent =
            `${getNoteName(notes[2].note)} · ${selectedIndex === 2 ? '已选中' : '节点'}`;
    }
    if (!challenge) {
        document.querySelector('#root-label')!.textContent = `${getNoteName(notes[0].note)} · 根音`;
        document.querySelector('#fifth-label')!.textContent =
            `${getNoteName(notes[2].note)} · 五音`;
    }
    if ((learning && !learning.triads) || challenge?.id === 'interval') {
        const interval = identifyInterval(60, notes[1].note);
        intervalLabel.textContent = `${interval.name} · ${interval.shortName} · ${interval.semitones} 半音`;
        noteLabel.textContent = `${getNoteName(notes[1].note)} · 可拖动`;
        return;
    }
    intervalLabel.textContent = `${builder.chord?.name ?? 'Unknown chord'} · ${notes.map((node) => getNoteName(node.note)).join(' · ')}`;
    noteLabel.textContent = `${getNoteName(notes[1].note)} · 三音 / 可拖动`;
    builder.intervals.forEach((interval, i) => {
        document.querySelector<HTMLElement>(`#edge-${i}`)!.textContent =
            `${interval.shortName} · ${interval.semitones} 半音`;
    });
}
function play(object: MusicalObject) {
    if (learning?.triads && !challenge && learning.step?.id !== 'discover-fifth') {
        replay();
        lessonEvent({ kind: 'play', third: notes[1].note });
        return;
    }
    object.play();
    lessonEvent({ kind: 'touch', note: object.note });
    particles.burst(object.position, builder.color, 25, 0.65);
}
function replay() {
    if (!enabled) return;
    if ((learning && !learning.triads) || challenge?.id === 'interval') {
        audio.playChord(
            notes.slice(0, 2).map((n) => n.note),
            { positions: notes.slice(0, 2).map((n) => n.position) },
        );
        notes.slice(0, 2).forEach((n) => {
            n.entity.onClick(0.65);
            particles.burst(n.position, builder.color, 25, 0.65);
        });
        return;
    }
    builder.play();
    notes.forEach((node) => particles.burst(node.position, builder.color, 25, 0.65));
}
function change(note: number) {
    const index = challenge ? selectedIndex : 1;
    let next = THREE.MathUtils.clamp(
        Math.round(note),
        challenge ? 60 : learning && !learning.triads ? 60 : 63,
        challenge
            ? challenge.id === 'interval'
                ? 72
                : 69
            : learning && !learning.triads
              ? 72
              : 64,
    );
    if (challenge?.id === 'chord')
        next = [60, 62, 63, 64, 65, 67, 69].reduce(
            (best, value) => (Math.abs(value - next) < Math.abs(best - next) ? value : best),
            60,
        );
    if (next === notes[index].note) return;
    notes[index].setNote(next);
    notes[index].entity.basePosition.y = 1 + (next - 60) * 0.45;
    notes[index].entity.group.position.copy(notes[index].entity.basePosition);
    relationship();
    if (
        challenge &&
        !challenge.completed &&
        challenge.validate(notes.slice(0, challenge.id === 'interval' ? 2 : 3).map((n) => n.note))
    ) {
        activate('submit');
    } else {
        replay();
    }
    lessonEvent({ kind: 'move', note: next });
}
relationship();
const enter = document.querySelector<HTMLButtonElement>('#enter')!;
enter.onclick = async () => {
    try {
        await audio.start({ atmosphere: false });
        enabled = true;
        enter.hidden = true;
        document.querySelector<HTMLButtonElement>('#replay')!.disabled = false;
        document.querySelector<HTMLButtonElement>('#mute')!.disabled = false;
        document.querySelector<HTMLButtonElement>('#reset')!.disabled = false;
        if (challenge) {
            document.querySelector<HTMLButtonElement>('#submit')!.disabled = false;
            document.querySelector<HTMLButtonElement>('#target')!.disabled = false;
        }
        canvas.focus();
        if (!learning) replay();
        if (formation && chordRegion) {
            try {
                const saved = localStorage.getItem('resonance-planet-v2');
                if (localStorage.getItem('resonance-progression-v2') === 'complete') {
                    chordRegion.open();
                    chordRegion.showOverview();
                    if (saved === 'complete') formation.restore(camera, controls.target);
                    else formation.start(camera, controls.target);
                }
            } catch {}
        }
    } catch {
        enter.textContent = '点击重试声音';
    }
};
document.querySelector<HTMLButtonElement>('#replay')!.onclick = () => {
    if (!earlyChapter()) return;
    replay();
    if (enabled) lessonEvent({ kind: 'play', third: notes[1].note });
};
document.querySelector<HTMLButtonElement>('#reset')!.onclick = () => {
    if (sliceMode) {
        challenge = undefined;
        learning!.reset();
        scaleRegion?.reset();
        chordRegion?.reset();
        creation?.reset();
        traveler?.reset();
        formation?.reset();
        controls.enabled = true;
        land.scale.y = 1;
        grid.visible = true;
        controls.maxDistance = 30;
        controls.minDistance = 12;
        controls.maxPolarAngle = Math.PI * 0.48;
        growth.reset();
        audio.reset();
        controls.target.set(0, 3, 0);
        camera.position.set(0, 10, 18);
        notes.forEach((node, i) => {
            node.setNote([60, 62, 67][i]);
            node.entity.basePosition.y = 1 + (node.note - 60) * 0.45;
            node.entity.group.position.copy(node.entity.basePosition);
        });
        notes[2].object3D.scale.setScalar(0.001);
        try {
            storage?.removeItem('resonance-challenges-v2');
            storage?.removeItem('resonance-growth-v2');
        } catch {}
        for (const id of ['submit', 'target', 'next-challenge'])
            document.querySelector<HTMLButtonElement>(`#${id}`)!.hidden = true;
        document.querySelector('#feedback')!.textContent = '';
        updateLesson();
        relationship();
        canvas.focus();
        return;
    }
    if (challenge) {
        challenge.reset();
        growth.reset();
        controls.target.set(0, 3, 0);
        camera.position.set(0, 10, 18);
        audio.reset();
        try {
            storage?.removeItem('resonance-challenges-v2');
            storage?.removeItem('resonance-growth-v2');
        } catch {}
        challenge = new ChallengeSystem('interval');
        setupChallenge();
        return;
    }
    if (learning) {
        learning.reset();
        audio.reset();
        notes[1].setNote(62);
        notes[1].entity.basePosition.y = 1.9;
        notes[2].object3D.scale.setScalar(0.001);
        updateLesson();
        relationship();
        canvas.focus();
        return;
    }
    if (notes[1].note === 64) replay();
    else change(64);
};
const mute = document.querySelector<HTMLButtonElement>('#mute')!;
mute.onclick = () => {
    audio.setMuted(!audio.muted);
    mute.textContent = audio.muted ? '开启声音' : '静音';
    mute.setAttribute('aria-pressed', String(audio.muted));
};
function rayFrom(event: PointerEvent) {
    pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    return ray;
}
function pick(event: PointerEvent) {
    pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(
        notes
            .filter(
                (_, i) =>
                    i !== 2 ||
                    (challenge ? challenge.id === 'chord' : !learning || learning.triads),
            )
            .flatMap((note) => note.entity.meshes)
            .concat(growingRegion?.interactive ? growingRegion.musical.entity.meshes : [])
            .concat(scaleRegion?.active ? scaleRegion.notes.flatMap((n) => n.entity.meshes) : [])
            .concat(chordRegion?.active ? chordRegion.notes.flatMap((n) => n.entity.meshes) : []),
        true,
    )[0];
    return hit
        ? [
              ...notes,
              ...(growingRegion?.interactive ? [growingRegion.musical] : []),
              ...(scaleRegion?.active ? scaleRegion.notes : []),
              ...(chordRegion?.active ? chordRegion.notes : []),
          ].find((note) => note.entity.meshes.includes(hit.object))
        : undefined;
}
canvas.addEventListener('pointerdown', (event) => {
    if (!enabled || event.button !== 0 || (formation?.state.started && !formation.state.completed))
        return;
    if (creation?.active) {
        creationPointer = { x: event.clientX, y: event.clientY };
        return;
    }
    if (formation?.state.completed && creation?.remotePlay(rayFrom(event))) return;
    const selected = pick(event);
    if (!selected) {
        formation?.touch(ray);
        return;
    }
    if (chordRegion?.active && chordRegion.notes.includes(selected)) {
        chordRegion.touch(selected);
        return;
    }
    if (scaleRegion?.active && scaleRegion.notes.includes(selected)) {
        scaleRegion.touch(selected);
        return;
    }
    if (
        scaleRegion &&
        !chordRegion?.active &&
        selected === growingRegion?.musical &&
        growth.progress >= 0.99
    ) {
        scaleRegion.open();
        document.querySelector('h1')!.textContent = '一组音，成为一个区域。';
        document.querySelector('header p')!.textContent =
            '探索新岛的音阶晶体，听见它们如何向上、向下连接。';
        return;
    }
    if (!notes.includes(selected)) {
        play(selected);
        return;
    }
    if (!earlyChapter()) {
        selected.play();
        particles.burst(selected.position, selected.entity.color, 25, 0.65);
        return;
    }
    controls.enabled = false;
    play(selected);
    if (challenge) selectedIndex = challenge.id === 'interval' ? 1 : notes.indexOf(selected);
    if (selected === notes[1] || challenge?.id === 'chord') {
        dragging = true;
        dragStart = event.clientY;
        startNote = selected.note;
        projectedBase.copy(selected.position).project(camera);
        projectedUp
            .copy(selected.position)
            .add(new THREE.Vector3(0, 0.45, 0))
            .project(camera);
        pixelsPerSemitone = Math.max(
            8,
            (Math.abs(projectedUp.y - projectedBase.y) * innerHeight) / 2,
        );
        canvas.setPointerCapture(event.pointerId);
    }
});
canvas.addEventListener('pointermove', (event) => {
    if (creation?.active) {
        pick(event);
        canvas.style.cursor = creation.pointer(ray) ? 'pointer' : 'grab';
        return;
    }
    if (dragging) {
        change(startNote + (dragStart - event.clientY) / pixelsPerSemitone);
        return;
    }
    const selected = pick(event);
    if (selected !== hover) {
        hover?.onHoverEnd();
        selected?.onHover();
        hover = selected;
    }
    canvas.style.cursor =
        selected || formation?.hit(ray) || (formation?.state.completed && creation?.canPlay(ray))
            ? 'pointer'
            : 'grab';
});
function release() {
    creationPointer = undefined;
    dragging = false;
    controls.enabled = true;
}
canvas.addEventListener('pointerup', (event) => {
    if (
        creation?.active &&
        creationPointer &&
        Math.hypot(event.clientX - creationPointer.x, event.clientY - creationPointer.y) < 5
    ) {
        pick(event);
        creation.click(ray);
    }
    release();
});
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
window.addEventListener('blur', release);
canvas.addEventListener('keydown', (event) => {
    if (!earlyChapter()) return;
    if (
        !enabled ||
        chordRegion?.path.active ||
        creation?.active ||
        (formation?.state.started && !formation.state.completed)
    )
        return;
    if (['ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
        event.preventDefault();
        if (event.key === ' ') {
            replay();
            lessonEvent({ kind: 'play', third: notes[1].note });
        } else {
            const current = notes[challenge ? selectedIndex : 1].note;
            const direction = event.key === 'ArrowUp' ? 1 : -1;
            const candidates = [60, 62, 63, 64, 65, 67, 69];
            change(
                challenge?.id === 'chord'
                    ? candidates[
                          THREE.MathUtils.clamp(candidates.indexOf(current) + direction, 0, 6)
                      ]
                    : current + direction,
            );
        }
    }
});
function label(id: string, position: THREE.Vector3) {
    const projected = position.clone().project(camera);
    const element = document.querySelector<HTMLElement>(id)!;
    element.style.left = `${((projected.x + 1) * innerWidth) / 2}px`;
    element.style.top = `${((1 - projected.y) * innerHeight) / 2}px`;
}
function activate(id: string) {
    const element = document.getElementById(id) as HTMLButtonElement | null;
    if (!element || element.closest('[hidden]') || element.disabled) return false;
    element.click();
    return true;
}
const dialogue =
    learningMode || challengeMode
        ? new WorldDialogue(scene, (key) => {
              if (key === 'e' || key === 'enter') {
                  if (!enabled) {
                      activate('enter');
                      return;
                  }
                  if (chapter() === 'scale') {
                      activate('scale-chords');
                      return;
                  }
                  if (chapter() === 'chords') {
                      activate('chord-path');
                      return;
                  }
                  activate('continue');
              } else if (key === ' ') {
                  if (!enabled) return;
                  if (chapter() === 'scale') activate('scale-up');
                  else if (chapter() === 'chords') activate('chord-play');
                  else if (chapter() === 'path') activate('path-replay');
                  else activate(challenge && !challenge.completed ? 'target' : 'replay');
              } else if (key === 'f' && chapter() === 'chords') activate('chord-toggle');
              else if (key === 'c' && enabled) {
                  if (chapter() === 'path') activate('path-challenge');
                  else if (earlyChapter()) {
                      if (activate('next-challenge') || activate('challenge-link')) return;
                      if (challenge && !challenge.completed) setupChallenge();
                  }
              }
          })
        : undefined;
let previous = performance.now();
let time = 0;
function frame(now: number) {
    requestAnimationFrame(frame);
    const elapsed = (now - previous) / 1000;
    if (!document.hidden && quality.sample(elapsed)) applyQuality();
    const dt = Math.min(elapsed, 0.05);
    previous = now;
    time += dt;
    growth.update(dt);
    growingRegion?.update(dt, time, camera);
    scaleRegion?.update(dt, time, camera);
    chordRegion?.update(dt, time, camera);
    creation?.update(dt, time, camera);
    if (sliceMode && growingRegion) {
        const hint = document.querySelector<HTMLElement>('#scale-entry')!;
        hint.hidden = growth.progress < 0.99 || !!scaleRegion?.active || !!chordRegion?.active;
        hint.textContent = 'C5 · 探索音阶';
        label(
            '#scale-entry',
            growingRegion.musical.position.clone().add(new THREE.Vector3(0, 1, 0)),
        );
    }
    if (formation?.state.started && (!formation.state.completed || !chordRegion?.path.active)) {
        controls.maxDistance = 48;
        controls.minDistance = 18;
        controls.maxPolarAngle = Math.PI * 0.9;
        controls.enabled = formation.state.completed;
        formation.update(dt, camera, controls.target);
        land.scale.y = Math.max(0.001, 1 - formation.state.progress);
        grid.visible = !formation.state.completed;
    }
    if (import.meta.env.DEV && growingRegion) {
        canvas.dataset.growth = growth.progress.toFixed(4);
        canvas.dataset.stage = WorldGrowthStage[growth.stage];
    }
    if (!traveler || !enabled || (formation?.state.started && !formation.state.completed))
        controls.update();
    else controls.enabled = false;
    notes.forEach((note) => note.update(dt, time, camera));
    relationship();
    builder.update(dt);
    if (learning || challenge) {
        const thirdVisible = challenge ? challenge.id === 'chord' : learning!.triads;
        const growth = THREE.MathUtils.damp(
            notes[2].object3D.scale.x,
            thirdVisible ? 0.55 : 0.001,
            2,
            dt,
        );
        notes[2].object3D.scale.setScalar(growth);
        builder.lines[1].visible = thirdVisible;
        builder.lines[2].visible = thirdVisible;
        builder.surface.visible = thirdVisible;
        if (!chapterUI) {
            document.querySelector<HTMLElement>('#fifth-label')!.hidden = !thirdVisible;
            for (let i = 0; i < 3; i++)
                document.querySelector<HTMLElement>(`#edge-${i}`)!.hidden = !thirdVisible;
        }
    }
    light.color.copy(builder.color);
    notes.forEach((note, i) =>
        label(
            ['#root-label', '#note-label', '#fifth-label'][i],
            note.position.clone().add(new THREE.Vector3(0, 0.9, 0)),
        ),
    );
    builder.connections.forEach(([a, b], i) =>
        label(`#edge-${i}`, notes[a].position.clone().lerp(notes[b].position, 0.5)),
    );
    label('#interval-label', new THREE.Vector3(0, -0.7, 1));
    chapterUI?.update(chapter(), {
        third: challenge ? challenge.id === 'chord' : !!learning?.triads,
        nextChallenge: challenge?.id === 'interval' && challenge.completed,
        continueLesson: !challenge && learning?.step?.id === 'intervals-complete',
        challengeLink: !challenge && !!learning?.complete,
    });
    if (dialogue) {
        const current = chapter();
        const teaching = ['lesson', 'challenge', 'scale', 'chords', 'path'].includes(current);
        let anchor = notes[1].position.clone();
        let destination: THREE.Vector3 | undefined;
        if (current === 'scale') anchor.copy(scaleRegion!.teachingTarget);
        else if (current === 'chords') anchor.copy(chordRegion!.teachingTarget);
        else if (current === 'path') anchor.copy(chordRegion!.path.target);
        else {
            const step = learning?.step?.id;
            const targets: Record<string, number> = {
                'major-third': 64,
                fifth: 67,
                'minor-third': 63,
                'minor-triad': 63,
                compare: 64,
            };
            let index = step === 'root' ? 0 : step === 'discover-fifth' ? 2 : 1;
            let target = targets[step ?? ''];
            if (challenge && !challenge.completed) {
                const expected = challenge.id === 'interval' ? [60, 67] : [60, 64, 67];
                index = expected.findIndex((pitch, i) => notes[i].note !== pitch);
                if (index < 0) index = 1;
                target = expected[index];
            }
            anchor.copy(notes[index].position);
            if (target !== undefined && target !== notes[index].note)
                destination = anchor
                    .clone()
                    .add(new THREE.Vector3(0, (target - notes[index].note) * 0.45, 0));
        }
        if (current === 'challenge' && challenge?.completed && challenge.id === 'chord') {
            anchor.copy(growingRegion!.musical.position);
            destination = undefined;
        }
        const objects =
            current === 'scale'
                ? scaleRegion!.notes
                : current === 'chords' || current === 'path'
                  ? chordRegion!.notes
                  : [...notes, ...(growingRegion?.interactive ? [growingRegion.musical] : [])];
        dialogue.update(
            dt,
            time,
            camera,
            controls,
            teaching,
            anchor,
            destination,
            objects.map((object) => object.position),
        );
    }
    if (traveler) {
        const spherical = !!formation?.state.completed;
        const playable: Playable[] = spherical ? creation!.playableObjects : [];
        if (!spherical) {
            const candidates = scaleRegion?.active
                ? scaleRegion.notes
                : chordRegion?.active
                  ? chordRegion.notes
                  : notes.filter(
                        (_, i) =>
                            i !== 2 || (challenge ? challenge.id === 'chord' : !!learning?.triads),
                    );
            candidates.forEach((node) =>
                playable.push({
                    position: node.position,
                    note: node.note,
                    play: () => {
                        if (scaleRegion?.active) scaleRegion.touch(node);
                        else if (chordRegion?.active) chordRegion.touch(node);
                        else {
                            play(node);
                            if (challenge)
                                selectedIndex =
                                    challenge.id === 'interval' ? 1 : notes.indexOf(node);
                        }
                    },
                }),
            );
            if (growth.progress >= 0.99 && !scaleRegion?.active && !chordRegion?.active)
                playable.push({
                    position: growingRegion!.musical.position,
                    note: 72,
                    play: () => scaleRegion!.open(),
                });
        }
        const active = enabled && !(formation?.state.started && !formation.state.completed);
        if (spherical) creation!.followPlayer(traveler.position);
        traveler.update(
            dt,
            active,
            spherical,
            formation?.center ?? new THREE.Vector3(5, -8, 0),
            growth.progress,
            playable,
            (object) =>
                spherical
                    ? creation!.degree(object.note)
                    : [0, 2, 4, 5, 7, 9, 11].indexOf(object.note % 12) + 1,
        );
        if (active) controls.target.copy(traveler.position);
        if (!spherical && active) chordRegion?.path.visit(traveler.position);
    }
    audio.updateListener(camera);
    particles.update(dt);
    renderer.render(scene, camera);
    if (import.meta.env.DEV) {
        canvas.dataset.drawCalls = String(renderer.info.render.calls);
        canvas.dataset.triangles = String(renderer.info.render.triangles);
        canvas.dataset.bufferSize = `${canvas.width}x${canvas.height}`;
    }
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    quality.clearSamples();
    applyQuality();
});
