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
async function select(id) {
    const box = await page.locator(`[data-creation-note="${id}"]`).boundingBox();
    assert.ok(box);
    const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
    for (let radius = 0; radius < 65; radius += 6) {
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
            const px = x + Math.cos(angle) * radius,
                py = y + Math.sin(angle) * radius;
            await page.mouse.move(px, py);
            if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
                await page.mouse.click(px, py);
                return;
            }
        }
    }
    throw Error(`Crystal ${id} not found`);
}
try {
    await page.addInitScript(() => {
        localStorage.setItem(
            'resonance-learning-v2',
            JSON.stringify({ completedLessons: ['intervals', 'triads'] }),
        );
        localStorage.setItem('resonance-growth-v2', '3');
        for (const name of ['scale', 'chords', 'progression', 'planet'])
            localStorage.setItem(`resonance-${name}-v2`, 'complete');
    });
    await page.goto('http://localhost:5184/experience.html');
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.getByRole('button', { name: '继续探索' }).click();
    await page.getByRole('button', { name: '自由创作', exact: true }).click();
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('canvas').getAttribute('data-stage'), 'CREATION');
    for (const [pitch, x, y] of [
        [60, 420, 400],
        [64, 500, 360],
        [67, 560, 420],
        [65, 540, 520],
        [69, 620, 480],
        [72, 620, 390],
    ]) {
        await page.getByLabel('音高', { exact: true }).selectOption(String(pitch));
        await page.mouse.click(x, y);
        await page.waitForTimeout(300);
    }
    assert.equal(await page.locator('#creation-panel').getAttribute('data-notes'), '6');
    await page.getByRole('button', { name: '放置音符：开' }).click();
    await page.waitForTimeout(1800);
    for (const ids of [
        [0, 1, 2],
        [3, 4, 5],
    ]) {
        await page.getByRole('button', { name: '取消选择', exact: true }).click();
        for (const id of ids) await select(id);
        await page.getByRole('button', { name: '组合和弦', exact: true }).click();
        await page.getByRole('button', { name: '加入序列' }).click();
    }
    assert.equal(await page.locator('#creation-panel').getAttribute('data-chords'), '2');
    assert.equal(await page.locator('#creation-panel').getAttribute('data-sequence'), '2');
    assert.equal(await page.locator('#creation-sequence').textContent(), 'C Major → F Major');
    await page.getByRole('button', { name: '播放作品' }).click();
    assert.equal(await page.locator('#creation-panel').getAttribute('data-playing'), 'true');
    await page.waitForFunction(
        () => document.querySelector('#creation-panel').dataset.playing === 'false',
    );
    await page.getByRole('button', { name: '播放作品' }).click();
    await page.getByRole('button', { name: '停止作品' }).click();
    assert.equal(await page.locator('#creation-panel').getAttribute('data-playing'), 'false');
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
    await page.screenshot({ path: artifactPath('screenshots', 'creation-preview.png') });
    await page.getByRole('button', { name: '取消选择', exact: true }).click();
    await select(1);
    await page.getByLabel('音高', { exact: true }).selectOption('62');
    await page.getByRole('button', { name: '修改选中音高' }).click();
    assert.equal(await page.locator('[data-creation-note="1"]').textContent(), 'D4');
    assert.equal(await page.locator('#creation-panel').getAttribute('data-chords'), '1');
    assert.equal(await page.locator('#creation-panel').getAttribute('data-sequence'), '1');
    await page.getByRole('button', { name: '放置音符：关' }).click();
    await page.mouse.move(420, 500);
    await page.mouse.down();
    await page.mouse.move(390, 530, { steps: 8 });
    await page.mouse.up();
    assert.equal(await page.locator('#creation-panel').getAttribute('data-notes'), '6');
    await page.getByRole('button', { name: '返回探索' }).click();
    await page.getByRole('button', { name: '自由创作', exact: true }).click();
    assert.equal(await page.locator('#creation-panel').getAttribute('data-notes'), '6');
    await page.getByRole('button', { name: '清空作品' }).click();
    assert.equal(await page.locator('[data-creation-note]').count(), 0);
    assert.equal(await page.locator('#creation-panel').getAttribute('data-sequence'), '0');
    await page.getByRole('button', { name: '重新开始' }).click();
    assert.equal(await page.locator('#creation-panel').isVisible(), false);
    assert.equal(await page.locator('#creation-entry').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(
        'Creation passed: surface placement, chord selection, sequence, playback, pitch edit, drag, exit, clear and reset.',
    );
} finally {
    await browser.close();
}
