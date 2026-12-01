import * as THREE from 'three';
import { MusicalObject } from '../entities/MusicalObject';
import { identifyChord, identifyInterval } from '../music/MusicTheory';
import { AudioManager } from '../audio/AudioManager';

export class HarmonyBuilder {
    readonly connections = [
        [0, 1],
        [1, 2],
        [2, 0],
    ] as const;
    readonly lines: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[];
    readonly surface: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
    readonly group = new THREE.Group();
    readonly color = new THREE.Color('#eac28d');
    private pulse = 0;

    constructor(
        readonly nodes: MusicalObject[],
        private audio: AudioManager,
    ) {
        if (nodes.length !== 3) throw new Error('HarmonyBuilder requires three notes.');
        this.lines = this.connections.map(() => {
            const geometry = new THREE.BufferGeometry().setFromPoints([
                new THREE.Vector3(),
                new THREE.Vector3(),
            ]);
            const line = new THREE.Line(
                geometry,
                new THREE.LineBasicMaterial({ color: this.color }),
            );
            this.group.add(line);
            return line;
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
        this.surface = new THREE.Mesh(
            geometry,
            new THREE.MeshBasicMaterial({
                color: this.color,
                transparent: true,
                opacity: 0.09,
                side: THREE.DoubleSide,
                depthWrite: false,
            }),
        );
        this.group.add(this.surface);
    }
    get chord() {
        return identifyChord(this.nodes.map((node) => node.note));
    }
    get intervals() {
        return this.connections.map(([a, b]) =>
            identifyInterval(this.nodes[a].note, this.nodes[b].note),
        );
    }
    play() {
        this.audio.playChord(
            this.nodes.map((node) => node.note),
            { positions: this.nodes.map((node) => node.position) },
        );
        this.nodes.forEach((node) => node.entity.onClick(0.65));
        this.pulse = 1;
    }
    update(dt: number) {
        const target = new THREE.Color(this.chord?.type === 'minor' ? '#bb9cec' : '#eac28d');
        this.color.lerp(target, 1 - Math.exp(-dt * 8));
        this.pulse *= Math.exp(-dt * 3);
        const points = this.nodes.map((node) => node.position);
        this.lines.forEach((line, index) => {
            const [a, b] = this.connections[index];
            const positions = line.geometry.attributes.position as THREE.BufferAttribute;
            positions.setXYZ(0, points[a].x, points[a].y, points[a].z);
            positions.setXYZ(1, points[b].x, points[b].y, points[b].z);
            positions.needsUpdate = true;
            line.geometry.computeBoundingSphere();
            line.material.color.copy(this.color).multiplyScalar(1 + this.pulse);
        });
        const positions = this.surface.geometry.attributes.position as THREE.BufferAttribute;
        points.forEach((p, i) => positions.setXYZ(i, p.x, p.y, p.z));
        positions.needsUpdate = true;
        this.surface.geometry.computeBoundingSphere();
        this.surface.material.color.copy(this.color);
        this.surface.material.opacity = 0.09 + this.pulse * 0.14;
        this.nodes.forEach((node) => node.entity.material.uniforms.uColor.value.copy(this.color));
    }
}
