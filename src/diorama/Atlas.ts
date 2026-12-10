export const destinations = [
    'classical',
    'bebop',
    'blues',
    'bossa',
    'electronic',
    'cinematic',
] as const;
export type Destination = (typeof destinations)[number];
export type IslandId = 'origin' | Destination;
export const islands: readonly IslandId[] = ['origin', ...destinations];

interface Place {
    title: string;
    chinese: string;
    angle: number;
    radius: number;
    color: string;
    soil: string;
    accent: string;
}

export const atlas: Record<IslandId, Place> = {
    origin: {
        title: 'Origin Island',
        chinese: '起源岛',
        angle: 0,
        radius: 3.6,
        color: '#8faa70',
        soil: '#967554',
        accent: '#edcf8e',
    },
    classical: {
        title: 'Classical Garden',
        chinese: '古典花园',
        angle: -120,
        radius: 4.45,
        color: '#9cb278',
        soil: '#a79377',
        accent: '#e0bd83',
    },
    bebop: {
        title: 'Bebop District',
        chinese: '比波普街区',
        angle: 180,
        radius: 4.15,
        color: '#ac8f79',
        soil: '#89695b',
        accent: '#e8a06c',
    },
    blues: {
        title: 'Blues Canyon',
        chinese: '蓝调峡谷',
        angle: -60,
        radius: 4.55,
        color: '#c39368',
        soil: '#a5674d',
        accent: '#edbc76',
    },
    bossa: {
        title: 'Bossa Coast',
        chinese: '波萨海岸',
        angle: 60,
        radius: 4.42,
        color: '#b3bd8c',
        soil: '#ad9374',
        accent: '#86d3bd',
    },
    electronic: {
        title: 'Electronic Realm',
        chinese: '电子声境',
        angle: 120,
        radius: 4.25,
        color: '#879b94',
        soil: '#7d8176',
        accent: '#9bcccf',
    },
    cinematic: {
        title: 'Cinematic Valley',
        chinese: '电影声谷',
        angle: 0,
        radius: 4.5,
        color: '#99a59a',
        soil: '#767d7f',
        accent: '#c1badf',
    },
};
export const ringRadius = 9.1;
export const angleOf = (id: IslandId) => (atlas[id].angle * Math.PI) / 180;
export function centerOf(id: IslandId) {
    const distance = id === 'origin' ? 0 : ringRadius;
    return { x: Math.sin(angleOf(id)) * distance, z: Math.cos(angleOf(id)) * distance };
}
export function padOf(id: Destination) {
    return { x: Math.sin(angleOf(id)) * 2.83, z: Math.cos(angleOf(id)) * 2.83 };
}
export function entryOf(id: IslandId) {
    if (id === 'origin') return { x: 0, z: 1.25 };
    const distance = ringRadius - atlas[id].radius + 1.05;
    return { x: Math.sin(angleOf(id)) * distance, z: Math.cos(angleOf(id)) * distance };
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
