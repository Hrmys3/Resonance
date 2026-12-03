import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { artifactPath } from './artifact-path.mjs';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
try {
    // Isolate the real audio/display modules to exercise boundary pitches and scheduling.
    await page.route('**/piano-harness', (route) =>
        route.fulfill({
            contentType: 'text/html',
            body: `<body style="background:#08131e"><button id="start">Start</button>
            <script type="module">
                import { AudioManager } from '/src/audio/AudioManager.ts';
                import { PianoDisplay } from '/src/ui/PianoDisplay.ts';
                import { Vector3 } from '/node_modules/three/build/three.module.js';
                window.audio = new AudioManager();
                window.position = new Vector3();
                new PianoDisplay(audio);
                document.querySelector('button').onclick = () => audio.start({ atmosphere: false });
            </script></body>`,
        }),
    );
    await page.goto('http://localhost:5187/piano-harness');
    await page.locator('#start').click();
    await page.waitForFunction(() => window.audio?.ready);
    await expect(page.locator('.piano-key')).toHaveCount(88);
    await expect(page.locator('.piano-key.white')).toHaveCount(52);
    await expect(page.locator('.piano-key.black')).toHaveCount(36);
    await page.evaluate(() =>
        audio.playChord([60, 64, 67], { positions: [position, position, position] }),
    );
    for (const note of [60, 64, 67])
        await expect(page.locator(`[data-midi="${note}"]`)).toHaveAttribute('data-active', 'true');
    await expect(page.locator('[data-midi="72"]')).toHaveAttribute('data-active', 'false');
    await page.screenshot({ path: artifactPath('piano', 'chord.png') });
    await page.evaluate(() => audio.reset());
    await expect(page.locator('[data-active="true"]')).toHaveCount(0);
    await page.evaluate(() => audio.playChord([9, 120], { positions: [position, position] }));
    await expect(page.locator('[data-midi="21"]')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('[data-midi="108"]')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('.piano-overflow')).toContainText('A-1');
    await expect(page.locator('.piano-overflow')).toContainText('C9');
    await page.evaluate(() => audio.setMuted(true));
    await expect(page.locator('[data-active="true"]')).toHaveCount(0);
    await page.evaluate(() => {
        audio.reset();
        audio.setMuted(false);
        audio.note('orb', 0, position);
    });
    await expect(page.locator('[data-active="true"]')).toHaveCount(0);
    for (const width of [1200, 800]) {
        await page.setViewportSize({ width, height: 800 });
        const box = await page.locator('#piano-display').boundingBox();
        assert.equal(box.x, 0);
        assert.equal(box.width, width);
        assert.equal(box.height, 90);
        const columns = await page.locator('.piano-key').evaluateAll((elements) =>
            elements.map((el) => {
                const rect = el.getBoundingClientRect();
                return { left: rect.left, right: rect.right, height: rect.height };
            }),
        );
        assert.ok(columns[0].left >= 0 && columns.at(-1).right <= width);
        columns.slice(1).forEach((column, i) => assert.ok(column.left > columns[i].right));
        assert.ok(columns[0].height > columns[1].height);
        assert.equal(
            await page
                .locator('#piano-display')
                .evaluate((el) => getComputedStyle(el).pointerEvents),
            'none',
        );
    }
    assert.deepEqual(errors, []);
    console.log(
        'PASS 88 pitch columns, simultaneous chord, no partials, overflow, mute, stop, percussion exclusion and responsive passive layout',
    );
} finally {
    await browser.close();
}
