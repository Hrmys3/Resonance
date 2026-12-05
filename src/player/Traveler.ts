import { regionAt } from '../music/ModalRegions';
import * as THREE from 'three';
import { walkable, triggerDistance } from './Movement';

export interface Playable {
    position: THREE.Vector3;
    note: number;
    play: (seventh?: boolean) => void;
    region?: number;
    slot?: number;
}

export class Traveler {
    readonly position = new THREE.Vector3(0, 0, 2);
    private normal = new THREE.Vector3(0, 1, 0);
    private group = new THREE.Group();
    private body = new THREE.Group();
    private keys = new Set<string>();
    private enabled = false;
    private sphere = false;
    private center = new THREE.Vector3();
    private phase = 0;
    private energy = 0;
    private notice = '';
    private noticeTime = 0;
    private yaw = 0;
    private elevation = 0.55;
    private distance = 15;
    private turn?: { x: number; y: number };
    private forward = new THREE.Vector3(0, 0, -1);
    private feet: THREE.Mesh[] = [];
    private objects: Playable[] = [];
    private labels: HTMLElement[] = [];
    private hud = document.createElement('div');
    private surface = new THREE.Group();
    private material = new THREE.MeshStandardMaterial({
        color: '#9edbce',
        emissive: '#63af9d',
        emissiveIntensity: 0.4,
        roughness: 0.8,
    });
    private ring: THREE.Mesh;
    constructor(
        scene: THREE.Scene,
        private canvas: HTMLCanvasElement,
        private camera: THREE.PerspectiveCamera,
        private busy: () => boolean,
    ) {
        const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.85, 16), this.material);
        cloak.position.y = 0.65;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), this.material);
        head.position.y = 1.16;
        const face = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 12, 8),
            new THREE.MeshBasicMaterial({ color: '#203b48' }),
        );
        face.position.set(0, 1.16, 0.24);
        face.scale.z = 0.35;
        this.body.add(cloak, head, face);
        for (const x of [-0.06, 0.06]) {
            const eye = new THREE.Mesh(
                new THREE.SphereGeometry(0.025, 8, 6),
                new THREE.MeshBasicMaterial({ color: '#d7fff1' }),
            );
            eye.position.set(x, 1.18, 0.3);
            this.body.add(eye);
        }
        for (const x of [-0.14, 0.14]) {
            const foot = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), this.material);
            foot.position.set(x, 0.12, 0);
            foot.scale.set(0.7, 1, 1.5);
            this.feet.push(foot);
            this.body.add(foot);
        }
        this.ring = new THREE.Mesh(
            new THREE.RingGeometry(2.9, 3, 64),
            new THREE.MeshBasicMaterial({
                color: '#a9e6d3',
                transparent: true,
                opacity: 0.18,
                side: THREE.DoubleSide,
                depthWrite: false,
            }),
        );
        this.ring.rotation.x = -Math.PI / 2;
        this.ring.position.y = 0.04;
        this.group.add(this.body, this.ring);
        scene.add(this.group, this.surface);
        const floor = new THREE.Mesh(
            new THREE.CylinderGeometry(5.8, 4.5, 0.5, 32),
            new THREE.MeshStandardMaterial({ color: '#214a4d' }),
        );
        floor.position.set(8, -0.25, -1);
        this.surface.add(floor);
        const bridge = new THREE.Mesh(
            new THREE.BoxGeometry(4.5, 0.12, 1.4),
            new THREE.MeshStandardMaterial({ color: '#428d86', emissive: '#245b57' }),
        );
        bridge.position.set(5.7, -0.06, 0);
        this.surface.add(bridge);
        this.hud.id = 'traveler-hint';
        document.body.append(this.hud);
        window.addEventListener(
            'keydown',
            (event) => {
                if (
                    !this.enabled ||
                    document.body.classList.contains('tonality-selecting') ||
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey ||
                    (event.target instanceof HTMLElement &&
                        ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName))
                )
                    return;
                const key = /^(Digit|Numpad)[0-9]$/.test(event.code)
                    ? event.code.at(-1)!
                    : event.key.toLowerCase();
                if (!'wasd'.includes(key) && key !== ' ' && !/^[0-9]$/.test(key)) return;
                if (key.length !== 1) return;
                event.preventDefault();
                event.stopImmediatePropagation();
                if ('wasd'.includes(key)) this.keys.add(key);
                else if (!event.repeat) this.trigger(key, event.shiftKey);
            },
            true,
        );
        window.addEventListener('keyup', (event) => this.keys.delete(event.key.toLowerCase()));
        window.addEventListener('blur', () => {
            this.keys.clear();
            this.turn = undefined;
        });
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.keys.clear();
        });
        canvas.addEventListener('pointerdown', (event) => {
            if (this.enabled && event.button === 0)
                this.turn = { x: event.clientX, y: event.clientY };
        });
        canvas.addEventListener('pointermove', (event) => {
            if (!this.turn) return;
            if (!this.busy()) {
                this.yaw -= (event.clientX - this.turn.x) * 0.006;
                this.elevation = THREE.MathUtils.clamp(
                    this.elevation + (event.clientY - this.turn.y) * 0.004,
                    0.15,
                    1.2,
                );
            }
            this.turn = { x: event.clientX, y: event.clientY };
        });
        window.addEventListener('pointerup', () => (this.turn = undefined));
        canvas.addEventListener('pointercancel', () => (this.turn = undefined));
        canvas.addEventListener(
            'wheel',
            (event) => {
                if (this.enabled) {
                    event.preventDefault();
                    this.distance = THREE.MathUtils.clamp(
                        this.distance + event.deltaY * 0.01,
                        8,
                        24,
                    );
                }
            },
            { passive: false },
        );
    }
    reset() {
        this.position.set(0, 0, 2);
        this.normal.set(0, 1, 0);
        this.forward.set(0, 0, -1);
        this.sphere = false;
        this.keys.clear();
        this.yaw = 0;
    }
    distanceTo(position: THREE.Vector3) {
        return triggerDistance(
            this.position.toArray(),
            position.toArray(),
            this.sphere ? this.center.toArray() : undefined,
        );
    }
    private degree(object: Playable) {
        return [0, 2, 4, 5, 7, 9, 11].indexOf(object.note % 12) + 1;
    }
    private keyboardAvailable(object: Playable) {
        if (!this.sphere) return this.distanceTo(object.position) <= 3;
        const relative = this.position.clone().sub(this.center);
        return object.region === regionAt(relative.x, relative.z, relative.y);
    }
    private trigger(key: string, seventh = false) {
        const eligible = this.objects.filter((object) =>
            key === ' ' ? this.distanceTo(object.position) <= 0.9 : this.keyboardAvailable(object),
        );
        const object = eligible
            .filter((object) => key === ' ' || (object.slot ?? this.degree(object)) === Number(key))
            .sort((a, b) => this.distanceTo(a.position) - this.distanceTo(b.position))[0];
        if (object) {
            object.play(key === ' ' ? undefined : this.sphere ? seventh : undefined);
            this.energy = 1;
            this.noticeTime = 0;
        } else {
            this.noticeTime = 2;
            this.notice =
                key === ' '
                    ? '走到晶体正下方，再按空格。'
                    : this.sphere
                      ? '切换到调式探索后，用 1–0 演奏当前区域和弦。'
                      : '对应音符不在附近，靠近发光晶体。';
        }
    }
    update(
        dt: number,
        active: boolean,
        spherical: boolean,
        center: THREE.Vector3,
        growth: number,
        objects: Playable[],
        degree?: (object: Playable) => number,
    ) {
        this.enabled = active;
        this.group.visible = active;
        this.hud.hidden = !active;
        if (degree) this.degree = degree;
        this.objects = objects;
        this.center.copy(center);
        this.surface.children[0].visible = growth > 0.55;
        this.surface.children[0].scale.setScalar(
            Math.max(0.001, THREE.MathUtils.smoothstep(growth, 0.55, 1)),
        );
        this.surface.children[1].visible = growth >= 0.5;
        this.surface.visible = !spherical && active;
        if (!active) {
            this.keys.clear();
            this.labels.forEach((label) => (label.hidden = true));
            return;
        }
        if (spherical && !this.sphere) {
            this.position
                .copy(center)
                .add(new THREE.Vector3(0, 1, 1).normalize().multiplyScalar(10.12));
        }
        this.sphere = spherical;
        const oldNormal = this.normal.clone();
        if (spherical) this.normal.copy(this.position).sub(center).normalize();
        else this.normal.set(0, 1, 0);
        const transport = new THREE.Quaternion().setFromUnitVectors(oldNormal, this.normal);
        this.forward.applyQuaternion(transport).projectOnPlane(this.normal).normalize();
        const view = this.camera.position
            .clone()
            .sub(this.position)
            .projectOnPlane(this.normal)
            .normalize();
        const right = new THREE.Vector3().crossVectors(this.normal, view).normalize();
        const move = right
            .multiplyScalar(Number(this.keys.has('d')) - Number(this.keys.has('a')))
            .addScaledVector(view, Number(this.keys.has('s')) - Number(this.keys.has('w')));
        if (document.body.classList.contains('tonality-selecting')) {
            this.keys.clear();
            move.set(0, 0, 0);
        }
        const moving = move.lengthSq() > 0;
        if (moving) {
            move.normalize();
            const next = this.position.clone().addScaledVector(move, dt * 3.4);
            if (spherical) next.sub(center).normalize().multiplyScalar(10.12).add(center);
            if (spherical || walkable(next.x, next.z, growth)) this.position.copy(next);
            this.phase += dt * 9;
            const local = move
                .clone()
                .applyQuaternion(
                    new THREE.Quaternion().setFromUnitVectors(
                        this.normal,
                        new THREE.Vector3(0, 1, 0),
                    ),
                );
            this.body.rotation.y = Math.atan2(local.x, local.z);
        }
        this.group.position.lerp(this.position, 1 - Math.exp(-dt * 14));
        this.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.normal);
        this.feet.forEach(
            (foot, i) => (foot.position.z = moving ? Math.sin(this.phase + i * Math.PI) * 0.13 : 0),
        );
        this.energy *= Math.exp(-dt * 5);
        this.body.scale.setScalar(1 + this.energy * 0.12);
        const axis = this.forward.clone().applyAxisAngle(this.normal, this.yaw);
        const target = this.position.clone().addScaledVector(this.normal, 1.2);
        const eye = target
            .clone()
            .addScaledVector(axis, -Math.cos(this.elevation) * this.distance)
            .addScaledVector(this.normal, Math.sin(this.elevation) * this.distance);
        this.camera.position.lerp(eye, 1 - Math.exp(-dt * 4));
        this.camera.up.lerp(this.normal, 1 - Math.exp(-dt * 5)).normalize();
        this.camera.lookAt(target);
        while (this.labels.length < objects.length) {
            const label = document.createElement('div');
            label.className = 'label traveler-note';
            label.dataset.playerNote = String(this.labels.length);
            document.body.append(label);
            this.labels.push(label);
        }
        this.labels.forEach((label, i) => {
            const object = objects[i];
            label.hidden = !object;
            if (!object) return;
            const point = object.position.clone().project(this.camera);
            const distance = this.distanceTo(object.position);
            label.dataset.worldPosition = object.position.toArray().join(',');
            label.dataset.distance = distance.toFixed(3);
            const facing =
                !spherical ||
                object.position
                    .clone()
                    .sub(center)
                    .dot(this.camera.position.clone().sub(object.position)) > 0;
            label.hidden = point.z > 1 || !facing;
            label.style.left = `${((point.x + 1) * innerWidth) / 2}px`;
            label.style.top = `${((1 - point.y) * innerHeight) / 2 - 24}px`;
            label.style.opacity = this.keyboardAvailable(object) || distance <= 0.9 ? '1' : '0.35';
            label.textContent = `${distance <= 0.9 ? '空格 · ' : ''}${this.sphere && object.region === undefined ? '♪' : (object.slot ?? (this.degree(object) || '♪'))}`;
        });
        const underneath = objects.some((object) => this.distanceTo(object.position) <= 0.9);
        this.noticeTime = Math.max(0, this.noticeTime - dt);
        this.hud.textContent =
            this.noticeTime > 0
                ? this.notice
                : underneath
                  ? '空格：演奏头顶晶体 · WASD 移动'
                  : this.sphere
                    ? 'WASD 移动 · 1–0 三和弦 · Shift＋1–0 七和弦 · R 选择调性 · 空格演奏头顶晶体'
                    : 'WASD 移动 · 拖动环绕 · 1–7 演奏附近音符 · 空格演奏头顶晶体';
        this.canvas.dataset.cameraPosition = this.camera.position.toArray().join(',');
        this.canvas.dataset.playerPosition = this.position
            .toArray()
            .map((n) => n.toFixed(3))
            .join(',');
    }
}
