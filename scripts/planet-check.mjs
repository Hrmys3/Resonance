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
        localStorage.setItem('resonance-chords-v2', 'complete');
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
    await page.getByRole('button', { name: '探索音乐路径' }).click();
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: '重听进行' }).click();
    await page.waitForFunction(
        () => document.querySelector('#path-panel').dataset.station === 'IV',
    );
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-progression-v2')), null);
    await page.getByRole('button', { name: '开始顺序挑战' }).click();
    await clickCrystal('[data-chord-note="IV-0"]');
    assert.ok((await page.locator('#path-status').textContent()).includes('再试'));
    await page.getByRole('button', { name: '开始顺序挑战' }).click();
    await page.keyboard.down('w');
    await page.waitForFunction(
        () => localStorage.getItem('resonance-progression-v2') === 'complete',
        { timeout: 20000 },
    );
    await page.keyboard.up('w');
    await page.waitForFunction(
        () => Number(document.querySelector('#planet-panel').dataset.progress) > 0.2,
    );
    assert.ok(Number(await page.locator('#planet-panel').getAttribute('data-progress')) < 1);
    await page.screenshot({ path: artifactPath('screenshots', 'planet-forming-preview.png') });
    await page.waitForFunction(() => localStorage.getItem('resonance-planet-v2') === 'complete');
    assert.equal(await page.locator('canvas').getAttribute('data-stage'), 'PLANET');
    await page.getByRole('button', { name: '继续探索' }).click();
    await page.mouse.move(550, 440);
    await page.mouse.click(550, 440);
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
    await page.screenshot({ path: artifactPath('screenshots', 'planet-preview.png') });
    await page.reload();
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.getByRole('button', { name: '继续探索' }).waitFor();
    assert.equal(
        await page.evaluate(() => localStorage.getItem('resonance-planet-v2')),
        'complete',
    );
    await page.getByRole('button', { name: '重新开始' }).click();
    assert.equal(await page.locator('#planet-panel').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-planet-v2')), null);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-progression-v2')), null);
    // An interrupted formation resumes after audio is unlocked, then reset cancels it.
    await page.evaluate(() => {
        localStorage.setItem('resonance-progression-v2', 'complete');
        localStorage.setItem('resonance-planet-v2', 'forming');
    });
    await page.reload();
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.waitForFunction(
        () => Number(document.querySelector('#planet-panel').dataset.progress) > 0.1,
    );
    await page.getByRole('button', { name: '重新开始' }).click();
    await page.waitForTimeout(1000);
    assert.equal(await page.locator('#planet-panel').isVisible(), false);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-planet-v2')), null);
    assert.deepEqual(errors, []);
    console.log(
        'Planet passed: progression trigger, animated growth, completion, continued exploration, reload, interrupted recovery and reset.',
    );
} finally {
    await browser.close();
}
