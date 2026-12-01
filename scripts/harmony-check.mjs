import { artifactPath } from './artifact-path.mjs';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1000, height: 750 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
});
try {
    await page.goto(process.env.RESONANCE_URL || 'http://localhost:5175/harmony.html');
    await page.getByText('开始聆听', { exact: true }).click();
    await page.waitForTimeout(1500);
    const label = page.locator('#interval-label');
    assert.match(await label.textContent(), /C Major/);
    await page.locator('canvas').focus();
    await page.keyboard.press('ArrowDown');
    assert.match(await label.textContent(), /C Minor/);
    assert.match(await page.locator('#note-label').textContent(), /Eb4/);
    await page.keyboard.press('ArrowUp');
    assert.match(await label.textContent(), /C Major/);
    assert.match(await page.locator('#edge-0').textContent(), /M3/);
    assert.match(await page.locator('#edge-2').textContent(), /P5/);
    const box = await page.locator('#note-label').boundingBox();
    let found = false;
    for (let offset = 15; offset < 90; offset += 8) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height + offset);
        if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
            found = true;
            await page.mouse.down();
            await page.mouse.move(box.x + box.width / 2, box.y + box.height + offset + 70, {
                steps: 10,
            });
            await page.mouse.up();
            break;
        }
    }
    assert(found, 'movable crystal must be raycastable');
    assert.match(await label.textContent(), /C Minor/, 'drag must change the chord');
    assert.match(await page.locator('#edge-0').textContent(), /m3/);
    assert.match(await page.locator('#edge-1').textContent(), /M3/);
    await page.getByRole('button', { name: '重置 C Major' }).click();
    assert.match(await label.textContent(), /C Major/);
    await page.getByRole('button', { name: '静音', exact: true }).click();
    assert.equal(
        await page.getByRole('button', { name: '开启声音' }).getAttribute('aria-pressed'),
        'true',
    );
    const fps = await page.evaluate(
        () =>
            new Promise((resolve) => {
                const start = performance.now();
                let frames = 0;
                function tick() {
                    if (++frames >= 30) resolve(30000 / (performance.now() - start));
                    else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            }),
    );
    await page.screenshot({
        path: artifactPath('screenshots', 'harmony-preview.png'),
        timeout: 120000,
    });
    assert.deepEqual(errors, []);
    console.log(
        `Harmony checks passed: Major/Minor, interval edges, mouse drag, reset, mute, no console errors. Software WebGL: ${fps.toFixed(1)} FPS.`,
    );
} finally {
    await browser.close();
}
