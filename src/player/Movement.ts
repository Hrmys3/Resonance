/** Walkable footprints match the island, grown continent, and connecting bridge. */
export function walkable(x: number, z: number, growth: number) {
    if (Math.hypot(x, z) <= 4.35) return true;
    if (growth < 0.5) return false;
    if (x >= 3.5 && x <= 8 && Math.abs(z) <= 0.65) return true;
    const radius = growth >= 0.99 ? 5.7 : 1.5;
    return Math.hypot(x - 8, z + (growth >= 0.99 ? 1 : 0)) <= radius;
}
export function triggerDistance(
    player: readonly number[],
    object: readonly number[],
    center?: readonly number[],
) {
    if (!center) return Math.hypot(player[0] - object[0], player[2] - object[2]);
    const a = player.map((n, i) => n - center[i]);
    const b = object.map((n, i) => n - center[i]);
    const dot = a.reduce((sum, n, i) => sum + n * b[i], 0) / (Math.hypot(...a) * Math.hypot(...b));
    return Math.acos(Math.max(-1, Math.min(1, dot))) * Math.hypot(...a);
}
