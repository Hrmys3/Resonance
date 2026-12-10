import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
    oceanSector,
    routeTo,
    destinations,
    atlas,
    centerOf,
    islands,
    shoreline,
    type Destination,
    type IslandId,
} from './Atlas';

const soilMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.98,
});
const centerColor = new THREE.Color();
const sideColor = new THREE.Color();

export function makeIsland(id: IslandId) {
    const data = atlas[id],
        seed = islands.indexOf(id);
    const geometry = new THREE.BufferGeometry();
    const coordinates: number[] = [],
        colors: number[] = [];
    const top = new THREE.Color(data.color),
        side = new THREE.Color(data.soil);
    const slices = 52;
    const depth = id === 'origin' ? 3.05 : 3.65;
    type Point = [number, number, number];
    const face = (a: Point, b: Point, c: Point, color: THREE.Color) => {
        coordinates.push(...a, ...b, ...c);
        for (let n = 0; n < 3; n++) colors.push(color.r, color.g, color.b);
    };
    const vertex = (i: number, ring: number): Point => {
        const t = (i * Math.PI * 2) / slices;
        const radius = shoreline(id, t);
        const k = [0.55, 1, 1.018, 0.985, 0.91, 0.68, 0.21][ring];
        const levels = [0, 0, -0.14, -0.55, -1.22, -2.11, -depth];
        const variation =
            ring < 2 ? 0 : (Math.sin(t * 5 + seed) * 0.16 + Math.sin(t * 9) * 0.12) * ring * 0.22;
        return [Math.sin(t) * radius * k, levels[ring] + variation, Math.cos(t) * radius * k];
    };
    for (let i = 0; i < slices; i++) {
        const tone = 0.96 + 0.011 * Math.sin(i * 0.72 + seed);
        centerColor.copy(top).multiplyScalar(tone);
        face([0, 0, 0], vertex(i, 0), vertex(i + 1, 0), centerColor);
        for (let r = 0; r < 6; r++) {
            const a = vertex(i, r),
                b = vertex(i + 1, r),
                c = vertex(i, r + 1),
                d = vertex(i + 1, r + 1);
            sideColor
                .copy(r === 0 ? top : side)
                .multiplyScalar(
                    (r === 0 ? tone : [1, 1.05, 0.88, 0.81, 0.69, 0.55][r]) *
                        (0.97 + 0.045 * Math.sin(i * 1.69 + r + seed)),
                );
            face(a, c, d, sideColor);
            face(a, d, b, sideColor);
        }
        face(vertex(i, 6), [0, -depth - 0.15, 0], vertex(i + 1, 6), sideColor);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, soilMaterial);
    mesh.receiveShadow = true;
    mesh.userData.island = id;
    return mesh;
}

const routes = Object.fromEntries(destinations.map((id) => [id, routeTo(id)])) as Record<
    Destination,
    ReturnType<typeof routeTo>
>;

export function makeBridge(id: Destination) {
    const group = new THREE.Group();
    const route = routes[id];
    group.position.set(
        route.from.x + route.x * route.first,
        0,
        route.from.z + route.z * route.first,
    );
    group.rotation.y = route.heading;
    const finish = atlas[id].bridge;
    const stone = finish === 'stone' || finish === 'brick';
    const tech = finish === 'metal',
        material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
    const shapes: THREE.BufferGeometry[] = [];
    const block = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        l: number,
        color: string,
    ) => {
        const g = new THREE.BoxGeometry(w, h, l);
        const c = new THREE.Color(color),
            values = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < values.length; i += 3) c.toArray(values, i);
        g.setAttribute('color', new THREE.BufferAttribute(values, 3));
        g.translate(x, y, z);
        shapes.push(g);
    };
    const first = 0,
        last = route.last - route.first;
    const count = stone ? 8 : tech ? 7 : 17;
    const wood = atlas[id].soil;
    for (let i = 0; i < count; i++) {
        const z = first + ((last - first) * (i + 0.5)) / count;
        block(
            0,
            -0.037,
            z,
            1.08,
            0.13,
            (last - first) / count - (stone ? 0.015 : 0.027),
            finish === 'brick' ? '#b08b79' : stone ? '#c4b99e' : tech ? '#849697' : wood,
        );
    }
    for (const x of [-0.52, 0.52]) {
        for (const t of [0.12, 0.52, 0.88])
            block(x, -0.22, first + (last - first) * t, 0.09, 0.98, 0.09, stone ? '#b5a88d' : wood);
        block(
            x,
            0.2,
            (first + last) / 2,
            0.05,
            0.048,
            (last - first) * 0.85,
            tech ? '#bedbd2' : stone ? '#cbb697' : '#b9a080',
        );
        block(x, -0.22, (first + last) / 2, 0.13, 0.17, last - first, wood);
    }
    const merged = mergeGeometries(shapes)!;
    shapes.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.receiveShadow = true;
    group.add(mesh);
    return group;
}

/** Every sector samples the same ocean surface, including both of its boundary meridians. */
export function makeMantle(id: Destination) {
    const { start, span: sector } = oceanSector(id);
    const slices = 20;
    // Survey the shallow bays on top, then turn smoothly below the islands.
    // Profile pairs are horizontal radius and height relative to sea level.
    const profile = [
        [0, 0.21],
        [1.9, 0.21],
        [3.8, 0.19],
        [5.7, 0.17],
        [7.6, 0.13],
        [9.4, 0.04],
        [11.1, -0.11],
        [12.28, -0.39],
        [12.91, -0.83],
        [13.22, -1.48],
        [13.3, -2.28],
        [13.23, -3.38],
        [12.98, -4.72],
        [12.53, -6.18],
        [11.85, -7.7],
        [10.87, -9.17],
        [9.59, -10.57],
        [8.02, -11.78],
        [6.19, -12.74],
        [4.23, -13.43],
        [2.17, -13.84],
        [0, -14.0],
    ];
    const positions: number[] = [],
        colors: number[] = [],
        indices: number[] = [];
    const inlet = new THREE.Color('#78b5a8');
    const shelf = new THREE.Color('#d0ca9f');
    const sea = new THREE.Color('#4c9196');
    const trench = new THREE.Color('#395f75');
    const reef = new THREE.Color('#b1b28a');
    const sample = new THREE.Color();
    const normals: number[] = [];
    const shores = islands.map((island) => ({ id: island, ...centerOf(island) }));
    for (let ring = 0; ring < profile.length; ring++) {
        const [radius, y] = profile[ring];
        const previous = profile[Math.max(0, ring - 1)];
        const next = profile[Math.min(profile.length - 1, ring + 1)];
        const vertical = next[0] - previous[0];
        const outward = previous[1] - next[1];
        const length = Math.hypot(vertical, outward);
        for (let i = 0; i <= slices; i++) {
            const angle = start + (sector * i) / slices;
            const x = radius * Math.sin(angle),
                z = radius * Math.cos(angle);
            const depth = THREE.MathUtils.smoothstep(-y, 0.4, 14);
            const current =
                Math.sin(x * 0.38 + y * 0.31 + Math.sin(z * 0.22)) +
                0.62 * Math.cos(z * 0.52 - y * 0.49 + x * 0.12) +
                0.23 * Math.cos(x * 0.81 + z * 0.45 + y * 0.38);
            let coast = Infinity;
            for (const shore of shores) {
                const dx = x - shore.x,
                    dz = z - shore.z;
                const radius = shoreline(shore.id, Math.atan2(dx, dz));
                coast = Math.min(coast, Math.hypot(dx, dz) - radius);
            }
            const shoal = 1 - THREE.MathUtils.smoothstep(coast, -0.2, 1.4);
            sample
                .copy(sea)
                .lerp(inlet, (1 - depth) * 0.58)
                .lerp(trench, depth * 0.86);
            sample.lerp(shelf, shoal * (1 - THREE.MathUtils.smoothstep(-y, 0.5, 3.0)) * 0.53);
            // A continuous submarine ridge gives the underside archipelago-scale relief.
            const ridge =
                THREE.MathUtils.smoothstep(current, 0.47, 1.24) *
                THREE.MathUtils.smoothstep(-y, 1.6, 5.1);
            sample.lerp(reef, ridge * 0.66);
            sample.multiplyScalar(1 + 0.022 * Math.sin(3.2 * current + y));
            const relief = (radius / 13.3) * depth * ridge * 0.27;
            positions.push(
                (radius + relief) * Math.sin(angle),
                y,
                (radius + relief) * Math.cos(angle),
            );
            colors.push(sample.r, sample.g, sample.b);
            normals.push(
                (outward * Math.sin(angle)) / length,
                vertical / length,
                (outward * Math.cos(angle)) / length,
            );
        }
    }
    for (let ring = 0; ring < profile.length - 1; ring++) {
        for (let i = 0; i < slices; i++) {
            const a = ring * (slices + 1) + i,
                b = a + 1;
            const c = a + slices + 1,
                d = c + 1;
            if (ring !== profile.length - 2) indices.push(a, c, d);
            if (ring !== 0) indices.push(a, d, b);
        }
    }
    // Exposed sections are solid while their neighboring island is still forming.
    const crossSection = THREE.ShapeUtils.triangulateShape(
        profile.map(([r, y]) => new THREE.Vector2(r, y)),
        [],
    );
    const upperRock = new THREE.Color('#b7a080'),
        lowerRock = new THREE.Color('#697675');
    for (const edge of [0, slices]) {
        const angle = start + (sector * edge) / slices;
        const outward = edge === 0 ? -1 : 1;
        const offset = positions.length / 3;
        for (let ring = 0; ring < profile.length; ring++) {
            const point = 3 * (ring * (slices + 1) + edge);
            positions.push(positions[point], positions[point + 1], positions[point + 2]);
            normals.push(outward * Math.cos(angle), 0, -outward * Math.sin(angle));
            const depth = -profile[ring][1];
            sample.copy(upperRock).lerp(lowerRock, THREE.MathUtils.smoothstep(depth, 0, 12));
            colors.push(sample.r, sample.g, sample.b);
        }
        for (const [a, b, c] of crossSection) {
            indices.push(offset + a, offset + (edge === 0 ? b : c), offset + (edge === 0 ? c : b));
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.89,
            flatShading: false,
            side: THREE.DoubleSide,
        }),
    );
    mesh.name = id + ' ocean shelf';
    mesh.position.y = -1;
    mesh.receiveShadow = true;
    return mesh;
}

export function standingIsland(
    x: number,
    z: number,
    ready: ReadonlySet<IslandId>,
    originScale = 1,
) {
    for (const id of ready) {
        const p = centerOf(id),
            dx = x - p.x,
            dz = z - p.z;
        const rim = shoreline(id, Math.atan2(dx, dz)) * (id === 'origin' ? originScale : 1);
        if (Math.hypot(dx, dz) <= rim - 0.16) return id;
    }
    return undefined;
}
export function onBridge(x: number, z: number, ready: ReadonlySet<IslandId>) {
    for (const id of ready) {
        if (id === 'origin') continue;
        const route = routes[id];
        const dx = x - route.from.x;
        const dz = z - route.from.z;
        const along = dx * route.x + dz * route.z;
        const across = dx * route.z - dz * route.x;
        if (along >= route.first - 0.12 && along <= route.last + 0.15 && Math.abs(across) < 0.5)
            return true;
    }
    return false;
}
