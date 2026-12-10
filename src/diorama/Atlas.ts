import places from '../../data/geography/atlas.json' with { type: 'json' };

export type IslandId = keyof typeof places;
export type Destination = Exclude<IslandId, 'origin'>;
export const atlas = places;
export const islands = Object.keys(places) as IslandId[];
export const destinations = islands.filter((id): id is Destination => id !== 'origin');
export const angleOf = (id: IslandId) => (atlas[id].angle * Math.PI) / 180;
export const parentOf = (id: Destination) => atlas[id].parent as IslandId;
export const innerIslands = destinations.filter((id) => parentOf(id) === 'origin');
export const extentOf = (id: IslandId) => atlas[id].distance + atlas[id].radius;
export const innerExtent = Math.max(...innerIslands.map(extentOf));

export function centerOf(id: IslandId) {
    const distance = atlas[id].distance;
    return { x: Math.sin(angleOf(id)) * distance, z: Math.cos(angleOf(id)) * distance };
}

/** The visible deck, selection marker, collision strip and arrival share the same axis. */
export function routeTo(id: Destination) {
    const parent = parentOf(id);
    const from = centerOf(parent);
    const to = centerOf(id);
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const x = (to.x - from.x) / length;
    const z = (to.z - from.z) / length;
    const heading = Math.atan2(x, z);
    const first = shoreline(parent, heading) - 0.75;
    const last = length - shoreline(id, heading + Math.PI) + 1.05;
    return { from, x, z, first, last, heading };
}

export function padOf(id: Destination) {
    const route = routeTo(id);
    const offset = parentOf(id) === 'origin' ? 2.83 : route.first - 0.2;
    return { x: route.from.x + route.x * offset, z: route.from.z + route.z * offset };
}

export function entryOf(id: IslandId) {
    if (id === 'origin') return { x: 0, z: 1.25 };
    const route = routeTo(id);
    return { x: route.from.x + route.x * route.last, z: route.from.z + route.z * route.last };
}

/** Each inner island owns the ocean sector halfway to its neighbors. */
export function oceanSector(id: Destination) {
    const full = Math.PI * 2;
    const bearings = innerIslands
        .map((other) => (angleOf(other) + full) % full)
        .sort((a, b) => a - b);
    const center = (angleOf(id) + full) % full;
    const i = bearings.indexOf(center);
    const previous = bearings[(i + bearings.length - 1) % bearings.length];
    const next = bearings[(i + 1) % bearings.length];
    const before = ((center - previous + full) % full) / 2;
    const after = ((next - center + full) % full) / 2;
    return { start: center - before, span: before + after };
}

/** The same coastline drives both the rendered top and the player's walkable edge. */
export function shoreline(id: IslandId, angle: number) {
    const index = islands.indexOf(id);
    return (
        atlas[id].radius *
        (1 +
            0.047 * Math.sin(angle * 3 + index) +
            0.048 * Math.cos(angle * ((index % 3) + 4) - index) +
            0.025 * Math.sin(angle * 9 + index * 0.62))
    );
}
