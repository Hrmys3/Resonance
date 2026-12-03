import { PianoDisplay } from './ui/PianoDisplay';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AudioManager } from './audio/AudioManager';
import { Entity } from './entities/Entity';
import { MusicalObject } from './entities/MusicalObject';
import { getNoteName, identifyInterval } from './music/MusicTheory';
import { ParticleSystem } from './particles/ParticleSystem';
import './interval.css';

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `<header><small>RESONANCE / 空间音程</small><h1>两个音之间，有多远？</h1><p>点击晶体聆听。上下拖动右侧晶体，每格改变一个半音。</p><button id="enter">开始聆听</button><button id="replay" disabled>重听两个音</button><button id="mute" disabled>静音</button><a href="/legacy.html">原版世界</a></header><canvas aria-label="空间音程：拖动右侧晶体；方向键上下调整音高" tabindex="0"></canvas><div id="root-label" class="label">C4 · 根音</div><div id="note-label" class="label"></div><div id="interval-label" class="label relationship" role="status"></div><footer>拖动空白处旋转视角 · 滚轮缩放 · ↑ ↓ 调整右侧音高 · 空格重听<br>音程 = 两个音高之间的距离。颜色表示不同关系，不表示对错。</footer>`;
const canvas = document.querySelector('canvas')!;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#050b14');
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 100);
camera.position.set(10, 8, 18);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
const controls = new OrbitControls(camera, canvas);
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
const notes = [60, 64].map((note, index) => {
    const entity = new Entity(
        'crystal',
        index,
        new THREE.Vector3(index ? 2 : -2, 1, 0),
        0.55,
        index ? '#eac28d' : '#80c9dd',
        'crystal',
    );
    entity.group.quaternion.identity();
    const musical = new MusicalObject(entity, note, audio);
    scene.add(entity.group);
    return musical;
});
const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: '#eac28d' }),
);
scene.add(line);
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
function relationship() {
    const interval = identifyInterval(60, notes[1].note);
    intervalLabel.textContent = `${interval.shortName} · ${interval.name} · ${interval.semitones} 半音`;
    noteLabel.textContent = `${getNoteName(notes[1].note)} · 可拖动`;
    const color =
        interval.semitones === 3
            ? '#bb9cec'
            : interval.semitones === 4
              ? '#eac28d'
              : interval.semitones === 7
                ? '#8fdcd4'
                : '#9dbad4';
    line.material.color.set(color);
    notes[1].entity.material.uniforms.uColor.value.set(color);
}
function play(object: MusicalObject) {
    object.play();
    particles.burst(object.position, line.material.color, 25, 0.65);
}
function replay() {
    if (enabled) notes.forEach(play);
}
function change(note: number) {
    const next = THREE.MathUtils.clamp(Math.round(note), 60, 72);
    if (next === notes[1].note) return;
    notes[1].setNote(next);
    notes[1].entity.basePosition.y = 1 + (next - 60) * 0.45;
    notes[1].entity.group.position.copy(notes[1].entity.basePosition);
    relationship();
    replay();
}
notes[1].entity.basePosition.y = 2.8;
relationship();
const enter = document.querySelector<HTMLButtonElement>('#enter')!;
enter.onclick = async () => {
    try {
        await audio.start({ atmosphere: false });
        enabled = true;
        enter.hidden = true;
        document.querySelector<HTMLButtonElement>('#replay')!.disabled = false;
        document.querySelector<HTMLButtonElement>('#mute')!.disabled = false;
        canvas.focus();
        replay();
    } catch {
        enter.textContent = '点击重试声音';
    }
};
document.querySelector<HTMLButtonElement>('#replay')!.onclick = replay;
const mute = document.querySelector<HTMLButtonElement>('#mute')!;
mute.onclick = () => {
    audio.setMuted(!audio.muted);
    mute.textContent = audio.muted ? '开启声音' : '静音';
    mute.setAttribute('aria-pressed', String(audio.muted));
};
function pick(event: PointerEvent) {
    pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(
        notes.flatMap((note) => note.entity.meshes),
        true,
    )[0];
    return hit ? notes.find((note) => note.entity.meshes.includes(hit.object)) : undefined;
}
canvas.addEventListener('pointerdown', (event) => {
    if (!enabled || event.button !== 0) return;
    const selected = pick(event);
    if (!selected) return;
    controls.enabled = false;
    play(selected);
    if (selected === notes[1]) {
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
    canvas.style.cursor = selected ? 'pointer' : 'grab';
});
function release() {
    dragging = false;
    controls.enabled = true;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
window.addEventListener('blur', release);
canvas.addEventListener('keydown', (event) => {
    if (!enabled) return;
    if (['ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
        event.preventDefault();
        if (event.key === ' ') replay();
        else change(notes[1].note + (event.key === 'ArrowUp' ? 1 : -1));
    }
});
function label(id: string, position: THREE.Vector3) {
    const projected = position.clone().project(camera);
    const element = document.querySelector<HTMLElement>(id)!;
    element.style.left = `${((projected.x + 1) * innerWidth) / 2}px`;
    element.style.top = `${((1 - projected.y) * innerHeight) / 2}px`;
}
let previous = performance.now();
let time = 0;
function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    time += dt;
    controls.update();
    notes.forEach((note) => note.update(dt, time, camera));
    relationship();
    const positions = line.geometry.attributes.position as THREE.BufferAttribute;
    const a = notes[0].position;
    const b = notes[1].position;
    positions.setXYZ(0, a.x, a.y, a.z);
    positions.setXYZ(1, b.x, b.y, b.z);
    positions.needsUpdate = true;
    line.geometry.computeBoundingSphere();
    label('#root-label', a.clone().add(new THREE.Vector3(0, 0.9, 0)));
    label('#note-label', b.clone().add(new THREE.Vector3(0, 0.9, 0)));
    label(
        '#interval-label',
        a
            .clone()
            .lerp(b, 0.5)
            .add(new THREE.Vector3(0, -0.7, 0)),
    );
    audio.updateListener(camera);
    particles.update(dt);
    renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});
