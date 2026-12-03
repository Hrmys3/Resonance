export async function walkTo(page, target, spherical = false) {
    const pos = async () =>
        (await page.locator('canvas').getAttribute('data-player-position')).split(',').map(Number);
    for (let step = 0; step < 220; step++) {
        if ((await page.locator('body').getAttribute('data-chapter')) === 'forming') return;
        const p = await pos();
        const c = (await page.locator('canvas').getAttribute('data-camera-position'))
            .split(',')
            .map(Number);
        const normal = spherical ? p.map((v, i) => v - [5, -8, 0][i]) : [0, 1, 0];
        const normalize = (v) => {
            const l = Math.hypot(...v);
            return v.map((n) => n / l);
        };
        const n = normalize(normal);
        const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
        const tangent = (v) => v.map((x, i) => x - n[i] * dot(v, n));
        const delta = tangent(target.map((v, i) => v - p[i]));
        if (Math.hypot(...delta) < 0.5) return;
        const view = normalize(tangent(c.map((v, i) => v - p[i])));
        const right = [
            n[1] * view[2] - n[2] * view[1],
            n[2] * view[0] - n[0] * view[2],
            n[0] * view[1] - n[1] * view[0],
        ];
        const x = dot(delta, right),
            z = dot(delta, view);
        const key = Math.abs(x) > Math.abs(z) ? (x > 0 ? 'd' : 'a') : z > 0 ? 's' : 'w';
        await page.keyboard.down(key);
        await page.waitForTimeout(110);
        await page.keyboard.up(key);
    }
    throw Error(`Cannot walk to ${target}; at ${await pos()}`);
}
