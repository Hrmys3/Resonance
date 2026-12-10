import * as THREE from 'three';

export type Point = [number, number, number];
export type Euler = [number, number, number];
export type Ink = string;
export type Obstacle = { x: number; z: number; radius: number };

const box = new THREE.BoxGeometry(1, 1, 1);
const stone = new THREE.IcosahedronGeometry(1, 0);
const foliage = new THREE.IcosahedronGeometry(1, 1);
const cylinders = new Map<string, THREE.CylinderGeometry>();
const up = new THREE.Vector3(0, 1, 0);
const paper = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.87,
    metalness: 0.015,
    flatShading: true,
    side: THREE.DoubleSide,
});

/** Bake colored parts into a single draw. All dimensions are world units. */
export class Model {
    private positions: number[] = [];
    private colors: number[] = [];
    private indices: number[] = [];

    part(
        geometry: THREE.BufferGeometry,
        at: Point,
        size: Point,
        ink: Ink,
        rotation: Euler | THREE.Quaternion = [0, 0, 0],
    ) {
        const quaternion =
            rotation instanceof THREE.Quaternion
                ? rotation
                : new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
        const matrix = new THREE.Matrix4().compose(
            new THREE.Vector3(...at),
            quaternion,
            new THREE.Vector3(...size),
        );
        const color = new THREE.Color(ink);
        const vertex = new THREE.Vector3();
        const points = geometry.getAttribute('position');
        const offset = this.positions.length / 3;
        for (let i = 0; i < points.count; i++) {
            vertex.fromBufferAttribute(points, i).applyMatrix4(matrix);
            this.positions.push(vertex.x, vertex.y, vertex.z);
            this.colors.push(color.r, color.g, color.b);
        }
        if (geometry.index) {
            for (let i = 0; i < geometry.index.count; i++)
                this.indices.push(offset + geometry.index.getX(i));
        } else {
            for (let i = 0; i < points.count; i++) this.indices.push(offset + i);
        }
    }

    box(at: Point, size: Point, ink: Ink, rotation: Euler = [0, 0, 0]) {
        this.part(box, at, size, ink, rotation);
    }

    oval(at: Point, size: Point, ink: Ink, rotation: Euler = [0, 0, 0], smooth = false) {
        this.part(smooth ? foliage : stone, at, size, ink, rotation);
    }

    cylinder(
        at: Point,
        top: number,
        base: number,
        height: number,
        ink: Ink,
        sides = 12,
        rotation: Euler = [0, 0, 0],
    ) {
        const ratio = top / Math.max(base, 0.00001);
        const key = ratio.toFixed(4) + '/' + sides;
        if (!cylinders.has(key)) cylinders.set(key, new THREE.CylinderGeometry(ratio, 1, 1, sides));
        this.part(cylinders.get(key)!, at, [base, height, base], ink, rotation);
    }

    rod(a: Point, b: Point, base: number, top: number, ink: Ink, sides = 7) {
        const from = new THREE.Vector3(...a);
        const to = new THREE.Vector3(...b);
        const axis = to.clone().sub(from);
        const size = axis.length();
        const midpoint = from.lerp(to, 0.5);
        const direction = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
        const ratio = top / base;
        const key = ratio.toFixed(4) + '/' + sides;
        if (!cylinders.has(key)) cylinders.set(key, new THREE.CylinderGeometry(ratio, 1, 1, sides));
        this.part(
            cylinders.get(key)!,
            [midpoint.x, midpoint.y, midpoint.z],
            [base, size, base],
            ink,
            direction,
        );
    }

    /** Closed flat extrusion in the X/Y plane, facing the visitor along +Z. */
    relief(points: [number, number][], z: number, depth: number, ink: Ink) {
        const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth,
            bevelEnabled: false,
            curveSegments: 1,
        });
        this.part(geometry, [0, 0, z], [1, 1, 1], ink);
        geometry.dispose();
    }

    mesh(name: string) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
        geometry.setIndex(this.indices);
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(geometry, paper);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.name = name;
        return mesh;
    }
}

export interface Studio {
    fixed: Model;
    green: Model;
    accent: Model;
    outline: Model;
    obstacles: Obstacle[];
    /** The accent batch has its origin here, for rotation on a physical pivot. */
    pivot: Point;
    motion:
        | 'fountain'
        | 'lamp'
        | 'chair'
        | 'strings'
        | 'reel'
        | 'curtain'
        | 'grass'
        | 'cymbal'
        | 'microphone'
        | 'treadle'
        | 'woofer'
        | 'bellows'
        | 'turntable';
}

export function obstacle(s: Studio, x: number, z: number, radius: number) {
    s.obstacles.push({ x, z, radius });
}

export function rng(seed: number) {
    let n = seed;
    return () => {
        n = (1664525 * n + 1013904223) >>> 0;
        return n / 4294967296;
    };
}

export function tree(m: Model, x: number, z: number, scale: number, seed: number, palette: Ink[]) {
    const random = rng(seed);
    const pt = (a: number, b: number, c: number): Point => [
        x + a * scale,
        b * scale,
        z + c * scale,
    ];
    const bark = '#694b38';
    m.rod(pt(0, -0.04, 0), pt(-0.13, 0.73, 0.06), 0.17 * scale, 0.11 * scale, bark);
    m.rod(pt(-0.13, 0.73, 0.06), pt(0.15, 1.36, 0.03), 0.115 * scale, 0.081 * scale, '#795640');
    for (let i = 0; i < 7; i++) {
        const angle = i * 2.4 + 0.25;
        const length = i === 6 ? 0.2 : 0.45 + random() * 0.26;
        const a = Math.cos(angle) * length + 0.14;
        const c = Math.sin(angle) * length;
        const height = i === 6 ? 2.05 : 1.4 + random() * 0.35;
        m.rod(
            pt(-0.02, 0.95 + i * 0.045, 0.02),
            pt(a, height, c),
            0.08 * scale,
            0.036 * scale,
            bark,
        );
        m.oval(
            pt(a, height + 0.16, c),
            [scale * 0.51, scale * (0.33 + random() * 0.15), scale * 0.48],
            palette[i % palette.length],
            [0.2, angle, 0.12],
            true,
        );
    }
}

export function tuft(m: Model, x: number, z: number, h: number, ink: string, angle = 0) {
    for (let i = 0; i < 4; i++) {
        const theta = angle + i * 2.38;
        m.rod(
            [x, 0.015, z],
            [
                x + Math.cos(theta) * h * 0.4,
                h * (0.68 + (i % 2) * 0.32),
                z + Math.sin(theta) * h * 0.44,
            ],
            h * 0.065,
            0.001,
            ink,
            3,
        );
    }
}

export function bench(m: Model, x: number, z: number, w: number, wood: string, metal: string) {
    for (const d of [-1, 1]) {
        m.box([x + d * w * 0.34, 0.18, z], [0.08, 0.36, 0.26], metal);
        m.box([x + d * w * 0.34, 0.43, z - 0.13], [0.045, 0.44, 0.045], metal, [-0.11, 0, 0]);
    }
    for (let i = 0; i < 3; i++) m.box([x, 0.34, z + i * 0.085 - 0.085], [w, 0.05, 0.074], wood);
    for (let i = 0; i < 2; i++) m.box([x, 0.51 + i * 0.095, z - 0.14], [w, 0.072, 0.04], wood);
}

export function blossoms(
    m: Model,
    x: number,
    z: number,
    spread: number,
    n: number,
    inks: Ink[],
    seed: number,
) {
    const random = rng(seed);
    for (let i = 0; i < n; i++) {
        const a = random() * Math.PI * 2;
        const radius = Math.sqrt(random()) * spread;
        const xx = x + Math.cos(a) * radius;
        const zz = z + Math.sin(a) * radius * 0.68;
        const h = 0.13 + random() * 0.2;
        m.rod([xx - 0.03, 0, zz], [xx, h, zz], 0.013, 0.009, '#64744b', 4);
        m.oval([xx, h, zz], [0.057, 0.04, 0.052], inks[i % inks.length], [0, a, 0]);
    }
}
