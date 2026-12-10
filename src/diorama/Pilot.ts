import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function figure() {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.27, 20),
        new THREE.MeshBasicMaterial({
            color: '#3d5141',
            transparent: true,
            opacity: 0.26,
            depthWrite: false,
        }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.022;
    shadow.scale.x = 1.22;
    group.add(shadow);
    const body = new THREE.Group();
    group.add(body);
    const parts: THREE.BufferGeometry[] = [];
    function add(
        g: THREE.BufferGeometry,
        color: string,
        x: number,
        y: number,
        z: number,
        sx = 1,
        sy = 1,
        sz = 1,
    ) {
        const geometry = g.index ? g.toNonIndexed() : g;
        geometry.scale(sx, sy, sz);
        geometry.translate(x, y, z);
        const c = new THREE.Color(color),
            v = new Float32Array(geometry.attributes.position.count * 3);
        for (let i = 0; i < v.length; i += 3) c.toArray(v, i);
        geometry.setAttribute('color', new THREE.BufferAttribute(v, 3));
        parts.push(geometry);
    }
    const cloak = new THREE.LatheGeometry(
        [
            [0.23, 0.14],
            [0.27, 0.2],
            [0.2, 0.49],
            [0.15, 0.62],
            [0.085, 0.68],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        12,
    );
    add(cloak, '#d79760', 0, 0, 0);
    add(new THREE.SphereGeometry(0.174, 14, 9), '#c78346', 0, 0.72, -0.018, 1, 1.1, 1.05);
    add(new THREE.SphereGeometry(0.12, 12, 8), '#594c3d', 0, 0.72, 0.091, 0.92, 0.96, 0.67);
    add(new THREE.SphereGeometry(0.15, 12, 7), '#35716b', 0, 0.579, -0.017, 1.24, 0.34, 1.21);
    add(new THREE.BoxGeometry(0.09, 0.2, 0.065), '#35716b', 0.115, 0.5, 0.128);
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, skin);
    mesh.castShadow = true;
    body.add(mesh);
    parts.forEach((g) => g.dispose());
    const boots = [-0.1, 0.1].map((x) => {
        const boot = new THREE.Mesh(
            new THREE.SphereGeometry(0.09, 8, 6),
            new THREE.MeshStandardMaterial({ color: '#473e32', roughness: 1 }),
        );
        boot.scale.set(0.74, 0.8, 1.14);
        boot.position.set(x, 0.088, 0.01);
        body.add(boot);
        return boot;
    });
    return { group, body, boots };
}

export class Pilot {
    readonly avatar = figure();
    readonly position = new THREE.Vector3(0, 0, 1.05);
    private velocity = new THREE.Vector2();
    private keys = new Set<string>();
    private yaw = 0.23;
    private elevation = 0.66;
    private zoom = 0;
    private zoomTarget = 0;
    private revealUntil = 0;
    private down?: {
        id: number;
        x: number;
        y: number;
        lastX: number;
        lastY: number;
        drag: boolean;
    };
    private stride = 0;
    private impulse = 0;
    private anticipation = 0;
    private anticipationUntil = 0;
    private look = new THREE.Vector3();
    private desiredEye = new THREE.Vector3();
    private desiredLook = new THREE.Vector3();
    private direction = new THREE.Vector2();
    private facing = 0;
    private yawView = this.yaw;
    private initialized = false;
    overviewScale = 1;
    enabled = false;
    paused = false;
    onTravel?: (x: number, y: number) => void;

    constructor(
        private canvas: HTMLCanvasElement,
        private camera: THREE.PerspectiveCamera,
        scene: THREE.Scene,
    ) {
        scene.add(this.avatar.group);
        window.addEventListener('keydown', (e) => {
            if (!this.enabled || this.paused || e.metaKey || e.ctrlKey || e.altKey) return;
            if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
                if (this.revealUntil) {
                    this.zoomTarget = 0;
                    this.revealUntil = 0;
                }
                this.keys.add(e.code);
                e.preventDefault();
            }
        });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.clear());
        canvas.addEventListener('pointerdown', (e) => {
            if (!this.enabled || this.paused || e.button !== 0) return;
            this.down = {
                id: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                lastX: e.clientX,
                lastY: e.clientY,
                drag: false,
            };
            canvas.setPointerCapture(e.pointerId);
        });
        canvas.addEventListener('pointermove', (e) => {
            const p = this.down;
            if (!p || p.id !== e.pointerId) return;
            if (!p.drag && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 5) p.drag = true;
            if (p.drag) {
                this.yaw -= (e.clientX - p.lastX) * 0.006;
                this.elevation = THREE.MathUtils.clamp(
                    this.elevation + (e.clientY - p.lastY) * 0.004,
                    0.31,
                    1.12,
                );
                p.lastX = e.clientX;
                p.lastY = e.clientY;
                canvas.style.cursor = 'grabbing';
            }
        });
        canvas.addEventListener('pointerup', (e) => {
            const p = this.down;
            this.down = undefined;
            canvas.style.cursor = '';
            if (
                p &&
                !p.drag &&
                p.id === e.pointerId &&
                this.tiny &&
                Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 5
            )
                this.onTravel?.(e.clientX, e.clientY);
        });
        canvas.addEventListener('lostpointercapture', () => {
            this.down = undefined;
            canvas.style.cursor = '';
        });
        canvas.addEventListener(
            'wheel',
            (e) => {
                if (!this.enabled || this.paused) return;
                e.preventDefault();
                this.revealUntil = 0;
                const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
                this.zoomTarget = THREE.MathUtils.clamp(
                    this.zoomTarget + e.deltaY * units * 0.00115,
                    0,
                    1,
                );
            },
            { passive: false },
        );
    }
    get heading() {
        return this.yawView;
    }
    get tiny() {
        return this.zoom > 0.76;
    }
    get overview() {
        return this.zoom;
    }
    clear() {
        this.keys.clear();
        this.velocity.set(0, 0);
        this.cancelPreparation();
    }
    prepare(wait: number) {
        this.anticipation = 1;
        this.anticipationUntil = Math.max(this.anticipationUntil, performance.now() / 1000 + wait);
    }
    cancelPreparation() {
        this.anticipation = 0;
        this.anticipationUntil = 0;
    }
    resonate() {
        this.impulse = 1;
    }
    warp(x: number, z: number, entranceBearing?: number) {
        this.revealUntil = 0;
        this.position.set(x, 0, z);
        if (entranceBearing !== undefined) this.yaw = this.yawView = entranceBearing;
        this.clear();
        this.zoomTarget = 0;
        this.zoom = 0;
        this.initialized = false;
    }
    reveal() {
        this.revealUntil = performance.now() / 1000 + 5;
        this.zoomTarget = 1;
    }
    step(dt: number, time: number, walk: (x: number, z: number) => boolean) {
        if (this.revealUntil && time >= this.revealUntil) {
            this.revealUntil = 0;
            this.zoomTarget = 0;
        }
        this.zoom = THREE.MathUtils.damp(this.zoom, this.zoomTarget, 4.7, dt);
        this.yawView = THREE.MathUtils.damp(this.yawView, this.yaw, 12, dt);
        const yaw = this.yawView;
        const h = Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA'));
        const v = Number(this.keys.has('KeyS')) - Number(this.keys.has('KeyW'));
        this.direction.set(
            h * Math.cos(yaw) + v * Math.sin(yaw),
            -h * Math.sin(yaw) + v * Math.cos(yaw),
        );
        if (this.enabled && !this.paused) this.direction.normalize().multiplyScalar(3.8);
        else this.direction.set(0, 0);
        this.velocity.lerp(
            this.direction,
            1 - Math.exp(-dt * (this.direction.lengthSq() ? 11 : 16)),
        );
        const mx = this.velocity.x * dt,
            mz = this.velocity.y * dt;
        if (walk(this.position.x + mx, this.position.z + mz)) {
            this.position.x += mx;
            this.position.z += mz;
        } else {
            if (walk(this.position.x + mx, this.position.z)) this.position.x += mx;
            if (walk(this.position.x, this.position.z + mz)) this.position.z += mz;
        }
        const speed = this.velocity.length();
        this.stride += speed * dt * 5;
        this.impulse = THREE.MathUtils.damp(this.impulse, 0, 5, dt);
        this.anticipation = THREE.MathUtils.damp(
            this.anticipation,
            time < this.anticipationUntil ? 0.45 : 0,
            9,
            dt,
        );
        if (speed > 0.1) {
            const target = Math.atan2(this.velocity.x, this.velocity.y);
            this.facing +=
                Math.atan2(Math.sin(target - this.facing), Math.cos(target - this.facing)) *
                (1 - Math.exp(-14 * dt));
        }
        const { group, body, boots } = this.avatar;
        group.position.copy(this.position);
        group.rotation.y = this.facing;
        body.position.y =
            Math.abs(Math.sin(this.stride)) * 0.045 * Math.min(1, speed) + this.impulse * 0.045;
        body.rotation.x = -0.12 * this.anticipation;
        body.scale.set(
            1 + this.impulse * 0.045,
            1 - 0.06 * this.impulse - 0.065 * this.anticipation + Math.sin(time * 1.8) * 0.006,
            1,
        );
        boots.forEach(
            (b, i) =>
                (b.position.z =
                    0.025 + Math.sin(this.stride + i * Math.PI) * 0.075 * Math.min(1, speed)),
        );
        const t = THREE.MathUtils.smoothstep(this.zoom, 0, 1);
        const aspect = this.camera.aspect;
        const span = Math.max(1, 1.5 / aspect);
        const dist = (this.enabled ? 11.8 + (41.1 * this.overviewScale - 11.8) * t : 13.6) * span;
        const globeElevation = THREE.MathUtils.clamp(
            0.66 + (this.elevation - 0.59) * 0.65,
            0.5,
            0.97,
        );
        const elevation = this.enabled
            ? this.elevation + (globeElevation - this.elevation) * t
            : 0.43;
        this.desiredLook.set(
            this.position.x * (1 - t),
            0.62 - 4.55 * t * this.overviewScale,
            this.position.z * (1 - t),
        );
        if (!this.enabled) {
            const offset = aspect > 1.12 ? -3.25 : 0;
            this.desiredLook.set(
                Math.cos(yaw) * offset,
                aspect > 1.12 ? -0.24 : 0.9,
                -Math.sin(yaw) * offset,
            );
        }
        this.desiredEye
            .set(
                Math.sin(yaw) * Math.cos(elevation) * dist,
                Math.sin(elevation) * dist,
                Math.cos(yaw) * Math.cos(elevation) * dist,
            )
            .add(this.desiredLook);
        const damping = this.initialized ? 1 - Math.exp(-5 * dt) : 1;
        this.initialized = true;
        this.look.lerp(this.desiredLook, damping);
        this.camera.position.lerp(this.desiredEye, damping);
        this.camera.lookAt(this.look);
        this.camera.updateMatrixWorld();
    }
}
