import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { energyMaterial } from '../materials/EnergyMaterial';

export type EntityKind = 'plant' | 'crystal' | 'orb' | 'creature';
export type Zone = 'forest' | 'crystal' | 'echo';
export type CreatureState = 'idle' | 'curious' | 'happy' | 'sleeping' | 'excited';
export interface DragData {
    distance: number;
    velocity: number;
}
export interface InteractiveObject {
    onHover(): void;
    onHoverEnd(): void;
    onClick(velocity?: number): void;
    onDrag?(data: DragData): void;
    update(dt: number, time: number, resonance: number, camera: THREE.Camera): void;
}

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const scratch = new THREE.Vector3();
const faceQuaternion = new THREE.Quaternion();
const darkStem = new THREE.MeshStandardMaterial({ color: '#193c3a', roughness: 0.9 });
const eyeWhite = new THREE.MeshBasicMaterial({ color: '#effdff' });
const eyeBlack = new THREE.MeshBasicMaterial({ color: '#09101e' });

// A small bank of deterministic phases keeps neighboring organisms out of sync.
function driftingNoise(t: number, phase: number): number {
    return (
        Math.sin(t * 0.61 + phase) * 0.47 +
        Math.sin(t * 0.97 + phase * 1.73) * 0.29 +
        Math.sin(t * 0.23 + phase * 3.19) * 0.24
    );
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const geometries = parts.map((part) => (part.index ? part.toNonIndexed() : part));
    const result = mergeGeometries(geometries, false);
    // All builders below supply position, normal and uv attributes consistently.
    if (!result) throw new Error('Unable to merge procedural entity geometry.');
    for (const geometry of geometries) geometry.dispose();
    for (const part of parts) if (!geometries.includes(part)) part.dispose();
    return result;
}

export class Entity implements InteractiveObject {
    readonly group = new THREE.Group();
    readonly meshes: THREE.Object3D[] = [];
    readonly basePosition: THREE.Vector3;
    readonly color: THREE.Color;
    readonly material: THREE.ShaderMaterial;
    pulse = 0;
    memory = 0;
    hovered = false;
    active = false;
    state: CreatureState = 'idle';

    private readonly content = new THREE.Group();
    private readonly face = new THREE.Group();
    private readonly phase: number;
    private readonly baseColor: THREE.Color;
    private readonly hsl = { h: 0, s: 0, l: 0 };
    private currentTime = 0;
    private lastActivity = 0;
    private lastClick = -10;
    private clickChain = 0;
    private spring = 0;
    private springVelocity = 0;
    private drag = 0;
    private targetDrag = 0;
    private growth = 1;
    private proximity = 0;
    private ring?: THREE.Mesh;

    constructor(
        readonly kind: EntityKind,
        readonly index: number,
        position: THREE.Vector3,
        readonly size: number,
        color: THREE.ColorRepresentation,
        readonly zone: Zone,
    ) {
        this.basePosition = position.clone();
        this.color = new THREE.Color(color);
        this.baseColor = this.color.clone();
        this.baseColor.getHSL(this.hsl);
        this.phase = index * 2.39996 + (kind === 'plant' ? 1 : kind === 'orb' ? 3 : 0);
        this.material = energyMaterial(color, this.phase);
        if (kind === 'crystal') {
            this.material.transparent = true;
            this.material.uniforms.uOpacity.value = 0.86;
        }
        this.group.position.copy(position);
        this.group.quaternion.setFromUnitVectors(UP, position.clone().normalize());
        this.group.scale.setScalar(size);
        this.group.add(this.content);
        this.group.userData.entity = this;
        this.group.name = this.id;
        if (kind === 'plant') this.buildPlant();
        if (kind === 'crystal') this.buildCrystal();
        if (kind === 'orb') this.buildOrb();
        if (kind === 'creature') this.buildCreature();
        this.growth = kind === 'plant' ? 0.52 : 1;
    }

    get id(): string {
        return `${this.kind}-${this.index}`;
    }

    private addMesh(
        geometry: THREE.BufferGeometry,
        material: THREE.Material,
        parent = this.content,
    ): THREE.Mesh {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.userData.entity = this;
        parent.add(mesh);
        this.meshes.push(mesh);
        return mesh;
    }

    private buildPlant(): void {
        const stems: THREE.BufferGeometry[] = [];
        const petals: THREE.BufferGeometry[] = [];
        const centers: THREE.BufferGeometry[] = [];
        // Three asymmetric buds form one organism, rather than independent cloned flowers.
        for (let b = 0; b < 3; b++) {
            const angle = b * 2.4 + this.phase;
            const x = b === 0 ? 0 : Math.cos(angle) * 0.4;
            const z = b === 0 ? 0 : Math.sin(angle) * 0.4;
            const height = b === 0 ? 1.65 : 1.0 + b * 0.13;
            const stem = new THREE.CylinderGeometry(0.026, 0.06, height, 5);
            stem.translate(x * 0.5, height * 0.5, z * 0.5);
            stems.push(stem);
            for (let p = 0; p < 5; p++) {
                const a = (p * Math.PI * 2) / 5 + angle;
                const petal = new THREE.SphereGeometry(1, 10, 7);
                petal.scale(0.14, 0.085, 0.36);
                petal.rotateX(-0.28);
                petal.translate(0, 0, 0.23);
                petal.rotateY(a);
                petal.translate(x * 0.5, height, z * 0.5);
                petals.push(petal);
            }
            const center = new THREE.SphereGeometry(0.13, 10, 7);
            center.translate(x * 0.5, height + 0.035, z * 0.5);
            centers.push(center);
            for (let side = -1; side <= 1; side += 2) {
                const leaf = new THREE.SphereGeometry(1, 8, 6);
                leaf.scale(0.1, 0.32, 0.065);
                leaf.rotateZ(side * 0.7);
                leaf.translate(x * 0.5 + side * 0.18, height * 0.5, z * 0.5);
                petals.push(leaf);
            }
        }
        this.addMesh(merged(stems), darkStem);
        this.addMesh(merged(petals), this.material);
        this.addMesh(merged(centers), this.material);
    }

    private buildCrystal(): void {
        const pieces: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 4; i++) {
            const height = i === 0 ? 2.25 : 0.85 + i * 0.17;
            const radius = i === 0 ? 0.42 : 0.2;
            const geometry = new THREE.CylinderGeometry(0, radius, height, 5, 1);
            geometry.translate(0, height * 0.5, 0);
            if (i > 0) {
                geometry.rotateZ(0.21 + i * 0.07);
                geometry.rotateY(i * 2.399 + this.phase);
                geometry.translate(Math.cos(i * 2.399) * 0.32, 0, Math.sin(i * 2.399) * 0.32);
            }
            pieces.push(geometry);
        }
        this.addMesh(merged(pieces), this.material);
        const foot = new THREE.CylinderGeometry(0.58, 0.7, 0.1, 7);
        foot.translate(0, 0.015, 0);
        this.addMesh(foot, darkStem);
    }

    private buildOrb(): void {
        const sphere = this.addMesh(new THREE.SphereGeometry(0.45, 24, 16), this.material);
        sphere.position.y = 0.65;
        const rings: THREE.BufferGeometry[] = [];
        for (let i = 0; i < 2; i++) {
            const ring = new THREE.TorusGeometry(0.74 + i * 0.09, 0.014, 5, 48);
            ring.rotateX(0.55 + i * 1.1);
            ring.rotateY(0.35 + i * 0.9);
            rings.push(ring);
        }
        this.ring = this.addMesh(merged(rings), this.material);
        this.ring.position.y = 0.65;
    }

    private buildCreature(): void {
        const body = new THREE.SphereGeometry(0.62, 28, 20);
        body.scale(1, 1.12, 0.92);
        body.translate(0, 0.7, 0);
        this.addMesh(body, this.material);
        this.content.add(this.face);
        this.face.position.y = 0.76;
        const whites: THREE.BufferGeometry[] = [];
        const pupils: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const white = new THREE.SphereGeometry(0.14, 12, 10);
            white.scale(0.85, 1.1, 0.55);
            white.translate(side * 0.22, 0, 0.51);
            whites.push(white);
            const pupil = new THREE.SphereGeometry(0.069, 10, 8);
            pupil.scale(0.82, 1, 0.6);
            pupil.translate(side * 0.22, 0.01, 0.587);
            pupils.push(pupil);
        }
        this.addMesh(merged(whites), eyeWhite, this.face);
        this.addMesh(merged(pupils), eyeBlack, this.face);
        // Small luminous ears retain the simple blob silhouette.
        const ears: THREE.BufferGeometry[] = [];
        for (const side of [-1, 1]) {
            const ear = new THREE.SphereGeometry(0.17, 10, 8);
            ear.scale(0.6, 1.55, 0.8);
            ear.rotateZ(-side * 0.35);
            ear.translate(side * 0.38, 1.27, 0);
            ears.push(ear);
        }
        this.addMesh(merged(ears), this.material);
    }

    onHover(): void {
        this.hovered = true;
        this.lastActivity = this.currentTime;
        if (this.state !== 'excited' && this.state !== 'happy') this.state = 'curious';
    }

    onHoverEnd(): void {
        this.hovered = false;
        this.targetDrag = 0;
    }

    onClick(velocity = 0.7): void {
        const strength = THREE.MathUtils.clamp(velocity, 0.15, 1);
        this.clickChain = this.currentTime - this.lastClick < 0.85 ? this.clickChain + 1 : 1;
        this.lastClick = this.currentTime;
        this.lastActivity = this.currentTime;
        this.state = this.clickChain >= 3 ? 'excited' : 'happy';
        this.pulse = Math.min(1.5, 0.65 + strength * 0.55);
        this.springVelocity -= 4 + strength * 3;
        this.memory = Math.min(1, this.memory + 0.08);
    }

    onDrag(data: DragData): void {
        this.lastActivity = this.currentTime;
        this.targetDrag = THREE.MathUtils.clamp(data.distance, -1.2, 1.2);
        this.pulse = Math.max(this.pulse, Math.min(0.8, 0.12 + Math.abs(data.velocity) * 0.25));
        this.state = Math.abs(data.velocity) > 0.6 ? 'excited' : 'curious';
    }

    update(dt: number, time: number, resonance: number, camera: THREE.Camera): void {
        this.currentTime = time;
        const delta = Math.min(0.04, Math.max(0, dt));
        const damp = 1 - Math.exp(-delta * 5);
        const idleTime = time - this.lastActivity;
        if (idleTime > 26 && !this.hovered && !this.active) this.state = 'sleeping';
        else if (idleTime > 2.6 && !this.hovered) this.state = 'idle';
        else if (this.hovered && idleTime > 2.6) this.state = 'curious';
        const distance = camera.position.distanceTo(this.basePosition);
        const near = THREE.MathUtils.clamp((18 - distance) / 9, 0, 1);
        if (
            this.kind === 'creature' &&
            near > 0.15 &&
            (this.state === 'idle' || this.state === 'sleeping')
        ) {
            this.state = 'curious';
            this.lastActivity = time;
        }
        this.proximity += (near - this.proximity) * damp;
        this.drag += (this.targetDrag - this.drag) * damp;
        this.targetDrag *= Math.exp(-delta * 2.5);
        // Semi-implicit damped spring: impact compresses, overshoot stretches, then settles.
        this.springVelocity += (-48 * this.spring - 7.6 * this.springVelocity) * delta;
        this.spring += this.springVelocity * delta;
        this.spring = THREE.MathUtils.clamp(this.spring, -0.38, 0.5);
        this.pulse *= Math.exp(-delta * 3.6);
        const sleepy = this.state === 'sleeping';
        const breath = driftingNoise(time * (sleepy ? 0.45 : 1), this.phase);
        const targetGrowth =
            this.kind === 'plant'
                ? 0.52 + this.memory * 0.32 + resonance * 0.2 + this.proximity * 0.12
                : 1 + this.memory * 0.04;
        this.growth += (targetGrowth - this.growth) * damp;
        const stretch = this.spring + this.drag * 0.24;
        const hoverScale = this.hovered ? 1.055 : 1;
        const bodyScale = this.growth * hoverScale;
        this.content.scale.set(
            bodyScale * (1 - stretch * 0.47 + breath * 0.012),
            bodyScale * (1 + stretch + breath * 0.025),
            bodyScale * (1 - stretch * 0.47 + breath * 0.012),
        );
        this.content.rotation.z =
            driftingNoise(time * 0.7, this.phase + 2) * 0.025 + this.drag * 0.12;
        this.content.position.y = Math.max(0, this.spring) * 0.3;
        this.group.position.copy(this.basePosition);
        if (this.kind === 'orb') {
            const lift = 0.15 * breath + (this.active ? 0.08 : 0);
            this.group.position.addScaledVector(this.basePosition.clone().normalize(), lift);
            if (this.ring) {
                this.ring.rotation.y = time * (0.12 + resonance * 0.08) + this.phase;
                this.ring.rotation.z = breath * 0.2;
                this.ring.scale.setScalar(1 + this.pulse * 0.2);
            }
        }
        if (this.kind === 'crystal') this.content.rotation.y = breath * 0.045;
        if (this.kind === 'creature') {
            if (this.state === 'excited')
                this.content.position.y += Math.abs(driftingNoise(time * 7, this.phase)) * 0.17;
            this.group.updateWorldMatrix(true, false);
            scratch.copy(camera.position);
            this.group.worldToLocal(scratch);
            scratch.sub(this.face.position).normalize();
            faceQuaternion.setFromUnitVectors(FORWARD, scratch);
            this.face.quaternion.slerp(faceQuaternion, damp * 0.7);
            const blink = Math.sin(time * 1.17 + this.phase) > 0.995;
            this.face.scale.y = sleepy ? 0.2 : blink ? 0.12 : 1;
        }
        const activity = this.hovered ? 0.24 : this.proximity * 0.09;
        this.material.uniforms.uTime.value = time;
        this.material.uniforms.uEnergy.value =
            0.12 +
            resonance * 0.9 +
            this.memory * 0.35 +
            activity +
            (this.active ? 0.3 : 0) -
            (sleepy ? 0.08 : 0);
        this.material.uniforms.uInteraction.value = this.pulse + Math.abs(this.drag) * 0.25;
        this.color.setHSL(
            this.hsl.h + resonance * 0.018,
            Math.min(1, this.hsl.s + resonance * 0.08),
            this.hsl.l,
        );
        (this.material.uniforms.uColor.value as THREE.Color).copy(this.color);
    }

    worldPosition(): THREE.Vector3 {
        this.group.updateWorldMatrix(true, false);
        return this.group.localToWorld(new THREE.Vector3(0, this.kind === 'plant' ? 1.1 : 0.7, 0));
    }

    reset(): void {
        this.memory = 0;
        this.active = false;
        this.hovered = false;
        this.pulse = 0;
        this.state = 'idle';
        this.spring = 0;
        this.springVelocity = 0;
        this.drag = 0;
        this.targetDrag = 0;
        this.clickChain = 0;
        this.lastClick = -10;
        this.lastActivity = this.currentTime;
        this.growth = this.kind === 'plant' ? 0.52 : 1;
        this.group.position.copy(this.basePosition);
    }
}
