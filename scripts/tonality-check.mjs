import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { artifactPath } from './artifact-path.mjs';
import { walkTo } from './player-navigation.mjs';

const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 850 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const button = (name) => page.getByRole('button', { name, exact: true }).click();
const storage = () => page.evaluate(() => localStorage.getItem('resonance-region-tonalities-v1'));
try {
    await page.goto('http://localhost:5186/');
    await button('开始聆听');
    await page.keyboard.press('r');
    await expect(page.locator('#tonality-overlay')).toBeHidden();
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
    await expect(page.locator('[data-player-note]')).toHaveCount(90);
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.keyboard.press('Escape');
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    await page.waitForTimeout(300);
    await expect(page.locator('#modal-dialogue')).toBeHidden();
    for (const [key, name] of [
        ['8', 'C Minor'],
        ['9', 'Ab Major'],
        ['0', 'F Minor'],
    ]) {
        await page.keyboard.press(key);
        await expect(page.locator('#modal-region')).toContainText(name);
    }
    await page.keyboard.press('Shift+Digit0');
    await expect(page.locator('#modal-region')).toContainText('Minor 7');
    await button('保留和弦');
    const composition = await page.evaluate(() => localStorage.getItem('resonance-composition-v1'));
    await page.keyboard.press('r');
    await expect(page.locator('#tonality-overlay')).toBeVisible();
    const before = await page.locator('#modal-region').textContent();
    await page.keyboard.press('0'); // A tonic, retain Ionian during audition.
    await expect(page.locator('#tonality-description')).toContainText('A 大调');
    await expect(page.locator('[data-midi="69"]')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('[data-midi="73"]')).toHaveAttribute('data-active', 'true');
    assert.equal(await page.locator('#modal-region').textContent(), before);
    assert.equal(await storage(), null);
    const position = await page.locator('canvas').getAttribute('data-player-position');
    await page.keyboard.down('w');
    await page.waitForTimeout(300);
    await page.keyboard.up('w');
    assert.equal(await page.locator('canvas').getAttribute('data-player-position'), position);
    await page.keyboard.press('Enter');
    await expect(page.locator('#tonality-overlay')).toHaveAttribute('data-step', 'mode');
    await page.keyboard.press('8'); // Harmonic minor.
    await expect(page.locator('#tonality-description')).toContainText('A 和声小调');
    await page.keyboard.press('e');
    await expect(page.locator('#tonality-overlay')).toBeHidden();
    await expect(page.locator('#modal-region')).toContainText('A 和声小调');
    const saved = JSON.parse(await storage());
    assert.deepEqual(saved[0], { tonic: 9, mode: 7 });
    assert.deepEqual(saved[1], { tonic: 9, mode: 1 });
    assert.equal(
        await page.evaluate(() => localStorage.getItem('resonance-composition-v1')),
        composition,
    );
    await page.keyboard.press('0');
    await expect(page.locator('#modal-region')).toContainText('B Major');
    await page.keyboard.press('Shift+Digit0');
    await expect(page.locator('#modal-region')).toContainText('B Dominant 7');
    await page.keyboard.press('r');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#tonality-overlay')).toHaveAttribute('data-page', '1');
    await page.keyboard.press('2');
    await expect(page.locator('#tonality-description')).toContainText('B 和声小调');
    await page.keyboard.press('Enter');
    await page.keyboard.press('1');
    await page.keyboard.press('Escape');
    assert.deepEqual(JSON.parse(await storage()), saved);
    await page.keyboard.press('1');
    await expect(page.locator('#modal-region')).toContainText('A Minor');
    // New tenth crystal remains accessible through actual ground movement and Space.
    const target = (
        await page.locator('[data-player-note="9"]').getAttribute('data-world-position')
    )
        .split(',')
        .map(Number);
    await page.keyboard.press('Escape');
    await walkTo(page, target, true);
    await page.keyboard.press('Space');
    await expect(page.locator('#modal-region')).toContainText('B Major');
    await page.screenshot({ path: artifactPath('tonality', 'ten-chords.png') });
    await page.reload();
    await button('开始聆听');
    await button('继续探索');
    await button('自由创作');
    await page.keyboard.press('1');
    await expect(page.locator('#modal-region')).toContainText('A 和声小调');
    await button('清空作品');
    assert.deepEqual(JSON.parse(await storage()), saved);
    await button('切换到手动种音');
    await page.keyboard.press('r');
    await expect(page.locator('#tonality-overlay')).toBeVisible();
    await page.screenshot({ path: artifactPath('tonality', 'selection.png') });
    await page.keyboard.press('Escape');
    await button('重新开始');
    assert.equal(await storage(), null);
    assert.deepEqual(errors, []);
    console.log(
        'PASS ten chords, Shift+0, overhead crystal, Esc queue dismissal, two-step audition, paging, cancel, persistence, isolated region/score, teaching lock and full reset',
    );
} finally {
    await browser.close();
}
