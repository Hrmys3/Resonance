import { PlanetTerrain } from './PlanetTerrain';
import * as THREE from 'three';
import { AudioManager } from '../audio/AudioManager';
import { MusicalObject } from '../entities/MusicalObject';
import { ParticleSystem } from '../particles/ParticleSystem';
import { PlanetFormationSystem } from '../systems/PlanetFormationSystem';
import { WorldGrowthSystem, WorldGrowthStage } from '../systems/WorldGrowthSystem';
import { progressionOrder } from '../challenges/ProgressionChallenge';
import { majorScale } from '../music/MusicTheory';

export class PlanetFormation {
    readonly state = new PlanetFormationSystem();
    readonly center = new THREE.Vector3(5, -8, 0);
    presenting = false;
    private terrain: PlanetTerrain;
    private panel: HTMLElement;
    private cues: { time: number; index: number }[] = [];
    private cameraStart = new THREE.Vector3();
    private targetStart = new THREE.Vector3();
    private sparkTime = 0;
    private seeds: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;

    constructor(
        scene: THREE.Scene,
        private audio: AudioManager,
        private notes: MusicalObject[],
        private particles: ParticleSystem,
        private growth: WorldGrowthSystem,
    ) {
        this.terrain = new PlanetTerrain(this.center);
        scene.add(this.terrain.mesh);
        const positions = new Float32Array(360 * 3);
        for (let i = 0; i < 360; i++) {
            const y = 1 - (2 * (i + 0.5)) / 360;
            const radius = Math.sqrt(1 - y * y);
            positions.set(
                [
                    Math.cos(i * 2.39996) * radius * 9.3,
                    y * 9.3,
                    Math.sin(i * 2.39996) * radius * 9.3,
                ],
                i * 3,
            );
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.seeds = new THREE.Points(
            geometry,
            new THREE.PointsMaterial({
                color: '#a6e6da',
                size: 0.06,
                transparent: true,
                opacity: 0,
                depthWrite: false,
            }),
        );
        this.seeds.position.copy(this.center);
        scene.add(this.seeds);
        this.panel = document.createElement('section');
        this.panel.id = 'planet-panel';
        this.panel.style.cssText =
            'position:absolute;left:50%;bottom:150px;transform:translateX(-50%);text-align:center;padding:18px 28px;background:#09151ee8;border:1px solid #36505c;border-radius:8px;z-index:6';
        this.panel.innerHTML =
            '<h2>RESONANCE</h2><p id="planet-status" role="status">连接正在成为世界。</p><button id="planet-continue" hidden>继续探索</button>';
        this.panel.hidden = true;
        document.body.append(this.panel);
        this.panel.querySelector('#planet-continue')!.addEventListener('click', () => {
            this.presenting = false;
            this.panel.hidden = true;
        });
    }

    start(camera: THREE.Camera, target: THREE.Vector3) {
        if (!this.state.start()) return;
        this.growth.unlockStage(WorldGrowthStage.PROGRESSION);
        this.presenting = true;
        this.cameraStart.copy(camera.position);
        this.targetStart.copy(target);
        this.panel.hidden = false;
        this.terrain.mesh.visible = true;
        this.audio.reset();
        const order = [...progressionOrder, ...progressionOrder];
        const times = this.audio.playProgression(
            order.map((index) => {
                const nodes = this.notes.slice(index * 3, index * 3 + 3);
                return { notes: nodes.map((n) => n.note), positions: nodes.map((n) => n.position) };
            }),
            1.6,
        );
        this.cues = times.map((time, i) => ({ time, index: order[i] }));
        try {
            localStorage.setItem('resonance-planet-v2', 'forming');
        } catch {}
    }

    restore(camera: THREE.Camera, target: THREE.Vector3) {
        this.state.restore();
        this.growth.unlockStage(WorldGrowthStage.PLANET);
        this.terrain.mesh.visible = true;
        this.terrain.update(0, this.state.duration);
        camera.position.copy(this.center).add(new THREE.Vector3(20, 18, 34));
        target.copy(this.center).add(new THREE.Vector3(0, 2, 0));
        this.complete();
    }

    private complete() {
        this.growth.unlockStage(WorldGrowthStage.PLANET);
        this.growth.revealRegion('planet');
        this.panel.querySelector('#planet-status')!.textContent =
            'The world remembers your touch. 触碰星球，继续演奏。';
        this.panel.querySelector<HTMLElement>('#planet-continue')!.hidden = false;
        this.panel.hidden = false;
        this.presenting = true;
        try {
            localStorage.setItem('resonance-planet-v2', 'complete');
        } catch {}
    }

    update(dt: number, camera: THREE.Camera, target: THREE.Vector3) {
        if (!this.state.started) return;
        const wasComplete = this.state.completed;
        this.state.update(dt);
        const t = this.state.elapsed;
        this.terrain.update(dt, t);
        this.seeds.material.opacity = this.state.completed
            ? 0.25
            : Math.sin(Math.PI * this.state.progress) * 0.7;
        this.seeds.rotation.y += dt * 0.035;
        while (this.cues.length && this.cues[0].time <= this.audio.currentTime) {
            const { index } = this.cues.shift()!;
            this.notes.slice(index * 3, index * 3 + 3).forEach((n) => {
                n.entity.onClick(0.9);
                this.particles.burst(n.position, n.entity.color, 30, 0.8);
            });
        }
        if (!wasComplete) {
            const pull = THREE.MathUtils.smoothstep(t, 2, 14);
            target
                .copy(this.targetStart)
                .lerp(this.center.clone().add(new THREE.Vector3(0, 2, 0)), pull);
            camera.position
                .copy(this.cameraStart)
                .lerp(this.center.clone().add(new THREE.Vector3(20, 18, 34)), pull);
            this.sparkTime += dt;
            if (this.sparkTime > 0.12) {
                this.sparkTime = 0;
                const angle = t * 4;
                const theta = Math.min(Math.PI, (t / 12) * Math.PI);
                const point = new THREE.Vector3(
                    Math.cos(angle) * Math.sin(theta),
                    Math.cos(theta),
                    Math.sin(angle) * Math.sin(theta),
                )
                    .multiplyScalar(9.2)
                    .add(this.center);
                this.particles.burst(point, new THREE.Color('#a8edda'), 12, 0.5);
            }
        }
        if (!wasComplete && this.state.completed) this.complete();
        this.panel.dataset.progress = this.state.progress.toFixed(4);
    }

    hit(ray: THREE.Raycaster) {
        return this.state.completed ? ray.intersectObject(this.terrain.mesh)[0] : undefined;
    }

    touch(ray: THREE.Raycaster) {
        const hit = this.hit(ray);
        if (!hit) return;
        const patch = this.terrain.touch(hit);
        if (!patch) return;
        this.audio.playNote(majorScale(48)[patch.index % 7], { position: hit.point });
        this.particles.burst(hit.point, patch.color, 30, 0.8);
    }

    reset() {
        this.audio.reset();
        this.state.reset();
        this.presenting = false;
        this.cues = [];
        this.panel.hidden = true;
        this.panel.querySelector<HTMLElement>('#planet-continue')!.hidden = true;
        this.panel.querySelector('#planet-status')!.textContent = '连接正在成为世界。';
        this.panel.dataset.progress = '0';
        this.terrain.reset();
        this.seeds.material.opacity = 0;
        try {
            localStorage.removeItem('resonance-planet-v2');
        } catch {}
    }
}
