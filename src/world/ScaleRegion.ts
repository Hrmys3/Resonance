import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { Entity } from '../entities/Entity';
import { MusicalObject } from '../entities/MusicalObject';
import { majorScale, getNoteName } from '../music/MusicTheory';
import { ParticleSystem } from '../particles/ParticleSystem';

export class ScaleRegion {
    active = false;
    onChords?: () => void;
    readonly notes: MusicalObject[];
    private labels: HTMLElement[] = [];
    private touched = new Set<number>();
    private scheduled: { time: number; node: MusicalObject }[] = [];
    private elapsed = 0;
    private panel: HTMLElement;
    private line: THREE.Line;
    constructor(
        private scene: THREE.Scene,
        private audio: AudioManager,
        private particles: ParticleSystem,
    ) {
        this.notes = majorScale(60, true).map((pitch, i) => {
            const angle = Math.PI * (0.15 + (i / 7) * 0.7);
            const entity = new Entity(
                'crystal',
                20 + i,
                new THREE.Vector3(
                    8 + (i - 3.5) * 0.85,
                    0.4 + (pitch - 60) * 0.3,
                    -1.5 - Math.sin(angle) * 2,
                ),
                0.35,
                '#87d8bf',
                'forest',
            );
            entity.group.quaternion.identity();
            entity.group.scale.setScalar(0.001);
            scene.add(entity.group);
            const label = document.createElement('div');
            label.className = 'label';
            label.dataset.scaleNote = String(pitch);
            label.hidden = true;
            document.body.append(label);
            this.labels.push(label);
            return new MusicalObject(entity, pitch, audio);
        });
        this.line = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(this.notes.map((n) => n.position)),
            new THREE.LineBasicMaterial({ color: '#8bdcc8', transparent: true, opacity: 0 }),
        );
        scene.add(this.line);
        this.panel = document.createElement('section');
        this.panel.id = 'scale-panel';
        this.panel.style.cssText =
            'position:absolute;right:24px;top:24px;max-width:300px;padding:16px;background:#10232eed;z-index:5;border:1px solid #34505c;border-radius:8px';
        this.panel.innerHTML =
            '<h2 style="font-size:16px">C Major · 音阶区域</h2><p>沿弧线触碰 C D E F G A B C。高度表示音高，最后的 C 比起点高一个八度。</p><button id="scale-up">上行试听</button><button id="scale-down">下行试听</button><button id="scale-stop">停止</button><button id="scale-chords" hidden>探索和弦结构</button><p id="scale-status" role="status">触碰晶体，探索这一区域的声音。</p>';
        this.panel.hidden = true;
        document.body.append(this.panel);
        this.panel.querySelector('#scale-up')!.addEventListener('click', () => this.play(false));
        this.panel.querySelector('#scale-down')!.addEventListener('click', () => this.play(true));
        this.panel
            .querySelector('#scale-chords')!
            .addEventListener('click', () => this.onChords?.());
        this.panel.querySelector('#scale-stop')!.addEventListener('click', () => this.stop());
    }
    get teachingTarget() {
        return (this.notes.find((n) => !this.touched.has(n.note)) ?? this.notes[0]).position;
    }

    close() {
        this.stop();
        this.active = false;
        this.panel.hidden = true;
        this.notes.forEach((n) => (n.object3D.visible = false));
        this.labels.forEach((l) => (l.hidden = true));
        this.line.visible = false;
    }
    open() {
        if (this.active) return;
        this.active = true;
        this.notes.forEach((n) => (n.object3D.visible = true));
        this.line.visible = true;
        try {
            if (localStorage.getItem('resonance-scale-v2') === 'complete') {
                this.notes.forEach((n) => this.touched.add(n.note));
                this.panel.querySelector('#scale-status')!.textContent =
                    '你已探索 C 大调音阶。继续比较全音与半音。';
            }
        } catch {}
        this.panel.querySelector<HTMLElement>('#scale-chords')!.hidden = this.touched.size !== 8;
        this.panel.hidden = false;
        this.elapsed = 0;
    }
    touch(node: MusicalObject) {
        this.stop();
        node.play();
        this.particles.burst(node.position, node.entity.color, 20, 0.5);
        this.touched.add(node.note);
        const done = this.touched.size === 8;
        this.panel.querySelector('#scale-status')!.textContent = done
            ? '你已探索 C 大调音阶。E–F、B–C 相隔半音，其余相邻音相隔全音。'
            : `${getNoteName(node.note)} · 已探索 ${this.touched.size}/8 个音。`;
        this.panel.querySelector<HTMLElement>('#scale-chords')!.hidden = !done;
        if (done)
            try {
                localStorage.setItem('resonance-scale-v2', 'complete');
            } catch {}
    }
    private play(descending: boolean) {
        this.stop();
        const nodes = descending ? [...this.notes].reverse() : this.notes;
        const times = this.audio.playScale(
            nodes.map((n) => n.note),
            { positions: nodes.map((n) => n.position) },
        );
        this.scheduled = times.map((time, i) => ({ time, node: nodes[i] }));
    }
    stop() {
        this.scheduled = [];
        this.audio.reset();
    }
    reset() {
        this.close();
        this.panel.querySelector<HTMLElement>('#scale-chords')!.hidden = true;
        this.active = false;
        this.panel.hidden = true;
        this.touched.clear();
        this.elapsed = 0;
        this.notes.forEach((n) => n.object3D.scale.setScalar(0.001));
        this.labels.forEach((l) => (l.hidden = true));
        (this.line.material as THREE.LineBasicMaterial).opacity = 0;
        this.panel.querySelector('#scale-status')!.textContent = '触碰晶体，探索这一区域的声音。';
        try {
            localStorage.removeItem('resonance-scale-v2');
        } catch {}
    }
    update(dt: number, time: number, camera: THREE.Camera) {
        if (!this.active) return;
        this.elapsed += dt;
        while (this.scheduled.length && this.scheduled[0].time <= this.audio.currentTime) {
            const { node } = this.scheduled.shift()!;
            node.entity.onClick(0.65);
            this.particles.burst(node.position, node.entity.color, 15, 0.4);
        }
        const p = THREE.MathUtils.smoothstep(this.elapsed, 0, 2.5);
        this.notes.forEach((node, i) => {
            node.update(dt, time, camera);
            node.object3D.scale.setScalar(Math.max(0.001, p * 0.35));
            const pos = node.position
                .clone()
                .add(new THREE.Vector3(0, 0.65, 0))
                .project(camera);
            const label = this.labels[i];
            label.hidden = false;
            label.textContent = getNoteName(node.note);
            label.style.left = `${((pos.x + 1) * innerWidth) / 2}px`;
            label.style.top = `${((1 - pos.y) * innerHeight) / 2}px`;
        });
        this.line.geometry.setFromPoints(this.notes.map((n) => n.position));
        (this.line.material as THREE.LineBasicMaterial).opacity = p * 0.5;
    }
}
