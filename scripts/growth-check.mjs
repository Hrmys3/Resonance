import { artifactPath } from './artifact-path.mjs';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
});
async function keys(n) {
    await page.locator('canvas').focus();
    for (let i = 0; i < n; i++) await page.keyboard.press('ArrowUp');
}
try {
    await page.goto('http://localhost:5182/challenge.html');
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await page.getByRole('button', { name: '听目标' }).click();
    await keys(5);
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /已形成/);
    await page.waitForFunction(
        () => Number(document.querySelector('canvas').dataset.growth) >= 0.55,
    );
    assert.equal(await page.locator('canvas').getAttribute('data-stage'), 'INTERVALS');
    await page.getByRole('button', { name: '构建 C Major', exact: true }).click();
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await keys(2);
    await page.waitForTimeout(900);
    const box = await page.locator('#fifth-label').boundingBox();
    let selected = false;
    for (let offset = 10; offset < 90; offset += 6) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height + offset);
        if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
            await page.mouse.click(box.x + box.width / 2, box.y + box.height + offset);
            await page.waitForTimeout(50);
            if ((await page.locator('#fifth-label').textContent()).includes('已选中')) {
                selected = true;
                break;
            }
        }
    }
    assert(selected);
    await keys(1);
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /已形成/);
    assert.deepEqual(
        await page.evaluate(() => JSON.parse(localStorage.getItem('resonance-challenges-v2'))),
        ['interval', 'chord'],
    );
    const fps = await page.evaluate(
        () =>
            new Promise((resolve) => {
                const start = performance.now();
                let f = 0;
                function tick() {
                    if (++f === 30) resolve(30000 / (performance.now() - start));
                    else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            }),
    );
    await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.growth) === 1);
    assert.equal(await page.locator('canvas').getAttribute('data-stage'), 'TRIADS');
    await page.screenshot({ path: artifactPath('screenshots', 'growth-preview.png') });
    await page.getByRole('button', { name: '重新挑战' }).click();
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-challenges-v2')), null);
    await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.growth) === 0);
    assert.deepEqual(errors, []);
    console.log(
        `Growth flow passed: incorrect/correct, selection, interval, triad, replay, persistence, reset. Software WebGL ${fps.toFixed(1)} FPS.`,
    );
} finally {
    await browser.close();
}
