import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { artifactPath } from './artifact-path.mjs';
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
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
    await page.goto('http://localhost:5186/');
    await page.getByRole('button', { name: '开始聆听', exact: true }).click();
    await page.getByRole('button', { name: '继续探索', exact: true }).click();
    await page.getByRole('button', { name: '自由创作', exact: true }).click();
    await page.waitForTimeout(1200);
    await page.mouse.click(550, 300);
    await page.waitForTimeout(100);
    await page.keyboard.press('1');
    await expect(page.locator('#modal-dialogue')).toBeVisible();
    await page.keyboard.press('e');
    await expect(page.locator('#modal-dialogue')).toContainText('C4 + E4 + G4');
    await page.keyboard.press('7');
    await expect(page.locator('#modal-region')).toContainText('Diminished');
    await expect(page.locator('#modal-dialogue')).toContainText('C Major');
    await page.keyboard.press('Enter');
    await page.keyboard.press('e');
    await page.keyboard.press('Enter');
    await page.keyboard.press('e');
    await page.keyboard.press('Enter');
    await page.keyboard.press('e');
    await expect(page.locator('#modal-dialogue')).toContainText('B Diminished');
    await page.getByRole('button', { name: '保留和弦', exact: true }).click();
    await page.getByRole('button', { name: '加入序列', exact: true }).click();
    const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('resonance-composition-v1')),
    );
    assert.deepEqual(
        saved.notes.map((n) => n.pitch),
        [71, 74, 77],
    );
    assert.equal(saved.sequence.length, 1);
    await page.getByRole('button', { name: '保留和弦', exact: true }).click();
    assert.equal(await page.locator('[data-creation-note]').count(), 3);
    await page.screenshot({ path: artifactPath('modal', 'chord.png') });
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    await page.keyboard.press('7');
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    await page.getByRole('button', { name: '回看和弦知识', exact: true }).click();
    await expect(page.locator('#modal-dialogue')).toBeVisible();
    await page.getByRole('button', { name: '切换到手动种音', exact: true }).click();
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    await page.getByRole('button', { name: '探索调式区域', exact: true }).click();
    // Close the review, then explore actual surface sectors through camera movement.
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    const regions = new Set([(await page.locator('#modal-region').textContent()).split(' · ')[0]]);
    for (let i = 0; i < 8; i++) {
        await page.mouse.move(300, 650);
        await page.mouse.down();
        await page.mouse.move(520, 650, { steps: 12 });
        await page.mouse.up();
        await page.waitForTimeout(600);
        await page.mouse.click(600, 580);
        await page.waitForTimeout(100);
        regions.add((await page.locator('#modal-region').textContent()).split(' · ')[0]);
    }
    await page.screenshot({ path: artifactPath('modal', 'regions.png') });
    assert.equal(regions.size, 3, JSON.stringify([...regions]));
    assert.deepEqual(errors, []);
    console.log(
        'PASS modal regions, keyboard triads, dialogue queue/review, diminished save and sequence',
    );
} finally {
    await browser.close();
}
