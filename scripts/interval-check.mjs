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
    await page.goto(process.env.RESONANCE_URL || 'http://localhost:5174/interval.html');
    await page.getByText('开始聆听', { exact: true }).click();
    await page.waitForTimeout(1500);
    const label = page.locator('#interval-label');
    assert.match(await label.textContent(), /M3/);
    await page.locator('canvas').focus();
    await page.keyboard.press('ArrowDown');
    assert.match(await label.textContent(), /m3/);
    assert.match(await page.locator('#note-label').textContent(), /Eb4/);
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp');
    assert.match(await label.textContent(), /P5/);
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
    assert.doesNotMatch(await label.textContent(), /P5/, 'drag must change interval');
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
        path: artifactPath('screenshots', 'interval-preview.png'),
        timeout: 120000,
    });
    assert.deepEqual(errors, []);
    console.log(
        `Interval checks passed: MIDI labels, keyboard m3/M3/P5, raycast drag, mute, no console errors. Software WebGL: ${fps.toFixed(1)} FPS.`,
    );
} finally {
    await browser.close();
}
