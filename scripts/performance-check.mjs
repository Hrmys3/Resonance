import { artifactPath } from './artifact-path.mjs';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
});
try {
    const automatic = process.argv.includes('--auto');
    await page.addInitScript((automatic) => {
        localStorage.setItem('resonance-render-quality', automatic ? 'auto' : 'native');
        localStorage.setItem(
            'resonance-learning-v2',
            JSON.stringify({ completedLessons: ['intervals', 'triads'] }),
        );
        localStorage.setItem('resonance-growth-v2', '3');
        for (const name of ['scale', 'chords', 'progression', 'planet'])
            localStorage.setItem(`resonance-${name}-v2`, 'complete');
    }, automatic);
    await page.goto('http://localhost:5184/experience.html');
    await page.getByRole('button', { name: '开始聆听' }).click();
    await page.getByRole('button', { name: '继续探索' }).click();
    await page.getByRole('button', { name: '自由创作', exact: true }).click();
    await page.waitForTimeout(2000);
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
    }
    await page.waitForTimeout(2000);
    const samples = [];
    for (const [width, height] of [
        [1100, 800],
        [1920, 1080],
    ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(automatic ? 10000 : 1000);
        samples.push(
            await page.evaluate(
                () =>
                    new Promise((resolve) => {
                        const deltas = [];
                        let previous = performance.now();
                        function frame(now) {
                            deltas.push(now - previous);
                            previous = now;
                            if (deltas.length < 90) {
                                requestAnimationFrame(frame);
                                return;
                            }
                            const sorted = [...deltas].sort((a, b) => a - b);
                            const c = document.querySelector('canvas');
                            resolve({
                                viewport: `${innerWidth}x${innerHeight}`,
                                buffer: c.dataset.bufferSize,
                                drawCalls: Number(c.dataset.drawCalls),
                                triangles: Number(c.dataset.triangles),
                                fps: 1000 / (deltas.reduce((a, b) => a + b) / deltas.length),
                                p95Ms: sorted[Math.floor(sorted.length * 0.95)],
                            });
                        }
                        requestAnimationFrame(frame);
                    }),
            ),
        );
    }
    if (automatic) {
        await page.getByRole('button', { name: '画质：自动' }).click();
        await page.waitForFunction(() => document.querySelector('canvas').width === 1920);
        if (
            (await page.evaluate(() => localStorage.getItem('resonance-render-quality'))) !==
            'native'
        )
            throw Error('Native quality preference was not saved');
        await page.getByRole('button', { name: '画质：清晰' }).click();
    }
    const report = { renderer: 'Chromium SwiftShader', automatic, samples, errors };
    fs.writeFileSync(
        process.argv[2] ?? artifactPath('performance', 'report.json'),
        JSON.stringify(report, null, 4) + '\n',
    );
    console.log(JSON.stringify(report));
    if (errors.length) process.exitCode = 1;
} finally {
    await browser.close();
}
