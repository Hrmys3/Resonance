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
async function touch(label) {
    await page.waitForTimeout(700);
    const before = await page.locator('h1').textContent();
    const box = await page.locator(label).boundingBox();
    for (let offset = 10; offset < 90; offset += 6) {
        const x = box.x + box.width / 2;
        const y = box.y + box.height + offset;
        await page.mouse.move(x, y);
        if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
            await page.mouse.click(x, y);
            if ((await page.locator('h1').textContent()) !== before) return;
        }
    }
    throw Error(`Unable to touch ${label}`);
}
async function title(pattern) {
    assert.match(await page.locator('h1').textContent(), pattern);
}
async function keys(key, count) {
    await page.locator('canvas').focus();
    for (let i = 0; i < count; i++) await page.keyboard.press(key);
}
try {
    await page.goto(process.env.RESONANCE_URL || 'http://localhost:5180/learn.html');
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.waitForTimeout(1000);
    await title(/触碰/);
    assert.equal(await page.locator('#fifth-label').isVisible(), false);
    await page.getByRole('button', { name: '重听结构' }).click();
    await title(/触碰/);
    await touch('#note-label');
    await title(/音程/);
    await touch('#root-label');
    await title(/大三度/);
    await keys('ArrowUp', 2);
    await title(/纯五度/);
    await keys('ArrowUp', 3);
    await title(/小三度/);
    await keys('ArrowDown', 4);
    await title(/三种距离/);
    await page.getByRole('button', { name: '连接第三个音' }).click();
    await page.waitForTimeout(1800);
    await title(/形成结构/);
    await touch('#fifth-label');
    await title(/C Major/);
    await page.getByRole('button', { name: '重听结构' }).click();
    await title(/移动三音/);
    await keys('ArrowDown', 1);
    await title(/再听/);
    await keys('ArrowUp', 1);
    await title(/从距离/);
    const progress = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('resonance-learning-v2')),
    );
    assert.deepEqual(progress.completedLessons, ['intervals', 'triads']);
    await page.reload();
    await title(/从距离/);
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.screenshot({
        path: artifactPath('screenshots', 'learning-preview.png'),
        timeout: 120000,
    });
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
    await page.getByRole('button', { name: '重置学习' }).click();
    await title(/触碰/);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-learning-v2')), null);
    assert.deepEqual(errors, []);
    console.log(
        `Learning flow passed: discovery, intervals, triads, persistence, reset, no console errors. Software WebGL ${fps.toFixed(1)} FPS.`,
    );
} finally {
    await browser.close();
}
