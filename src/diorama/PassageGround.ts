import * as THREE from 'three';
import type { ConcertCue, PassagePlayback } from '../performance/ConcertAudio';
import type { IslandId } from './Atlas';

type Pattern = 'ripples' | 'leaf' | 'inlay' | 'slats' | 'pool' | 'grooves';

interface Anchor {
    name: string;
    center: [number, number, number];
    radii: [number, number];
    pattern: Pattern;
    tint: string;
    sway?: number;
}

function at(
    name: string,
    center: Anchor['center'],
    radii: Anchor['radii'],
    pattern: Pattern,
    tint: string,
    sway?: number,
): Anchor {
    return { name, center, radii, pattern, tint, sway };
}

// Local coordinates are shared with the modeled props. Y is the receiving surface:
// soil, terrace, stage, carpet or dance floor. Each tuple is in physical key order 8, 9, 0.
export const passageAnchors: Record<IslandId, readonly [Anchor, Anchor, Anchor]> = {
    origin: [
        at('Meadow blossoms', [0.96, 0, 1.68], [0.63, 0.53], 'leaf', '#f8d593', 0.035),
        at('Spring', [1.43, 0.066, 0.5], [0.94, 0.68], 'ripples', '#b9e4d5'),
        at('Olive tree', [-1.75, 0, 0], [0.86, 0.74], 'leaf', '#d5eab1', 0.025),
    ],
    classical: [
        at('Fountain', [1.24, 0, 0.08], [0.81, 0.76], 'ripples', '#c3e7dc'),
        at('West topiary', [-1.99, 0, 0.8], [0.54, 0.47], 'inlay', '#f8e0b2', 0.019),
        at('Raised flower bed', [1.53, 0, 1.55], [0.84, 0.64], 'leaf', '#f4c8a9', 0.026),
    ],
    bebop: [
        at('West streetlamp', [-1.91, 0, 0.34], [0.63, 0.7], 'pool', '#ffd790'),
        at('Club canopy', [-0.42, 0.087, -0.22], [0.95, 0.48], 'slats', '#e9ba8d'),
        at('Club planter', [1.65, 0, 1.31], [0.57, 0.55], 'inlay', '#c0dcc3', 0.021),
    ],
    blues: [
        at('Porch rocker', [-1.22, 0.32, -0.23], [0.48, 0.31], 'slats', '#f4c58e'),
        at('Cottonwood', [-2.03, 0, -0.55], [0.73, 0.67], 'leaf', '#dee2ac', 0.032),
        at('Creek reeds', [2.15, 0, 1.55], [0.64, 0.72], 'ripples', '#bbdcd0', 0.023),
    ],
    bossa: [
        at('Nylon guitar', [0.15, 0.097, -0.44], [0.4, 0.46], 'grooves', '#ffddab'),
        at('Window chair', [-0.9, 0.097, -0.74], [0.5, 0.5], 'slats', '#f1cc9f'),
        at('Sea-side planter', [1.83, 0, -0.37], [0.62, 0.58], 'ripples', '#c5e5cd', 0.031),
    ],
    electronic: [
        at('Tape transport', [-1.65, 0.08, 0.07], [0.74, 0.68], 'grooves', '#e7cc98'),
        at('Synthesizer console', [-0.34, 0.08, -0.94], [1.18, 0.67], 'inlay', '#c4e3d3'),
        at('Monitor speaker', [1.35, 0.08, -1.4], [0.48, 0.41], 'slats', '#c2d9db'),
    ],
    cinematic: [
        at('Left acoustic drape', [-1.29, 0.32, -1.35], [0.35, 0.56], 'slats', '#eac3a9'),
        at('Projector tripod', [-1.54, 0, 0.68], [0.69, 0.6], 'grooves', '#e5d3ae'),
        at('Right stage light', [1.42, 0.32, -0.95], [0.23, 0.32], 'pool', '#f6daad'),
    ],
    funk: [
        at('Brass cymbal', [-0.99, 0.26, -0.79], [0.52, 0.49], 'grooves', '#f5cd7a'),
        at('Kick drum', [-0.32, 0.291, -0.75], [0.58, 0.41], 'ripples', '#f6c299'),
        at('Sound-wall light', [0.8, 0.26, -1.35], [0.39, 0.45], 'pool', '#eab29d'),
    ],
    neosoul: [
        at('Boom microphone', [-0.57, 0.071, 0.14], [0.48, 0.31], 'pool', '#f3c3aa'),
        at('Tine piano', [0.67, 0.071, -0.53], [0.66, 0.57], 'slats', '#d8d7b3'),
        at('Terrace planter', [-1.81, 0, -1.24], [0.51, 0.55], 'leaf', '#d8daac', 0.024),
    ],
    rock: [
        at('Treadle pedal', [-0.46, 0, 0.03], [0.67, 0.77], 'inlay', '#efc291'),
        at('Guitar amplifier', [-0.98, 0, -1.09], [0.7, 0.53], 'slats', '#e8c5aa'),
        at('Tour case', [0.81, 0, -1.11], [0.58, 0.48], 'inlay', '#cddbd0'),
    ],
    reggae: [
        at('Bass horn', [-1.24, 0, -0.97], [0.72, 0.67], 'ripples', '#f0d494'),
        at('Treble cabinet', [0.22, 0, -0.97], [0.68, 0.64], 'slats', '#cee5b9'),
        at('Seven-inch sleeve crate', [1.19, 0, -0.56], [0.54, 0.55], 'grooves', '#ead6b3'),
    ],
    tango: [
        at('Bandoneon', [-0.08, 0.46, -1.13], [0.84, 0.6], 'slats', '#f2bc93'),
        at('West patio bench', [-1.68, 0, -0.45], [0.57, 0.48], 'inlay', '#e7bea6'),
        at('East patio planter', [1.52, 0, -1.24], [0.52, 0.53], 'leaf', '#d6dfb6', 0.027),
    ],
    hiphop: [
        at('Left deck', [-1.32, 0.18, -0.53], [0.61, 0.64], 'grooves', '#f0ce9c'),
        at('Right deck', [0.07, 0.18, -0.53], [0.56, 0.63], 'grooves', '#c4dade'),
        at('Sleeve crate', [1.07, 0.18, -0.16], [0.5, 0.49], 'inlay', '#edbca3'),
    ],
};

const patterns: readonly Pattern[] = ['ripples', 'leaf', 'inlay', 'slats', 'pool', 'grooves'];
const keys = ['8', '9', '0'] as const;

const vertex = `
    attribute vec3 channel;
    attribute float pattern;
    varying vec2 vPoint;
    varying vec3 vTint;
    varying float vPattern;
    varying float vBeat;
    varying float vStrength;
    uniform vec3 uPlaying;
    uniform vec3 uBeats;

    void main() {
        vPoint = uv * 2.0 - 1.0;
        vTint = color;
        vPattern = pattern;
        vBeat = dot(channel, uBeats);
        vStrength = dot(channel, uPlaying);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const fragment = `
    varying vec2 vPoint;
    varying vec3 vTint;
    varying float vPattern;
    varying float vBeat;
    varying float vStrength;

    void main() {
        vec2 p = vPoint;
        float r = length(p);
        if (r >= 1.0 || vStrength <= 0.0) discard;
        float angle = atan(p.y, p.x + 0.00001);
        float distanceField = r;
        float relief = 0.0;
        if (vPattern < 0.5) {
            distanceField += 0.028 * sin(3.0 * angle + vBeat * 0.45);
        } else if (vPattern < 1.5) {
            distanceField *= 1.0 + 0.14 * cos(5.0 * angle + 0.16 * sin(vBeat));
        } else if (vPattern < 2.5) {
            distanceField = mix(max(abs(p.x), abs(p.y)), r, 0.26);
        } else if (vPattern < 3.5) {
            distanceField = abs(p.y + 0.14 * p.x);
            relief = 0.07 * (0.5 + 0.5 * cos(p.y * 23.0));
        } else if (vPattern < 4.5) {
            distanceField = length(p * vec2(1.02, 0.86));
        } else {
            relief = 0.07 * (0.5 + 0.5 * cos(r * 35.0));
        }
        float breath = 0.5 + 0.5 * cos(vBeat * 6.2831853);
        // Two slowly travelling crests keep a soft trace between attacks.
        float wave = 0.5 + 0.5 * cos(distanceField * 11.0 - vBeat * 1.5707963);
        float edge = 1.0 - smoothstep(0.66, 1.0, r);
        float ink = 0.12 + 0.19 * wave * wave * wave + relief;
        if (vPattern > 3.5 && vPattern < 4.5) ink = 0.15 + 0.16 * (1.0 - r);
        float opacity = vStrength * edge * ink * (0.70 + 0.30 * breath);
        gl_FragColor = vec4(vTint, opacity);
        #include <colorspace_fragment>
    }
`;

function groundGeometry(anchors: readonly Anchor[], fixed: THREE.BufferGeometry) {
    const positions: number[] = [],
        colors: number[] = [],
        uvs: number[] = [];
    const channels: number[] = [],
        designs: number[] = [],
        indices: number[] = [];
    const vertices = fixed.getAttribute('position');
    const triangles = fixed.getIndex()!;
    const a = new THREE.Vector3(),
        b = new THREE.Vector3(),
        c = new THREE.Vector3();
    const ab = new THREE.Vector3(),
        ac = new THREE.Vector3();

    for (const [lane, anchor] of anchors.entries()) {
        const [x, surfaceY, z] = anchor.center;
        const [rx, rz] = anchor.radii;
        const tint = new THREE.Color(anchor.tint);
        const design = patterns.indexOf(anchor.pattern);
        const addVertex = (px: number, py: number, pz: number) => {
            positions.push(px, py + 0.005, pz);
            uvs.push(0.5 + (px - x) / (2 * rx), 0.5 + (pz - z) / (2 * rz));
            colors.push(tint.r, tint.g, tint.b);
            channels.push(Number(lane === 0), Number(lane === 1), Number(lane === 2));
            designs.push(design);
        };
        const base = positions.length / 3;
        addVertex(x - rx, 0, z - rz);
        addVertex(x - rx, 0, z + rz);
        addVertex(x + rx, 0, z + rz);
        addVertex(x + rx, 0, z - rz);
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);

        // Project onto the original upward-facing geometry as well as the soil.
        // Stage edges, stairs and water then interrupt the ink at their actual silhouettes.
        if (surfaceY <= 0) continue;
        for (let i = 0; i < triangles.count; i += 3) {
            a.fromBufferAttribute(vertices, triangles.getX(i));
            b.fromBufferAttribute(vertices, triangles.getX(i + 1));
            c.fromBufferAttribute(vertices, triangles.getX(i + 2));
            if (Math.max(a.y, b.y, c.y) > surfaceY + 0.004 || Math.max(a.y, b.y, c.y) < 0.008)
                continue;
            if (Math.max(a.x, b.x, c.x) < x - rx || Math.min(a.x, b.x, c.x) > x + rx) continue;
            if (Math.max(a.z, b.z, c.z) < z - rz || Math.min(a.z, b.z, c.z) > z + rz) continue;
            const normal = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize();
            if (normal.y < 0.78) continue;
            const index = positions.length / 3;
            addVertex(a.x, a.y, a.z);
            addVertex(b.x, b.y, b.z);
            addVertex(c.x, c.y, c.z);
            indices.push(index, index + 1, index + 2);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(indices);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('channel', new THREE.Float32BufferAttribute(channels, 3));
    geometry.setAttribute('pattern', new THREE.Float32BufferAttribute(designs, 1));
    return geometry;
}

export class PassageGround {
    readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
    private readonly beats = new THREE.Vector3();
    private readonly playing = new THREE.Vector3();
    private readonly reflected = new THREE.Vector3();
    private readonly bending = new THREE.Vector3();
    private readonly starts = [-Infinity, -Infinity, -Infinity];
    private readonly lastAttack = [-Infinity, -Infinity, -Infinity];
    private readonly accent = [0, 0, 0];

    constructor(
        private readonly region: IslandId,
        group: THREE.Group,
    ) {
        const anchors = passageAnchors[region];
        const material = new THREE.ShaderMaterial({
            uniforms: { uBeats: { value: this.beats }, uPlaying: { value: this.playing } },
            vertexShader: vertex,
            fragmentShader: fragment,
            vertexColors: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const fixed = group.getObjectByName(region + ' architecture') as THREE.Mesh;
        this.mesh = new THREE.Mesh(groundGeometry(anchors, fixed.geometry), material);
        this.mesh.name = region + ' passage ground';
        this.mesh.visible = false;
        this.bindProps(group, anchors);
        group.add(this.mesh);
    }

    // Existing meshes stay batched. Only vertices on the modeled object catch the local light.
    // Tall plants get a few millimetres of displacement above their fixed roots.
    private bindProps(group: THREE.Group, anchors: readonly Anchor[]) {
        const pose = new THREE.Vector3();
        const copies = new Map<THREE.Material, THREE.MeshStandardMaterial>();
        for (const child of group.children) {
            if (
                !(child instanceof THREE.Mesh) ||
                !(child.material instanceof THREE.MeshStandardMaterial)
            )
                continue;
            child.updateMatrix();
            const positions = child.geometry.getAttribute('position');
            const weights = new Float32Array(positions.count * 3);
            for (let i = 0; i < positions.count; i++) {
                pose.fromBufferAttribute(positions, i).applyMatrix4(child.matrix);
                for (const [lane, anchor] of anchors.entries()) {
                    const [x, y, z] = anchor.center;
                    const radius = Math.hypot(
                        (pose.x - x) / anchor.radii[0],
                        (pose.z - z) / anchor.radii[1],
                    );
                    weights[i * 3 + lane] =
                        (1 - THREE.MathUtils.smoothstep(radius, 0.35, 1.05)) *
                        THREE.MathUtils.smoothstep(pose.y - y, 0.05, 0.4);
                }
            }
            child.geometry.setAttribute('passageWeight', new THREE.BufferAttribute(weights, 3));
            let material = copies.get(child.material);
            if (!material) {
                material = child.material.clone();
                material.onBeforeCompile = (shader) => {
                    shader.uniforms.passageLight = { value: this.reflected };
                    shader.uniforms.passageBend = { value: this.bending };
                    shader.vertexShader = shader.vertexShader
                        .replace(
                            '#include <common>',
                            `#include <common>
                            attribute vec3 passageWeight;
                            uniform vec3 passageLight;
                            uniform vec3 passageBend;`,
                        )
                        .replace(
                            '#include <color_vertex>',
                            `#include <color_vertex>
                            vColor.rgb *= 1.0 + 0.38 * dot(passageWeight, passageLight);`,
                        )
                        .replace(
                            '#include <begin_vertex>',
                            `#include <begin_vertex>
                            transformed.x += dot(passageWeight, passageBend);`,
                        );
                };
                copies.set(child.material, material);
            }
            child.material = material;
        }
    }

    strike(cue: ConcertCue) {
        const lane = keys.indexOf(cue.key as PassagePlayback['key']);
        if (lane < 0) return;
        const previous = this.lastAttack[lane];
        this.lastAttack[lane] = cue.at;
        this.accent[lane] = Math.max(previous === cue.at ? this.accent[lane] : 0, cue.velocity);
    }

    update(passages: readonly PassagePlayback[]) {
        if (passages.length === 0 && !this.mesh.visible) return;
        this.playing.set(0, 0, 0);
        this.beats.set(0, 0, 0);
        this.reflected.set(0, 0, 0);
        this.bending.set(0, 0, 0);
        this.starts.fill(-Infinity);
        for (const passage of passages) {
            if (passage.region !== this.region || passage.elapsed < 0) continue;
            const lane = keys.indexOf(passage.key);
            if (passage.start < this.starts[lane]) continue;
            this.starts[lane] = passage.start;
            const beat = passage.elapsed / passage.beatSeconds;
            const strength = passage.strength;
            this.beats.setComponent(lane, beat);
            this.playing.setComponent(lane, strength);
            const phrase = Math.cos(2 * Math.PI * beat);
            const age = passage.start + passage.elapsed - this.lastAttack[lane];
            const accent =
                this.lastAttack[lane] >= passage.start && age >= 0
                    ? this.accent[lane] * Math.exp(-age * 6)
                    : 0;
            this.reflected.setComponent(lane, (0.45 + 0.33 * phrase + 0.22 * accent) * strength);
            const sway = passageAnchors[this.region][lane].sway ?? 0;
            this.bending.setComponent(lane, sway * strength * Math.sin(Math.PI * beat));
        }
        this.mesh.visible = this.playing.lengthSq() > 0;
    }
}
