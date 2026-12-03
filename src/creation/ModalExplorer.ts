import * as THREE from 'three';
import {
    modalRegions,
    regionAt,
    modalChord,
    modalSource,
    type ModalChord,
} from '../music/ModalRegions';
import { AudioManager } from '../audio/AudioManager';
import { ParticleSystem } from '../particles/ParticleSystem';

export class ModalExplorer {
    readonly notes: { position: THREE.Vector3; note: number; region: number; play: () => void }[] =
        [];
    private instruments = new THREE.Group();
    private playerRegion = 0;
    degree(note: number) {
        return (
            modalRegions[this.playerRegion].notes.findIndex((pitch) => pitch % 12 === note % 12) + 1
        );
    }
    followPlayer(position: THREE.Vector3) {
        const relative = position.clone().sub(this.center);
        this.playerRegion = regionAt(relative.x, relative.z);
        this.region = this.playerRegion;
    }
    private hit(ray: THREE.Raycaster) {
        if (!this.instruments.visible) return undefined;
        const hit = ray.intersectObjects(this.instruments.children)[0];
        if (
            !hit ||
            hit.point.clone().sub(this.center).dot(ray.ray.origin.clone().sub(hit.point)) <= 0
        )
            return undefined;
        return hit;
    }
    hasHit(ray: THREE.Raycaster) {
        return !!this.hit(ray);
    }
    click(ray: THREE.Raycaster) {
        const hit = this.hit(ray);
        if (!hit) return false;
        const index = this.instruments.children.indexOf(hit.object);
        this.notes[index].play();
        return true;
    }
    enabled = true;
    private active = false;
    private region = 0;
    private anchor = new THREE.Vector3();
    private regions = new THREE.Group();
    private preview = new THREE.Group();
    private crystals: THREE.Mesh[] = [];
    private current?: ModalChord;
    private reading?: ModalChord;
    private pending?: ModalChord;
    private seen = new Set<string>();
    private page = 0;
    private letters = 0;
    private pulse = 0;
    private box = document.createElement('section');
    private text = document.createElement('p');
    private hint = document.createElement('small');
    private badge = document.createElement('div');
    private saved = false;

    constructor(
        scene: THREE.Scene,
        private center: THREE.Vector3,
        private audio: AudioManager,
        private particles: ParticleSystem,
        private retain: (notes: number[], positions: THREE.Vector3[]) => void,
    ) {
        for (let region = 0; region < 3; region++) {
            for (let degree = 0; degree < 7; degree++) {
                const angle = ((region + 0.5) * Math.PI * 2) / 3 + (degree - 3) * 0.16;
                const direction = new THREE.Vector3(
                    Math.cos(angle) * 0.94,
                    0.34,
                    Math.sin(angle) * 0.94,
                ).normalize();
                const position = direction.clone().multiplyScalar(12.1).add(center);
                const mesh = new THREE.Mesh(
                    new THREE.OctahedronGeometry(0.36),
                    new THREE.MeshBasicMaterial({ color: modalRegions[region].color }),
                );
                mesh.position.copy(position);
                mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
                this.instruments.add(mesh);
                this.notes.push({
                    position,
                    note: modalRegions[region].notes[degree],
                    region,
                    play: () => {
                        this.region = region;
                        this.anchor.copy(direction).multiplyScalar(10.12).add(center);
                        this.play(degree);
                    },
                });
            }
        }
        scene.add(this.instruments);
        this.anchor.copy(center).add(new THREE.Vector3(0, 8, 6));
        for (let i = 0; i < 3; i++) {
            const patch = new THREE.Mesh(
                new THREE.SphereGeometry(
                    10.08,
                    32,
                    24,
                    (-i * Math.PI * 2) / 3 + Math.PI / 3,
                    (Math.PI * 2) / 3,
                ),
                new THREE.MeshBasicMaterial({
                    color: modalRegions[i].color,
                    transparent: true,
                    opacity: 0.12,
                    depthWrite: false,
                }),
            );
            patch.position.copy(center);
            this.regions.add(patch);
        }
        for (let i = 0; i < 3; i++) {
            const mesh = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.4),
                new THREE.MeshBasicMaterial({ color: '#aee8cf' }),
            );
            this.crystals.push(mesh);
            this.preview.add(mesh);
        }
        this.preview.add(
            new THREE.LineLoop(
                new THREE.BufferGeometry(),
                new THREE.LineBasicMaterial({ color: '#b5eedb' }),
            ),
        );
        scene.add(this.regions, this.preview);
        this.box.id = 'modal-dialogue';
        this.box.setAttribute('aria-label', '和弦知识');
        const next = document.createElement('button');
        next.textContent = '继续 · E / Enter';
        next.onclick = () => this.advance();
        const source = document.createElement('a');
        source.textContent = '知识来源';
        source.href = modalSource;
        source.target = '_blank';
        source.rel = 'noopener';
        this.box.append(this.text, this.hint, next, source);
        this.badge.id = 'modal-region';
        document.body.append(this.box, this.badge);
        window.addEventListener(
            'keydown',
            (event) => {
                if (
                    !this.active ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.altKey ||
                    (event.target instanceof HTMLElement &&
                        ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName))
                )
                    return;
                const key = event.key.toLowerCase();
                if (!['e', 'enter'].includes(key)) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                if (event.repeat) return;
                this.advance();
            },
            true,
        );
    }
    select(position: THREE.Vector3) {
        this.anchor.copy(position);
        const relative = position.clone().sub(this.center);
        this.region = regionAt(relative.x, relative.z);
        this.current = undefined;
        this.preview.visible = false;
    }
    private positions() {
        const normal = this.anchor.clone().sub(this.center).normalize();
        const side = new THREE.Vector3().crossVectors(normal, new THREE.Vector3(0, 1, 0));
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        side.normalize();
        return [0, 1, 2].map((i) =>
            this.anchor
                .clone()
                .addScaledVector(
                    normal,
                    0.8 + (this.current!.notes[i] - this.current!.notes[0]) * 0.09,
                )
                .addScaledVector(side, (i - 1) * 1.2),
        );
    }
    play(degree: number) {
        this.current = modalChord(this.region, degree);
        this.saved = false;
        const positions = this.positions();
        this.audio.playChord(this.current.notes, { positions, velocity: 0.45 });
        positions.forEach((position, i) => {
            this.crystals[i].position.copy(position);
            this.particles.burst(
                position,
                new THREE.Color(modalRegions[this.region].color),
                18,
                0.5,
            );
        });
        const line = this.preview.children[3] as THREE.LineLoop;
        line.geometry.dispose();
        line.geometry = new THREE.BufferGeometry().setFromPoints(positions);
        this.pulse = 1;
        if (!this.seen.has(this.current.key)) {
            if (this.reading) this.pending = this.current;
            else this.show(this.current);
        }
    }
    private show(chord: ModalChord) {
        this.reading = chord;
        this.page = 0;
        this.letters = 0;
        this.seen.add(chord.key);
    }
    review() {
        if (this.current) this.show(this.current);
    }
    keep() {
        if (!this.current || this.saved) return;
        this.retain(this.current.notes, this.positions());
        this.saved = true;
    }
    private advance() {
        if (!this.reading) return;
        const content = this.reading.cards[this.page];
        if (this.letters < content.length) {
            this.letters = content.length;
            return;
        }
        if (++this.page < 3) {
            this.letters = 0;
            return;
        }
        this.reading = undefined;
        if (this.pending) {
            const next = this.pending;
            this.pending = undefined;
            this.show(next);
        }
    }
    reset() {
        this.current = this.reading = this.pending = undefined;
        this.seen.clear();
    }
    update(dt: number, camera: THREE.Camera, active: boolean) {
        this.active = active && this.enabled;
        document.body.classList.toggle('modal-exploring', this.active);
        this.regions.visible = this.active;
        this.instruments.visible = this.active;
        this.preview.visible = this.active && !!this.current;
        this.box.hidden = !this.active || !this.reading;
        this.badge.hidden = !this.active;
        if (!this.active) return;
        this.regions.children.forEach(
            (object, i) =>
                (((object as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity =
                    i === this.region ? 0.24 : 0.08),
        );
        this.badge.textContent = `${modalRegions[this.region].name} · WASD 探索区域 · 1–7 演奏附近晶体 · 空格触发头顶晶体\n${modalRegions[this.region].notes.map((n, i) => `${i + 1}: ${['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'][n % 12]}`).join('   ')}\n${this.current?.name ?? '选择一个音作为根音'}${this.saved ? ' · 已保留' : ''}`;
        this.pulse *= Math.exp(-dt * 3);
        this.crystals.forEach((mesh, i) =>
            mesh.scale.setScalar(
                1 +
                    this.pulse * 0.3 +
                    (this.reading?.key === this.current?.key && this.page === 0 && i === 0
                        ? 0.2
                        : 0),
            ),
        );
        if (!this.reading) return;
        const content = this.reading.cards[this.page];
        this.letters = Math.min(content.length, this.letters + dt * 32);
        this.text.textContent = `${this.reading.name}\n${content.slice(0, Math.floor(this.letters))}`;
        this.hint.textContent = `${this.page + 1}/3 · E / Enter ${this.letters < content.length ? '显示全文' : this.page < 2 ? '下一页' : '关闭'}${this.pending ? ' · 有新的和弦待介绍' : ''}`;
        const point = this.anchor.clone().project(camera);
        this.box.style.left = `${THREE.MathUtils.clamp(((point.x + 1) * innerWidth) / 2 - 180, 16, Math.max(16, innerWidth - 700))}px`;
        this.box.style.top = `${THREE.MathUtils.clamp(((1 - point.y) * innerHeight) / 2 + 55, 85, Math.max(85, innerHeight - this.box.offsetHeight - 30))}px`;
    }
}
