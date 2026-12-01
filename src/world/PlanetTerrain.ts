import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** One draw call retains the 48 independently growing, touchable terrain patches. */
export class PlanetTerrain {
    readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
    private elapsed = { value: 0 };
    private pulses = new Float32Array(48);
    private colors: THREE.Color[] = [];

    constructor(center: THREE.Vector3) {
        const patches: THREE.BufferGeometry[] = [];
        for (let row = 0; row < 6; row++) {
            for (let column = 0; column < 8; column++) {
                const index = row * 8 + column;
                const geometry = new THREE.SphereGeometry(
                    9,
                    8,
                    6,
                    (column * Math.PI) / 4,
                    Math.PI / 4,
                    (row * Math.PI) / 6,
                    Math.PI / 6,
                );
                const count = geometry.attributes.position.count;
                const color = new THREE.Color().setHSL(
                    0.46 + row * 0.025 + column * 0.006,
                    0.35,
                    0.18 + (column % 3) * 0.025,
                );
                this.colors.push(color);
                const colors = new Float32Array(count * 3);
                for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
                geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
                geometry.setAttribute(
                    'aPatch',
                    new THREE.BufferAttribute(new Float32Array(count).fill(index), 1),
                );
                patches.push(geometry);
            }
        }
        const geometry = mergeGeometries(patches, false)!;
        patches.forEach((patch) => patch.dispose());
        geometry.computeBoundingSphere();
        const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
        material.customProgramCacheKey = () => 'resonance-terrain-growth-v1';
        material.onBeforeCompile = (shader) => {
            shader.uniforms.uTerrainTime = this.elapsed;
            shader.uniforms.uTerrainPulse = { value: this.pulses };
            shader.vertexShader =
                `
                attribute float aPatch;
                uniform float uTerrainTime;
                uniform float uTerrainPulse[48];
                varying float vTerrainPulse;
            ` + shader.vertexShader;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
                #include <begin_vertex>
                float row = floor(aPatch / 8.0);
                float offset = mod(aPatch, 8.0) * 0.06;
                float growth = smoothstep(1.0 + row * 1.5 + offset, 4.0 + row * 1.5 + offset, uTerrainTime);
                transformed *= max(0.001, growth);
                vTerrainPulse = uTerrainPulse[int(aPatch)];
            `,
            );
            shader.fragmentShader = 'varying float vTerrainPulse;\n' + shader.fragmentShader;
            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `
                outgoingLight += diffuseColor.rgb * (0.12 + vTerrainPulse);
                #include <opaque_fragment>
            `,
            );
        };
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.position.copy(center);
        this.mesh.visible = false;
    }

    update(dt: number, elapsed: number) {
        this.elapsed.value = elapsed;
        const decay = Math.exp(-2 * dt);
        for (let i = 0; i < this.pulses.length; i++) this.pulses[i] *= decay;
    }

    touch(hit: THREE.Intersection) {
        if (!hit.face) return undefined;
        const index = this.mesh.geometry.attributes.aPatch.getX(hit.face.a);
        this.pulses[index] = 1.38;
        return { index, color: this.colors[index] };
    }

    reset() {
        this.mesh.visible = false;
        this.elapsed.value = 0;
        this.pulses.fill(0);
    }
}
