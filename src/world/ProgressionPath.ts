import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { MusicalObject } from '../entities/MusicalObject';
import { ParticleSystem } from '../particles/ParticleSystem';
import { ProgressionChallenge, progressionOrder } from '../challenges/ProgressionChallenge';

import { getNoteName } from '../music/MusicTheory';

const degrees = ['I', 'IV', 'V', 'vi'];

/** The same chord structures become destinations on a walkable musical path. */
export class ProgressionPath {
    active = false;
    onComplete?: () => void;
    readonly target = new THREE.Vector3();
    private challenge = new ProgressionChallenge();
    private panel: HTMLElement;
    private line: THREE.Line;
    private schedule: { time: number; index: number }[] = [];
    private lastStation = -1;
    private mastered = false;
    private elapsed = 0;

    constructor(
        scene: THREE.Scene,
        private notes: MusicalObject[],
        private audio: AudioManager,
        private particles: ParticleSystem,
        onBack: () => void,
    ) {
        this.line = new THREE.Line(
            new THREE.BufferGeometry(),
            new THREE.LineBasicMaterial({ color: '#8be0cb', transparent: true, opacity: 0 }),
        );
        this.line.visible = false;
        scene.add(this.line);
        this.panel = document.createElement('section');
        this.panel.id = 'path-panel';
        this.panel.style.cssText =
            'position:absolute;right:24px;top:24px;max-width:300px;padding:16px;background:#10232eed;z-index:5;border:1px solid #34505c;border-radius:8px';
        this.panel.innerHTML =
            '<h2 style="font-size:16px">和弦进行 · 音乐路径</h2><p>和弦按时间排列，形成进行。使用 WASD 沿光路走近结构；经过结构时听见和弦。</p><p>I → V → vi → IV · C → G → Am → F</p><button id="path-replay">重听进行</button><button id="path-stop">停止</button><button id="path-challenge">开始顺序挑战</button><button id="path-back">返回和弦</button><p id="path-status" role="status"></p>';
        this.panel.hidden = true;
        document.body.append(this.panel);
        this.panel.querySelector('#path-replay')!.addEventListener('click', () => this.replay());
        this.panel.querySelector('#path-stop')!.addEventListener('click', () => {
            this.stop();
            this.status('播放已停止。可继续沿路径行走，或重听进行。');
        });
        this.panel.querySelector('#path-challenge')!.addEventListener('click', () => {
            this.stop();
            this.challenge.start();
            this.panel.dataset.progress = '0';
            this.lastStation = -1;
            this.status('依次触碰 I → V → vi → IV，或沿光路经过它们。从 I 开始。');
        });
        this.panel.querySelector('#path-back')!.addEventListener('click', () => {
            this.close();
            onBack();
        });
        window.addEventListener('blur', () => this.stop());
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.stop();
        });
    }

    private status(text: string) {
        this.panel.querySelector('#path-status')!.textContent = text;
    }

    open() {
        this.active = true;
        this.elapsed = 0;
        this.lastStation = -1;
        this.challenge.reset();
        this.panel.dataset.progress = '0';
        this.panel.hidden = false;
        this.line.visible = true;
        this.target.copy(this.notes[0].position);
        try {
            this.mastered = localStorage.getItem('resonance-progression-v2') === 'complete';
        } catch {}
        this.status(
            this.mastered
                ? '你已连接这条音乐路径。继续行走，比较前进与回返的声音。'
                : '先重听示例，再沿光路探索。挑战没有时间限制。',
        );
    }

    stop() {
        this.schedule = [];
        if (this.active) this.audio.reset();
    }

    close() {
        this.stop();
        this.active = false;
        this.panel.hidden = true;
        this.line.visible = false;
    }

    reset() {
        this.close();
        this.challenge.reset();
        this.mastered = false;
        try {
            localStorage.removeItem('resonance-progression-v2');
        } catch {}
    }

    private pulse(index: number) {
        this.notes.slice(index * 3, index * 3 + 3).forEach((n) => {
            n.entity.onClick(0.8);
            this.particles.burst(n.position, n.entity.color, 22, 0.6);
        });
        this.panel.dataset.station = degrees[index];
    }

    touch(index: number) {
        this.stop();
        const nodes = this.notes.slice(index * 3, index * 3 + 3);
        this.audio.playChord(
            nodes.map((n) => n.note),
            { positions: nodes.map((n) => n.position) },
        );
        this.pulse(index);
        if (!this.challenge.started) {
            this.status(
                `${degrees[index]} · ${nodes.map((n) => getNoteName(n.note)).join(' / ')}。按「开始顺序挑战」连接整条路径。`,
            );
            return;
        }
        if (!this.challenge.submit(index)) {
            this.status('换个顺序再试：从 I 开始，接着 V → vi → IV。');
        } else if (this.challenge.completed) {
            const firstCompletion = !this.mastered;
            this.mastered = true;
            this.status('路径已连接：I → V → vi → IV。你用和弦的先后关系构建了一条音乐路径。');
            try {
                localStorage.setItem('resonance-progression-v2', 'complete');
            } catch {}
            if (firstCompletion) this.onComplete?.();
        } else {
            this.status(
                `已连接 ${this.challenge.progress}/4 · 下一站 ${degrees[progressionOrder[this.challenge.progress]]}`,
            );
        }
        this.panel.dataset.progress = String(this.challenge.progress);
    }

    visit(position: THREE.Vector3) {
        if (!this.active) return;
        const station = this.notes.findIndex(
            (note, index) =>
                index % 3 === 0 &&
                Math.hypot(note.position.x - position.x, note.position.z - position.z) < 1.1,
        );
        const index = station < 0 ? -1 : Math.floor(station / 3);
        if (index !== this.lastStation) {
            this.lastStation = index;
            if (index >= 0) this.touch(index);
        }
    }

    private replay() {
        this.stop();
        const times = this.audio.playProgression(
            progressionOrder.map((index) => {
                const nodes = this.notes.slice(index * 3, index * 3 + 3);
                return { notes: nodes.map((n) => n.note), positions: nodes.map((n) => n.position) };
            }),
        );
        this.schedule = times.map((time, i) => ({ time, index: progressionOrder[i] }));
        this.status('聆听 I → V → vi → IV；亮起的结构对应正在播放的和弦。');
    }

    update(dt: number) {
        if (!this.active) return;
        this.elapsed += dt;
        while (this.schedule.length && this.schedule[0].time <= this.audio.currentTime) {
            this.pulse(this.schedule.shift()!.index);
            if (!this.schedule.length) this.status('示范已播放到 IV。沿路径行走，或开始顺序挑战。');
        }
        const points = progressionOrder.map((i) =>
            this.notes[i * 3].position.clone().add(new THREE.Vector3(0, -0.5, 0)),
        );
        this.line.geometry.setFromPoints(points);
        (this.line.material as THREE.LineBasicMaterial).opacity =
            THREE.MathUtils.smoothstep(this.elapsed, 0, 2) * (this.mastered ? 1 : 0.5);
        (this.line.material as THREE.LineBasicMaterial).color.set(
            this.mastered ? '#ffe3a3' : '#8be0cb',
        );
        this.target.copy(points[0]);
    }
}
