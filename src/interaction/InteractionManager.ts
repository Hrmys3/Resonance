import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Entity } from '../entities/Entity';
export interface InteractionData {
    velocity: number;
    distance: number;
    continuous: boolean;
}
export class InteractionManager {
    private ray = new THREE.Raycaster();
    private pointer = new THREE.Vector2(9, 9);
    private hovered: Entity | null = null;
    private dragged: Entity | null = null;
    private origin = new THREE.Vector2();
    private previous = new THREE.Vector2();
    private lastTime = 0;
    private lastNote = 0;
    private moved = false;
    enabled = false;
    pointerOffset = new THREE.Vector2();
    constructor(
        private canvas: HTMLCanvasElement,
        private camera: THREE.Camera,
        private controls: OrbitControls,
        private entities: Entity[],
        private planet: THREE.Object3D,
        private onTouch: (entity: Entity, data: InteractionData) => void,
    ) {
        canvas.addEventListener('pointermove', this.move);
        canvas.addEventListener('pointerdown', this.down);
        canvas.addEventListener('pointerup', this.up);
        canvas.addEventListener('pointercancel', this.up);
        canvas.addEventListener('lostpointercapture', this.up);
        canvas.addEventListener('pointerleave', () => {
            if (!this.dragged) {
                this.pointer.set(9, 9);
                this.setHover(null);
            }
        });
        window.addEventListener('blur', this.up);
        window.addEventListener('keydown', this.key);
    }
    private setPointer(e: PointerEvent) {
        const r = this.canvas.getBoundingClientRect();
        this.pointer.set(
            ((e.clientX - r.left) / r.width) * 2 - 1,
            (-(e.clientY - r.top) / r.height) * 2 + 1,
        );
        this.pointerOffset.copy(this.pointer);
    }
    private pick(): Entity | null {
        this.ray.setFromCamera(this.pointer, this.camera);
        const hits = this.ray.intersectObjects(
            [this.planet, ...this.entities.flatMap((e) => e.meshes)],
            true,
        );
        for (const hit of hits) {
            if (hit.object === this.planet) return null;
            let obj: THREE.Object3D | null = hit.object;
            while (obj) {
                if (obj.userData.entity) return obj.userData.entity as Entity;
                obj = obj.parent;
            }
        }
        return null;
    }
    private setHover(entity: Entity | null) {
        if (entity === this.hovered) return;
        this.hovered?.onHoverEnd();
        this.hovered = entity;
        entity?.onHover();
        this.canvas.classList.toggle('is-touchable', !!entity);
    }
    update() {
        if (this.enabled && !this.dragged) this.setHover(this.pick());
    }
    private move = (e: PointerEvent) => {
        this.setPointer(e);
        if (!this.enabled) return;
        const now = performance.now();
        if (this.dragged) {
            const distance = (this.origin.y - e.clientY) / 180;
            const velocity = Math.min(
                1,
                Math.hypot(e.clientX - this.previous.x, e.clientY - this.previous.y) /
                    Math.max(8, now - this.lastTime),
            );
            this.moved ||= Math.abs(distance) > 0.025;
            this.dragged.onDrag({ distance, velocity });
            if (this.moved && now - this.lastNote > 135) {
                this.onTouch(this.dragged, {
                    distance,
                    velocity: Math.max(0.25, velocity),
                    continuous: true,
                });
                this.lastNote = now;
            }
        }
        this.previous.set(e.clientX, e.clientY);
        this.lastTime = now;
    };
    private down = (e: PointerEvent) => {
        if (!this.enabled || e.button !== 0) return;
        this.setPointer(e);
        const target = this.pick();
        if (target) {
            this.controls.enabled = false;
            this.dragged = target;
            this.origin.set(e.clientX, e.clientY);
            this.previous.copy(this.origin);
            this.lastTime = performance.now();
            this.lastNote = this.lastTime;
            this.moved = false;
            this.canvas.setPointerCapture(e.pointerId);
            this.onTouch(target, {
                velocity: 0.6 + Math.min(0.4, e.pressure),
                distance: 0,
                continuous: false,
            });
        }
    };
    private up = () => {
        if (this.dragged) this.dragged.onDrag({ distance: 0, velocity: 0 });
        this.dragged = null;
        this.controls.enabled = this.enabled;
    };
    private key = (e: KeyboardEvent) => {
        if (
            !this.enabled ||
            e.repeat ||
            e.ctrlKey ||
            e.metaKey ||
            e.altKey ||
            (e.target instanceof HTMLElement &&
                /INPUT|BUTTON|SELECT|TEXTAREA/.test(e.target.tagName))
        )
            return;
        if (/^[1-5]$/.test(e.key) || e.code === 'Space') {
            e.preventDefault();
            const candidates = this.entities
                .filter((entity) => {
                    const p = entity.worldPosition().project(this.camera);
                    return (
                        Math.abs(p.x) < 0.9 &&
                        Math.abs(p.y) < 0.9 &&
                        entity.worldPosition().dot(this.camera.position) > 0
                    );
                })
                .sort(
                    (a, b) =>
                        a.worldPosition().distanceToSquared(this.camera.position) -
                        b.worldPosition().distanceToSquared(this.camera.position),
                );
            const entity =
                e.code === 'Space'
                    ? this.hovered || candidates[0]
                    : candidates[(Number(e.key) - 1) % Math.max(1, candidates.length)];
            if (entity) this.onTouch(entity, { velocity: 0.7, distance: 0, continuous: false });
        }
        if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) {
            e.preventDefault();
            this.camera.position.applyAxisAngle(
                new THREE.Vector3(0, 1, 0),
                ['ArrowLeft', 'a'].includes(e.key) ? -0.13 : 0.13,
            );
        }
        if (['ArrowUp', 'ArrowDown', 'w', 's'].includes(e.key)) {
            e.preventDefault();
            const d =
                this.camera.position.length() *
                (e.key === 'ArrowUp' || e.key === 'w' ? 0.94 : 1.06);
            this.camera.position.setLength(
                THREE.MathUtils.clamp(d, this.controls.minDistance, this.controls.maxDistance),
            );
        }
    };
    reset() {
        this.up();
        this.setHover(null);
    }
}
