import { artifactPath } from './artifact-path.mjs';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
});
try {
    await page.goto('http://localhost:5173/legacy.html');
    await page.getByRole('button', { name: 'Click to enter', exact: true }).click();
    await page.waitForTimeout(16000);
    assert(await page.locator('body').evaluate((body) => body.classList.contains('entered')));
    await page.locator('canvas').focus();
    await page.keyboard.press('1');
    await page.waitForTimeout(5000);
    const memory = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('resonance-world-v1')),
    );
    assert(memory.level > 0, 'playing a visible light awakens the world');
    assert(Object.keys(memory.objects).length > 0, 'touch leaves a persistent object trace');
    await page.getByRole('button', { name: 'Mute sound', exact: true }).click();
    assert.equal(
        await page.getByRole('button', { name: 'Enable sound' }).getAttribute('aria-pressed'),
        'true',
    );
    await page.screenshot({ path: artifactPath('screenshots', 'preview.png'), timeout: 120000 });
    await page.setViewportSize({ width: 800, height: 600 });
    await page.waitForTimeout(500);
    assert.equal(await page.locator('canvas').evaluate((c) => c.clientWidth), 800);
    await page.getByRole('button', { name: 'Reset world', exact: true }).click();
    await page.getByRole('button', { name: 'Reset world', exact: true }).click();
    assert.equal(
        await page.evaluate(() => JSON.parse(localStorage.getItem('resonance-world-v1')).level),
        0,
    );
    assert.deepEqual(errors, [], 'browser must report no runtime or shader errors');
    console.log(
        'Browser checks passed: WebGL shaders, entry, play, persistence, mute, resize, reset.',
    );
} finally {
    await browser.close();
}
