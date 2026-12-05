import { walkTo } from './player-navigation.mjs';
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
    const target = async (index) =>
        (await page.locator(`[data-player-note="${index}"]`).getAttribute('data-world-position'))
            .split(',')
            .map(Number);
    await walkTo(page, await target(0), true);
    await page.keyboard.press('1');
    await expect(page.locator('#modal-dialogue')).toBeVisible();
    await page.keyboard.press('e');
    await expect(page.locator('#modal-dialogue')).toContainText('C4 + E4 + G4');
    await walkTo(page, await target(6), true);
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
    // Actual walking determines the region; camera orbit alone does not change it.
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    const regions = new Set();
    for (const index of [3, 13, 23, 53, 43, 33, 63, 73, 83]) {
        await walkTo(page, await target(index), true);
        regions.add((await page.locator('#modal-region').textContent()).split(' · ')[0]);
        await page.keyboard.press('1');
        await expect(page.locator('#modal-region')).toContainText(
            {
                3: 'C Major',
                13: 'A Minor',
                23: 'D Minor',
                33: 'E Minor',
                43: 'D Major',
                53: 'G Major',
                63: 'B Diminished',
                73: 'E Minor',
                83: 'A Minor',
            }[index],
        );
    }
    await page.keyboard.press('Shift+Digit1');
    await expect(page.locator('#modal-region')).toContainText('Minor Major 7');
    await page.keyboard.press('Digit1');
    await expect(page.locator('#modal-region')).not.toContainText('Minor Major 7');
    await page.locator('#modal-chord-mode').click();
    await expect(page.locator('#modal-chord-mode')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(page.locator('#modal-region')).toContainText('7');
    await expect(page.locator('#modal-transition-replay')).toBeEnabled();
    await page.locator('#modal-transition-replay').click();
    await page.screenshot({ path: artifactPath('modal', 'regions.png') });
    assert.equal(regions.size, 9, JSON.stringify([...regions]));
    assert.deepEqual(errors, []);
    console.log(
        'PASS nine regions, triads/sevenths, overhead mode, transition replay, dialogue queue/review and saved sequence',
    );
} finally {
    await browser.close();
}
