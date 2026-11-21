import * as THREE from 'three';
export class PulseRings {
    private rings: {
        mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
        age: number;
        power: number;
    }[] = [];
    private next = 0;
    constructor(scene: THREE.Scene) {
        const geometry = new THREE.RingGeometry(0.97, 1, 64);
        for (let i = 0; i < 16; i++) {
            const mesh = new THREE.Mesh(
                geometry,
                new THREE.MeshBasicMaterial({
                    color: '#aaccff',
                    side: THREE.DoubleSide,
                    transparent: true,
                    opacity: 0,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending,
                }),
            );
            mesh.visible = false;
            scene.add(mesh);
            this.rings.push({ mesh, age: 5, power: 1 });
        }
    }
    emit(position: THREE.Vector3, color: THREE.Color, power = 1) {
        const r = this.rings[this.next++ % this.rings.length];
        r.age = 0;
        r.power = power;
        r.mesh.visible = true;
        r.mesh.position.copy(position);
        r.mesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            position.clone().normalize(),
        );
        r.mesh.material.color.copy(color);
        r.mesh.scale.setScalar(0.01);
        r.mesh.material.opacity = 0.6;
    }
    update(dt: number) {
        for (const r of this.rings) {
            if (!r.mesh.visible) continue;
            r.age += dt;
            const p = r.age / 2.4;
            r.mesh.scale.setScalar(0.2 + (1 - Math.pow(1 - Math.min(1, p), 3)) * 3.2 * r.power);
            r.mesh.material.opacity = 0.55 * Math.pow(1 - Math.min(1, p), 2);
            if (p >= 1) r.mesh.visible = false;
        }
    }
    reset() {
        for (const r of this.rings) r.mesh.visible = false;
    }
}
