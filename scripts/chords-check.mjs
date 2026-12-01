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
async function clickCrystal(selector) {
    const box = await page.locator(selector).boundingBox();
    for (let offset = 12; offset < 85; offset += 5) {
        const x = box.x + box.width / 2,
            y = box.y + box.height + offset;
        await page.mouse.move(x, y);
        if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
            await page.mouse.click(x, y);
            return;
        }
    }
    throw Error(`No crystal for ${selector}`);
}
try {
    await page.addInitScript(() => {
        localStorage.setItem(
            'resonance-learning-v2',
            JSON.stringify({ completedLessons: ['intervals', 'triads'] }),
        );
        localStorage.setItem('resonance-growth-v2', '3');
        localStorage.setItem('resonance-scale-v2', 'complete');
    });
    await page.goto('http://localhost:5184/experience.html');
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.growth === '1.0000');
    await page.waitForTimeout(1500);
    await clickCrystal('#scale-entry');
    await page.getByRole('button', { name: '上行试听' }).waitFor();
    await page.waitForTimeout(3500);
    await page.getByRole('button', { name: '探索和弦结构' }).click();
    await page.waitForTimeout(3500);
    assert.equal(await page.locator('[data-chord-note]').count(), 12);
    for (const [degree, name] of [
        ['I', 'C Major'],
        ['IV', 'F Major'],
        ['V', 'G Major'],
        ['vi', 'A Minor'],
    ]) {
        await clickCrystal(`[data-chord-note="${degree}-0"]`);
        await page.waitForTimeout(300);
        assert.ok((await page.locator('#chord-name').textContent()).includes(name));
        await page.getByRole('button', { name: '拆开', exact: true }).click();
        await page.waitForTimeout(1000);
        for (const voice of [0, 1, 2]) {
            await clickCrystal(`[data-chord-note="${degree}-${voice}"]`);
        }
        await page.getByRole('button', { name: '组合', exact: true }).click();
        await page.waitForTimeout(1000);
    }
    assert.equal(
        await page.evaluate(() => localStorage.getItem('resonance-chords-v2')),
        'complete',
    );
    const fps = await page.evaluate(
        () =>
            new Promise((resolve) => {
                const start = performance.now();
                let count = 0;
                function frame() {
                    if (++count === 30) resolve(30000 / (performance.now() - start));
                    else requestAnimationFrame(frame);
                }
                requestAnimationFrame(frame);
            }),
    );
    console.log(`Software WebGL: ${fps.toFixed(1)} FPS`);
    await page.screenshot({ path: artifactPath('screenshots', 'chords-preview.png') });
    await page.getByRole('button', { name: '返回音阶' }).click();
    assert.equal(await page.locator('#chord-panel').isVisible(), false);
    await page.getByRole('button', { name: '探索和弦结构' }).click();
    assert.ok((await page.locator('#chord-status').textContent()).includes('你已探索'));
    await page.reload();
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.waitForFunction(() => document.querySelector('canvas').dataset.growth === '1.0000');
    await page.waitForTimeout(1500);
    await clickCrystal('#scale-entry');
    await page.getByRole('button', { name: '探索和弦结构' }).click();
    assert.ok((await page.locator('#chord-status').textContent()).includes('你已探索'));
    await page.getByRole('button', { name: '重新开始' }).click();
    assert.equal(await page.locator('#chord-panel').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-chords-v2')), null);
    assert.equal(await page.getByRole('button', { name: '上行试听' }).isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(
        'Chord region passed: four structures, decomposition, individual notes, recombination, navigation and reset.',
    );
} finally {
    await browser.close();
}
