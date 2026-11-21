import * as THREE from 'three';
const count = 2600;
export class ParticleSystem {
    readonly mesh: THREE.Points;
    private positions = new Float32Array(count * 3);
    private colors = new Float32Array(count * 3);
    private velocities = new Float32Array(count * 3);
    private life = new Float32Array(count);
    private cursor = 0;
    constructor(scene: THREE.Scene) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.mesh = new THREE.Points(
            geo,
            new THREE.PointsMaterial({
                size: 0.075,
                vertexColors: true,
                transparent: true,
                opacity: 0.9,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }),
        );
        this.mesh.frustumCulled = false;
        scene.add(this.mesh);
    }
    burst(position: THREE.Vector3, color: THREE.Color, n = 35, power = 1) {
        for (let k = 0; k < n; k++) {
            let i = this.cursor++ % count,
                j = i * 3;
            this.positions.set(position.toArray(), j);
            const d = new THREE.Vector3(
                Math.random() - 0.5,
                Math.random() - 0.5,
                Math.random() - 0.5,
            )
                .normalize()
                .multiplyScalar((0.4 + Math.random() * 1.5) * power)
                .addScaledVector(position.clone().normalize(), 0.6);
            this.velocities.set(d.toArray(), j);
            this.colors.set(color.toArray(), j);
            this.life[i] = 1.2 + Math.random();
        }
    }
    update(dt: number) {
        for (let i = 0; i < count; i++) {
            const j = i * 3;
            if (this.life[i] > 0) {
                this.life[i] -= dt;
                for (let k = 0; k < 3; k++) {
                    this.positions[j + k] += this.velocities[j + k] * dt;
                    this.velocities[j + k] *= Math.exp(-dt * 0.9);
                    this.colors[j + k] *= Math.exp(-dt * 1.7);
                }
            } else this.positions[j + 1] = -1000;
        }
        this.mesh.geometry.attributes.position.needsUpdate = true;
        this.mesh.geometry.attributes.color.needsUpdate = true;
    }
}
