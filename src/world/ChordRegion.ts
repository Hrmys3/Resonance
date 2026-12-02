import { ProgressionPath } from './ProgressionPath';
import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { Entity } from '../entities/Entity';
import { MusicalObject } from '../entities/MusicalObject';
import { createProgression, getNoteName } from '../music/MusicTheory';
import { ParticleSystem } from '../particles/ParticleSystem';

const degrees = ['I', 'IV', 'V', 'vi'] as const;
const chords = createProgression(60, degrees);

/** A chord remains a spatial structure when its individual voices separate. */
export class ChordRegion {
    active = false;
    readonly path: ProgressionPath;
    readonly notes: MusicalObject[] = [];
    private selected = 0;
    private elapsed = 0;
    private spread = [0, 0, 0, 0];
    private separated = new Set<number>();
    private heard = new Set<number>();
    private inspected = new Set<number>();
    private lines: THREE.LineLoop[] = [];
    private labels: HTMLElement[] = [];
    private panel: HTMLElement;

    constructor(
        scene: THREE.Scene,
        private audio: AudioManager,
        private particles: ParticleSystem,
        onBack: () => void,
    ) {
        chords.forEach((chord, index) => {
            const color = ['#86dcca', '#f1cc8c', '#9ebdff', '#c5a4ed'][index];
            chord.notes.forEach((pitch, voice) => {
                const entity = new Entity(
                    'crystal',
                    40 + index * 3 + voice,
                    this.position(index, voice, 0),
                    0.38,
                    color,
                    'crystal',
                );
                entity.group.quaternion.identity();
                entity.group.visible = false;
                scene.add(entity.group);
                this.notes.push(new MusicalObject(entity, pitch, audio));
                const label = document.createElement('div');
                label.className = 'label';
                label.dataset.chordNote = `${degrees[index]}-${voice}`;
                label.hidden = true;
                document.body.append(label);
                this.labels.push(label);
            });
            const line = new THREE.LineLoop(
                new THREE.BufferGeometry(),
                new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0 }),
            );
            scene.add(line);
            this.lines.push(line);
        });
        this.path = new ProgressionPath(scene, this.notes, audio, particles, () => {
            this.panel.hidden = false;
        });
        this.panel = document.createElement('section');
        this.panel.id = 'chord-panel';
        this.panel.style.cssText =
            'position:absolute;right:24px;top:24px;max-width:300px;padding:16px;background:#10232eed;z-index:5;border:1px solid #34505c;border-radius:8px';
        this.panel.innerHTML =
            '<h2 style="font-size:16px">音阶中的和弦</h2><p>触碰三角结构，聆听整个和弦。拆开后逐音探索，再组合比较。</p><p id="chord-name"></p><button id="chord-play">试听和弦</button><button id="chord-toggle">拆开</button><button id="chord-back">返回音阶</button><button id="chord-path" hidden>探索音乐路径</button><p id="chord-status" role="status"></p>';
        this.panel.hidden = true;
        document.body.append(this.panel);
        this.panel.querySelector('#chord-path')!.addEventListener('click', () => {
            this.audio.reset();
            this.separated.clear();
            this.panel.hidden = true;
            this.path.open();
        });
        this.panel.querySelector('#chord-play')!.addEventListener('click', () => this.play());
        this.panel.querySelector('#chord-toggle')!.addEventListener('click', () => {
            if (this.separated.has(this.selected)) {
                this.separated.delete(this.selected);
                this.play();
            } else {
                this.separated.add(this.selected);
                this.inspected.add(this.selected);
            }
            this.refresh();
        });
        this.panel.querySelector('#chord-back')!.addEventListener('click', () => {
            this.close();
            onBack();
        });
    }

    private position(index: number, voice: number, spread: number) {
        const root = chords[index].root;
        return new THREE.Vector3(
            5 + (index % 2) * 5.5 + (voice - 1) * (0.9 + spread * 0.7),
            0.8 + (root - 60) * 0.1 + (chords[index].notes[voice] - root) * 0.25,
            -3 + Math.floor(index / 2) * 5 + (voice === 1 ? -1.1 - spread * 0.5 : 0),
        );
    }

    get teachingTarget() {
        return this.notes[this.selected * 3 + 1].position;
    }

    get inspecting() {
        return this.active && !this.panel.hidden;
    }

    showOverview() {
        this.path.close();
        this.panel.hidden = true;
    }

    open() {
        this.active = true;
        this.elapsed = 0;
        this.panel.hidden = false;
        this.notes.forEach((n) => (n.object3D.visible = true));
        try {
            if (localStorage.getItem('resonance-chords-v2') === 'complete') {
                degrees.forEach((_, i) => {
                    this.heard.add(i);
                    this.inspected.add(i);
                });
            }
        } catch {}
        this.refresh();
    }

    close() {
        this.path.close();
        this.active = false;
        this.audio.reset();
        this.panel.hidden = true;
        this.notes.forEach((n) => (n.object3D.visible = false));
        this.labels.forEach((l) => (l.hidden = true));
        this.lines.forEach((l) => (l.visible = false));
    }

    touch(node: MusicalObject) {
        const index = this.notes.indexOf(node);
        if (index < 0) return;
        this.selected = Math.floor(index / 3);
        if (this.path.active) {
            this.path.touch(this.selected);
            return;
        }
        this.panel.hidden = false;
        this.audio.reset();
        if (this.separated.has(this.selected)) {
            node.play();
            this.particles.burst(node.position, node.entity.color, 20, 0.5);
        } else this.play();
        this.refresh();
    }

    private play() {
        this.audio.reset();
        const nodes = this.notes.slice(this.selected * 3, this.selected * 3 + 3);
        this.audio.playChord(
            nodes.map((n) => n.note),
            { positions: nodes.map((n) => n.position) },
        );
        nodes.forEach((n) => {
            n.entity.onClick(0.7);
            this.particles.burst(n.position, n.entity.color, 18, 0.5);
        });
        this.heard.add(this.selected);
        this.refresh();
    }

    private refresh() {
        const chord = chords[this.selected];
        this.panel.querySelector('#chord-name')!.textContent =
            `${degrees[this.selected]} · ${chord.name} · ${chord.notes.map(getNoteName).join(' + ')}`;
        this.panel.querySelector('#chord-toggle')!.textContent = this.separated.has(this.selected)
            ? '组合'
            : '拆开';
        const count = degrees.filter((_, i) => this.heard.has(i) && this.inspected.has(i)).length;
        this.panel.querySelector('#chord-status')!.textContent =
            count === 4
                ? '你已探索 I、IV、V、vi。它们都来自 C 大调音阶；前三个是大三和弦，vi 是小三和弦。'
                : `已试听并拆开 ${count}/4 个结构。I = C，IV = F，V = G，vi = Am。`;
        this.panel.querySelector<HTMLElement>('#chord-path')!.hidden = count !== 4;
        if (count === 4) {
            try {
                localStorage.setItem('resonance-chords-v2', 'complete');
            } catch {}
        }
    }

    reset() {
        this.close();
        this.path.reset();
        this.selected = 0;
        this.spread.fill(0);
        this.separated.clear();
        this.heard.clear();
        this.inspected.clear();
        try {
            localStorage.removeItem('resonance-chords-v2');
        } catch {}
    }

    update(dt: number, time: number, camera: THREE.Camera) {
        if (!this.active) return;
        this.elapsed += dt;
        const growth = THREE.MathUtils.smoothstep(this.elapsed, 0, 2.5);
        degrees.forEach((_, i) => {
            this.spread[i] = THREE.MathUtils.damp(
                this.spread[i],
                this.separated.has(i) ? 1 : 0,
                5,
                dt,
            );
            const nodes = this.notes.slice(i * 3, i * 3 + 3);
            nodes.forEach((node, voice) => {
                node.entity.basePosition.copy(this.position(i, voice, this.spread[i]));
                node.update(dt, time, camera);
                node.object3D.scale.setScalar(Math.max(0.001, growth * 0.38));
                const p = node.position
                    .clone()
                    .add(new THREE.Vector3(0, 0.65, 0))
                    .project(camera);
                const label = this.labels[i * 3 + voice];
                label.hidden = (!this.inspecting && !this.path.active) || p.z > 1 || p.z < -1;
                label.textContent = `${voice === 0 ? degrees[i] + ' · ' : ''}${getNoteName(node.note)}`;
                label.style.left = `${((p.x + 1) * innerWidth) / 2}px`;
                label.style.top = `${((1 - p.y) * innerHeight) / 2}px`;
            });
            this.lines[i].visible = true;
            this.lines[i].geometry.setFromPoints(nodes.map((n) => n.position));
            (this.lines[i].material as THREE.LineBasicMaterial).opacity =
                growth * (i === this.selected ? 0.85 : 0.3);
        });
        this.path.update(dt);
    }
}
