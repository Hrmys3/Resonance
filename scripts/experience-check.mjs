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
    await page.goto(process.env.RESONANCE_URL || 'http://localhost:5183/experience.html');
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
    const originalCanvas = await page.locator('canvas').elementHandle();
    await page.getByRole('link', { name: '试试构建挑战' }).click();
    assert(page.url().endsWith('/experience.html'));
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await page.getByRole('button', { name: '听目标' }).click();
    await keys('ArrowUp', 5);
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /已形成/);
    await page.getByRole('button', { name: '构建 C Major', exact: true }).click();
    await page.getByRole('button', { name: '验证结构' }).click();
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await keys('ArrowUp', 2);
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
    await keys('ArrowUp', 1);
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

    assert(
        await page.evaluate(
            (canvas) => canvas === document.querySelector('canvas'),
            originalCanvas,
        ),
    );
    await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.growth) === 1);
    await page.screenshot({ path: artifactPath('screenshots', 'experience-preview.png') });
    await page.getByRole('button', { name: '重新开始' }).click();
    await title(/触碰/);
    await page.waitForFunction(() => Number(document.querySelector('canvas').dataset.growth) === 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-learning-v2')), null);
    assert.deepEqual(errors, []);
    console.log(
        `Vertical slice passed: same canvas, discovery, two lessons, two challenges, growth and restart; ${fps.toFixed(1)} software WebGL FPS.`,
    );
} finally {
    await browser.close();
}
