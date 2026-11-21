import * as THREE from 'three';
import { atmosphereMaterial } from '../materials/EnergyMaterial';

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
function random(seed: number) {
    let state = seed >>> 0;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
function hash(x: number, y: number, z: number): number {
    const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
    return n - Math.floor(n);
}
function noise(x: number, y: number, z: number): number {
    const ix = Math.floor(x),
        iy = Math.floor(y),
        iz = Math.floor(z);
    let fx = x - ix,
        fy = y - iy,
        fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const a = THREE.MathUtils.lerp(hash(ix, iy, iz), hash(ix + 1, iy, iz), fx);
    const b = THREE.MathUtils.lerp(hash(ix, iy + 1, iz), hash(ix + 1, iy + 1, iz), fx);
    const c = THREE.MathUtils.lerp(hash(ix, iy, iz + 1), hash(ix + 1, iy, iz + 1), fx);
    const d = THREE.MathUtils.lerp(hash(ix, iy + 1, iz + 1), hash(ix + 1, iy + 1, iz + 1), fx);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, fy), THREE.MathUtils.lerp(c, d, fy), fz);
}
/** Shared deterministic terrain height: pass a direction (normalization is handled here). */
export function surfaceRadius(direction: THREE.Vector3): number {
    const len = direction.length() || 1;
    const x = direction.x / len,
        y = direction.y / len,
        z = direction.z / len;
    return (
        7.91 +
        noise(x * 2.5 + 10, y * 2.5 + 10, z * 2.5 + 10) * 0.55 +
        noise(x * 6.5 + 10, y * 6.5 + 10, z * 6.5 + 10) * 0.15
    );
}

const pointVertex = `
            attribute vec3 color;
            attribute float aScale;
            attribute float aPhase;
            uniform float uTime;
            uniform float uEnergy;
            uniform float uPulse;
            uniform float uPixelRatio;
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
                vec3 p = position;
                float radius = length(p);
                float nearField = 1.0 - step(22.0, radius);
                float drift = sin(uTime * .13 + aPhase) * .32 + sin(uTime * .071 + aPhase * 2.7) * .23;
                p += normalize(p) * drift * nearField * (.4 + uEnergy);
                float angle = uTime * .006 * nearField;
                p.xz = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * p.xz;
                vec4 mv = modelViewMatrix * vec4(p, 1.0);
                float breathing = .7 + sin(uTime * .45 + aPhase) * .2;
                vAlpha = mix(.65, (.16 + uEnergy * .65 + uPulse * .4) * breathing, nearField);
                vColor = color * (1.0 + uEnergy * .35 + uPulse * nearField);
                gl_PointSize = clamp(aScale * uPixelRatio * 110.0 / max(1.0, -mv.z), 1.0, 6.5 * uPixelRatio);
                gl_Position = projectionMatrix * mv;
            }
        `;
const pointFragment = `
            varying vec3 vColor;
            varying float vAlpha;
            void main() {
                float radius = length(gl_PointCoord - .5) * 2.0;
                if (radius > 1.0) discard;
                float glow = pow(1.0 - radius, 1.5);
                gl_FragColor = vec4(vColor, glow * vAlpha);
            }
        `;

export class Environment {
    readonly planet: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    private readonly atmosphere: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
    private readonly stars: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
    private readonly sparks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
    private readonly constellation: THREE.LineSegments<
        THREE.BufferGeometry,
        THREE.LineBasicMaterial
    >;
    private readonly stones: THREE.InstancedMesh<
        THREE.IcosahedronGeometry,
        THREE.MeshStandardMaterial
    >;
    private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
    private readonly rimLight: THREE.DirectionalLight;
    private pulse = 0;
    private energy = 0;
    private readonly darkColor = new THREE.Color('#102130');
    private readonly aliveColor = new THREE.Color('#234a4d');

    constructor(scene: THREE.Scene) {
        scene.background = new THREE.Color('#03060e');
        const geometry = new THREE.IcosahedronGeometry(1, 4);
        const positions = geometry.getAttribute('position');
        const colors = new Float32Array(positions.count * 3);
        const p = new THREE.Vector3();
        const shade = new THREE.Color();
        for (let i = 0; i < positions.count; i++) {
            p.fromBufferAttribute(positions, i).normalize();
            const n = noise(p.x * 4 + 4, p.y * 4 + 4, p.z * 4 + 4);
            // Slight hue variation preserves the silhouette without a busy texture.
            shade.setHSL(0.535 + n * 0.13, 0.24 + n * 0.14, 0.34 + n * 0.2);
            shade.toArray(colors, i * 3);
            p.multiplyScalar(surfaceRadius(p));
            positions.setXYZ(i, p.x, p.y, p.z);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        const groundMaterial = new THREE.MeshStandardMaterial({
            color: this.darkColor,
            vertexColors: true,
            roughness: 0.92,
            metalness: 0.12,
            flatShading: true,
            emissive: '#092031',
            emissiveIntensity: 0.13,
        });
        this.planet = new THREE.Mesh(geometry, groundMaterial);
        this.planet.name = 'Living planet';
        scene.add(this.planet);

        this.atmosphere = new THREE.Mesh(
            new THREE.SphereGeometry(8.62, 64, 48),
            atmosphereMaterial(),
        );
        this.atmosphere.name = 'Atmospheric breath';
        scene.add(this.atmosphere);

        scene.add(new THREE.HemisphereLight('#b5ddff', '#17102b', 1.25));
        const key = new THREE.DirectionalLight('#b8d9ff', 3.2);
        key.position.set(-9, 18, 12);
        scene.add(key);
        this.rimLight = new THREE.DirectionalLight('#8468dc', 1.7);
        this.rimLight.position.set(8, 5, -12);
        scene.add(this.rimLight);
        const fill = new THREE.DirectionalLight('#377c9c', 0.85);
        fill.position.set(-10, -8, 6);
        scene.add(fill);

        const rand = random(404);
        const stoneGeo = new THREE.IcosahedronGeometry(1, 0);
        const stoneMat = new THREE.MeshStandardMaterial({
            color: '#213441',
            roughness: 0.95,
            flatShading: true,
            emissive: '#123d42',
            emissiveIntensity: 0.04,
        });
        this.stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 150);
        const dummy = new THREE.Object3D();
        const up = new THREE.Vector3(0, 1, 0);
        for (let i = 0; i < this.stones.count; i++) {
            const z = rand() * 2 - 1,
                a = rand() * TAU,
                r = Math.sqrt(1 - z * z);
            p.set(Math.cos(a) * r, z, Math.sin(a) * r);
            dummy.position.copy(p).multiplyScalar(surfaceRadius(p) - 0.015);
            dummy.quaternion.setFromUnitVectors(up, p);
            dummy.rotateY(rand() * TAU);
            const size = 0.055 + Math.pow(rand(), 3) * 0.29;
            dummy.scale.set(size * 1.3, size * 0.55, size);
            dummy.updateMatrix();
            this.stones.setMatrixAt(i, dummy.matrix);
            shade.setHSL(0.53 + rand() * 0.16, 0.17 + rand() * 0.2, 0.3 + rand() * 0.25);
            this.stones.setColorAt(i, shade);
        }
        this.stones.instanceMatrix.needsUpdate = true;
        scene.add(this.stones);

        const starCount = 1600;
        const starPositions = new Float32Array(starCount * 3);
        const starColors = new Float32Array(starCount * 3);
        const scales = new Float32Array(starCount);
        const phases = new Float32Array(starCount);
        for (let i = 0; i < starCount; i++) {
            const z = rand() * 2 - 1,
                a = rand() * TAU,
                r = Math.sqrt(1 - z * z);
            const radius = i < 680 ? 9.1 + rand() * 7 : 35 + rand() * 75;
            p.set(Math.cos(a) * r, z, Math.sin(a) * r).multiplyScalar(radius);
            p.toArray(starPositions, i * 3);
            shade.setHSL(
                i < 680 ? 0.47 + rand() * 0.31 : 0.57 + rand() * 0.14,
                0.2 + rand() * 0.35,
                0.45 + rand() * 0.36,
            );
            shade.toArray(starColors, i * 3);
            scales[i] = i < 680 ? 0.18 + rand() * 0.28 : 0.3 + rand() * 0.9;
            phases[i] = rand() * TAU;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
        starGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
        starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
        const starMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uEnergy: { value: 0 },
                uPulse: { value: 0 },
                uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 1.75) },
            },
            vertexShader: pointVertex,
            fragmentShader: pointFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        this.stars = new THREE.Points(starGeo, starMat);
        scene.add(this.stars);

        // Bioluminescent spores remain on the surface: even the quiet decorations respond.
        const dustPositions = new Float32Array(260 * 3);
        for (let i = 0; i < 260; i++) {
            const y = rand() * 2 - 1,
                a = rand() * TAU,
                r = Math.sqrt(1 - y * y);
            p.set(Math.cos(a) * r, y, Math.sin(a) * r);
            p.multiplyScalar(surfaceRadius(p) + 0.035).toArray(dustPositions, i * 3);
        }
        const dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
        this.dust = new THREE.Points(
            dustGeo,
            new THREE.PointsMaterial({
                color: '#69d8ba',
                size: 0.032,
                transparent: true,
                opacity: 0.1,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            }),
        );
        scene.add(this.dust);

        const anchors: THREE.Vector3[] = [];
        const anchorCount = 52;
        for (let i = 0; i < anchorCount; i++) {
            const y = 1 - ((i + 0.5) / anchorCount) * 2;
            const a = i * 2.399963229728653 + 0.3;
            const r = Math.sqrt(1 - y * y);
            anchors.push(
                new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(
                    13.8 + rand() * 2.6,
                ),
            );
        }
        const linePositions: number[] = [];
        const pairs = new Set<string>();
        anchors.forEach((anchor, index) => {
            const nearest = anchors
                .map((candidate, j) => ({ j, d: anchor.distanceToSquared(candidate) }))
                .filter((v) => v.j !== index)
                .sort((a, b) => a.d - b.d);
            for (const neighbor of nearest.slice(0, index % 3 === 0 ? 2 : 1)) {
                const key = [Math.min(index, neighbor.j), Math.max(index, neighbor.j)].join('-');
                if (pairs.has(key)) continue;
                pairs.add(key);
                linePositions.push(...anchor.toArray(), ...anchors[neighbor.j].toArray());
            }
        });
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
        this.constellation = new THREE.LineSegments(
            lineGeo,
            new THREE.LineBasicMaterial({
                color: '#a7b7f1',
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }),
        );
        this.constellation.visible = false;
        scene.add(this.constellation);

        const finaleCount = 1352;
        const origins = new Float32Array(finaleCount * 3);
        const targets = new Float32Array(finaleCount * 3);
        const phase = new Float32Array(finaleCount);
        const finalColors = new Float32Array(finaleCount * 3);
        for (let i = 0; i < finaleCount; i++) {
            const y = 1 - ((i + 0.5) / finaleCount) * 2,
                a = i * 2.399963229728653;
            const r = Math.sqrt(1 - y * y);
            p.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(8.5);
            p.toArray(origins, i * 3);
            const anchor = anchors[i % anchorCount];
            p.copy(anchor).add(
                new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.21),
            );
            p.toArray(targets, i * 3);
            phase[i] = i / finaleCount;
            shade.setHSL(0.47 + ((i % 17) / 17) * 0.28, 0.55, 0.7);
            shade.toArray(finalColors, i * 3);
        }
        const finalGeo = new THREE.BufferGeometry();
        finalGeo.setAttribute('position', new THREE.BufferAttribute(origins, 3));
        finalGeo.setAttribute('aTarget', new THREE.BufferAttribute(targets, 3));
        finalGeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
        finalGeo.setAttribute('color', new THREE.BufferAttribute(finalColors, 3));
        const finalMat = new THREE.ShaderMaterial({
            uniforms: {
                uProgress: { value: 0 },
                uTime: { value: 0 },
                uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 1.75) },
            },
            vertexShader: `
            attribute vec3 aTarget;
            attribute float aPhase;
            attribute vec3 color;
            uniform float uProgress;
            uniform float uTime;
            uniform float uPixelRatio;
            varying vec3 vColor;
            varying float vAlpha;
            void main(){
                float lift=smoothstep(0.,.3,uProgress);
                vec3 sphere=position*(1.+lift*.55);
                float angle=aPhase*37.6991+uTime*.19;
                float height=(aPhase-.5)*25.;
                float radius=sqrt(max(0.,1.-pow(aPhase*2.-1.,2.)))*13.;
                vec3 spiral=vec3(cos(angle)*radius,height,sin(angle)*radius);
                vec3 p=mix(sphere,spiral,smoothstep(.22,.52,uProgress));
                p=mix(p,aTarget,smoothstep(.57,.83,uProgress));
                vec4 mv=modelViewMatrix*vec4(p,1.);
                vColor=color*1.45;
                vAlpha=smoothstep(0.,.08,uProgress)*(1.-smoothstep(.88,1.,uProgress));
                gl_PointSize=clamp(uPixelRatio*125./max(1.,-mv.z),1.5,5.*uPixelRatio);
                gl_Position=projectionMatrix*mv;
            }
        `,
            fragmentShader: pointFragment,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        this.sparks = new THREE.Points(finalGeo, finalMat);
        this.sparks.frustumCulled = false;
        this.sparks.visible = false;
        scene.add(this.sparks);
    }

    onBeat(_kind: 'bass' | 'rhythm' | 'melody' | 'pad', _index: number): void {
        this.pulse = Math.min(1, this.pulse + 0.6);
    }

    update(dt: number, time: number, resonance: number, finaleProgress: number | null): void {
        const level = clamp(resonance, 0, 1);
        this.energy += (level - this.energy) * (1 - Math.exp(-dt * 1.4));
        this.pulse *= Math.exp(-dt * 3.3);
        this.planet.material.color.copy(this.darkColor).lerp(this.aliveColor, this.energy);
        this.planet.material.emissiveIntensity = 0.13 + this.energy * 0.2 + this.pulse * 0.055;
        this.stones.material.emissiveIntensity = 0.04 + this.energy * 0.45 + this.pulse * 0.15;
        const atmosphereUniforms = this.atmosphere.material.uniforms;
        atmosphereUniforms.uEnergy.value = 0.12 + this.energy * 0.65 + this.pulse * 0.12;
        (atmosphereUniforms.uColor.value as THREE.Color).setHSL(
            0.62 - this.energy * 0.09,
            0.55,
            0.38 + this.energy * 0.08,
        );
        const uniforms = this.stars.material.uniforms;
        uniforms.uTime.value = time;
        uniforms.uEnergy.value = this.energy;
        uniforms.uPulse.value = this.pulse;
        this.dust.material.opacity = 0.08 + this.energy * 0.48 + this.pulse * 0.14;
        this.dust.material.size = 0.032 + this.energy * 0.025;
        this.rimLight.intensity = 1.7 + this.energy * 0.7;
        const active = finaleProgress !== null;
        this.sparks.visible = active;
        this.constellation.visible = active;
        if (active) {
            const progress = clamp(finaleProgress!, 0, 1);
            this.sparks.material.uniforms.uProgress.value = progress;
            this.sparks.material.uniforms.uTime.value = time;
            this.constellation.material.opacity =
                THREE.MathUtils.smoothstep(progress, 0.7, 0.85) *
                (1 - THREE.MathUtils.smoothstep(progress, 0.88, 1)) *
                0.38;
        }
    }

    reset(): void {
        this.energy = 0;
        this.pulse = 0;
        this.sparks.visible = false;
        this.constellation.visible = false;
        this.update(0, 0, 0, null);
    }
}
