import * as THREE from 'three';
import { WorldGrowthSystem } from '../systems/WorldGrowthSystem';
import { Entity } from '../entities/Entity';
import { MusicalObject } from '../entities/MusicalObject';
import { AudioManager } from '../audio/AudioManager';

export class GrowingRegion {
    readonly musical: MusicalObject;
    private terrain: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
    private bridge: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
    private motes: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
    private origins = new Float32Array(180 * 3);
    private positions = new Float32Array(180 * 3);
    constructor(
        scene: THREE.Scene,
        private growth: WorldGrowthSystem,
        audio: AudioManager,
    ) {
        this.terrain = new THREE.Mesh(
            new THREE.CylinderGeometry(3.4, 1.7, 1.6, 7),
            new THREE.MeshStandardMaterial({
                color: '#214a4d',
                flatShading: true,
                transparent: true,
                opacity: 0,
                emissive: '#194741',
                emissiveIntensity: 0.2,
            }),
        );
        this.terrain.position.set(8, -4, 0);
        this.terrain.scale.setScalar(0.001);
        scene.add(this.terrain);
        this.bridge = new THREE.Line(
            new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(4, 0.1, 0),
                new THREE.Vector3(4, 0.1, 0),
            ]),
            new THREE.LineBasicMaterial({ color: '#a1e0cf', transparent: true, opacity: 0 }),
        );
        scene.add(this.bridge);
        const entity = new Entity(
            'crystal',
            10,
            new THREE.Vector3(8, 0.2, 0),
            0.7,
            '#90ddcb',
            'crystal',
        );
        entity.group.quaternion.identity();
        entity.group.scale.setScalar(0.001);
        this.musical = new MusicalObject(entity, 72, audio);
        scene.add(entity.group);
        for (let i = 0; i < 180; i++) {
            const angle = i * 2.39996;
            this.origins.set(
                [
                    Math.cos(angle) * (4 + (i % 4)),
                    1 + (i % 13) * 0.4,
                    Math.sin(angle) * (4 + (i % 4)),
                ],
                i * 3,
            );
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.motes = new THREE.Points(
            geometry,
            new THREE.PointsMaterial({
                color: '#b2ecdc',
                size: 0.055,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        this.motes.frustumCulled = false;
        scene.add(this.motes);
    }
    get interactive() {
        return this.growth.progress > 0.5;
    }
    update(dt: number, time: number, camera: THREE.Camera) {
        const p = this.growth.progress;
        const rise = THREE.MathUtils.smoothstep(p, 0.12, 1);
        this.terrain.scale.setScalar(Math.max(0.001, rise));
        this.terrain.position.y = -4 + rise * 3.1;
        this.terrain.material.opacity = THREE.MathUtils.smoothstep(p, 0.08, 0.4);
        const bridgeProgress = THREE.MathUtils.smoothstep(p, 0.02, 0.55);
        const positions = this.bridge.geometry.attributes.position as THREE.BufferAttribute;
        positions.setXYZ(1, 4 + bridgeProgress * 2, 0.1, 0);
        positions.needsUpdate = true;
        this.bridge.geometry.computeBoundingSphere();
        this.bridge.material.opacity = bridgeProgress * 0.8;
        this.musical.update(dt, time, camera);
        this.musical.object3D.scale.setScalar(
            Math.max(0.001, THREE.MathUtils.smoothstep(p, 0.35, 1) * 0.7),
        );
        for (let i = 0; i < 180; i++) {
            const j = i * 3;
            const gather = THREE.MathUtils.smoothstep(p, 0, 0.85);
            this.positions[j] = 8 + this.origins[j] * (1 - gather) + Math.cos(i) * gather * 2.5;
            this.positions[j + 1] = this.origins[j + 1] * (1 - gather) + Math.sin(time + i) * 0.08;
            this.positions[j + 2] = this.origins[j + 2] * (1 - gather) + Math.sin(i) * gather * 2.5;
        }
        this.motes.geometry.attributes.position.needsUpdate = true;
        this.motes.material.opacity = p > 0 ? Math.max(0, (1 - p) * 0.7) : 0;
    }
}
