import { walkTo } from './player-navigation.mjs';
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { artifactPath } from './artifact-path.mjs';
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 1200, height: 850 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const pos = () =>
    page
        .locator('canvas')
        .getAttribute('data-player-position')
        .then((s) => s.split(',').map(Number));
async function button(name) {
    await page.getByRole('button', { name, exact: true }).click();
}

try {
    await page.goto('http://localhost:5186/');
    await button('开始聆听');
    await page.waitForTimeout(1400);
    await page.keyboard.press('1');
    await expect(page.locator('h1')).toHaveText('触碰一束光。');
    await walkTo(page, [-3, 0, 1]);
    await page.keyboard.press('Space');
    await expect(page.locator('h1')).toContainText('音程');
    await page.keyboard.press('Space');
    await expect(page.locator('h1')).toContainText('大三度');
    await page.keyboard.down('a');
    await page.waitForTimeout(2500);
    await page.keyboard.up('a');
    assert.ok(Math.hypot((await pos())[0], (await pos())[2]) <= 4.36);
    await page.screenshot({ path: artifactPath('player', 'island.png') });
    console.log(
        'PASS WASD walking, island boundary, range restriction, Space directly below crystal',
    );
    await page.evaluate(() => {
        localStorage.setItem(
            'resonance-learning-v2',
            JSON.stringify({ completedLessons: ['intervals', 'triads'] }),
        );
        localStorage.setItem('resonance-growth-v2', '3');
        for (const name of ['scale', 'chords', 'progression', 'planet'])
            localStorage.setItem(`resonance-${name}-v2`, 'complete');
    });
    await page.reload();
    await button('开始聆听');
    await button('继续探索');
    await button('自由创作');
    await page.waitForTimeout(1600);
    const target = (
        await page.locator('[data-player-note="3"]').getAttribute('data-world-position')
    )
        .split(',')
        .map(Number);
    await walkTo(page, target, true);
    await page.keyboard.press('Space');
    await expect(page.locator('#modal-dialogue')).toBeVisible();
    await expect(page.locator('#modal-region')).toContainText('F Major');
    await page.keyboard.press('4');
    await expect(page.locator('#modal-region')).toContainText('F Major');
    await page.keyboard.press('7');
    await expect(page.locator('#modal-region')).toContainText('Diminished');
    await page.keyboard.press('4');
    await expect(page.locator('#modal-region')).toContainText('F Major');
    await button('保留和弦');
    assert.equal(await page.locator('[data-creation-note]').count(), 3);
    await page.screenshot({ path: artifactPath('player', 'planet.png') });
    const distant = await page.locator('[data-player-note="6"]').boundingBox();
    assert.ok(
        Number(await page.locator('[data-player-note="6"]').getAttribute('data-distance')) > 3,
    );
    await page.mouse.click(distant.x + distant.width / 2, distant.y + distant.height / 2 + 24);
    await expect(page.locator('#modal-region')).toContainText('Diminished');
    for (let i = 0; i < 12; i++) await page.keyboard.press('Enter');
    await page.keyboard.down('w');
    await page.waitForTimeout(7000);
    await page.keyboard.up('w');
    const p = await pos();
    assert.ok(Math.abs(Math.hypot(p[0] - 5, p[1] + 8, p[2]) - 10.12) < 0.02);
    await button('返回探索');
    await page.keyboard.press('Space');
    assert.deepEqual(errors, []);
    console.log(
        'PASS sphere walking, region-wide numbered note, overhead chord, retention and exploration',
    );
} catch (error) {
    await page.screenshot({ path: artifactPath('player', 'failure.png') });
    throw error;
} finally {
    await browser.close();
}
