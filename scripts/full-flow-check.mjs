import { walkTo } from './player-navigation.mjs';
import { artifactPath } from './artifact-path.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium, expect } from '@playwright/test';

const output = process.env.RESONANCE_REPORT_DIR || artifactPath('full-flow');
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.setDefaultTimeout(30000);
const started = Date.now();
const report = {
    url: process.env.RESONANCE_URL || 'http://localhost:5186/',
    startedAt: new Date(started).toISOString(),
    freshStorage: true,
    steps: [],
    errors: [],
    networkErrors: [],
    audio: null,
    fps: null,
    result: 'running',
};
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text());
});
page.on('requestfailed', (r) => report.networkErrors.push(`${r.url()}: ${r.failure()?.errorText}`));
page.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('/favicon.ico'))
        report.networkErrors.push(`${r.status()} ${r.url()}`);
});
// Observe real Web Audio calls; do not mock sound, events, or application progress.
await page.addInitScript(() => {
    const Native = window.AudioContext;
    window.__audioProbe = { contexts: [], voices: [] };
    window.AudioContext = class extends Native {
        constructor(...args) {
            super(...args);
            window.__audioProbe.contexts.push(this);
            const create = this.createOscillator.bind(this);
            this.createOscillator = () => {
                const oscillator = create();
                const start = oscillator.start.bind(oscillator);
                oscillator.start = (...args) => {
                    window.__audioProbe.voices.push({
                        frequency: oscillator.frequency.value,
                        time: args[0] ?? this.currentTime,
                    });
                    return start(...args);
                };
                return oscillator;
            };
        }
    };
});
function passed(name) {
    report.steps.push({ name, seconds: Math.round((Date.now() - started) / 1000) });
    console.log(`PASS ${name}`);
}
async function button(name) {
    await page.getByRole('button', { name, exact: true }).click();
}
async function title(pattern) {
    await expect(page.locator('h1')).toHaveText(pattern);
}
async function keys(key, count) {
    await page.locator('canvas').focus();
    for (let i = 0; i < count; i++) await page.keyboard.press(key);
}
async function point(selector, radial = false) {
    const box = await page.locator(selector).boundingBox();
    assert.ok(box, selector);
    const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
    const candidates = [];
    const hitX = await page.locator(selector).getAttribute('data-hit-x');
    const hitY = await page.locator(selector).getAttribute('data-hit-y');
    if (hitX !== null && hitY !== null) candidates.push([Number(hitX), Number(hitY)]);
    if (radial)
        for (let r = 0; r < 65; r += 6)
            for (let a = 0; a < Math.PI * 2; a += Math.PI / 8)
                candidates.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
    else
        for (let offset = 10; offset < 90; offset += 5)
            candidates.push([x, box.y + box.height + offset]);
    const hits = [];
    for (const [px, py] of candidates) {
        await page.mouse.move(px, py);
        await page.waitForTimeout(90);
        if (
            !(await page.evaluate(
                ([x, y]) => document.elementFromPoint(x, y)?.tagName === 'CANVAS',
                [px, py],
            ))
        )
            continue;
        if (await page.locator('canvas').evaluate((c) => c.style.cursor === 'pointer')) {
            if (radial) return [px, py];
            hits.push([px, py]);
        } else if (hits.length) break;
    }
    if (hits.length) {
        const center = hits[Math.floor(hits.length / 2)];
        const current = await page.locator(selector).boundingBox();
        center[0] += current.x + current.width / 2 - x;
        center[1] += current.y - box.y;
        await page.mouse.move(...center);
        return center;
    }
    throw Error(`No interactive object under ${selector}`);
}
async function touch(selector, radial = false) {
    const [x, y] = await point(selector, radial);
    await page.mouse.click(x, y);
}
async function stored(key, expected) {
    await page.waitForFunction(({ key, expected }) => localStorage.getItem(key) === expected, {
        key,
        expected,
    });
}
async function cleanChapter(expected) {
    await page.waitForFunction((expected) => document.body.dataset.chapter === expected, expected);
    for (const id of [
        'replay',
        'submit',
        'target',
        'next-challenge',
        'feedback',
        'continue',
        'challenge-link',
        'root-label',
        'note-label',
        'fifth-label',
        'interval-label',
        'edge-0',
        'edge-1',
        'edge-2',
    ]) {
        assert.equal(
            await page.locator(`#${id}`).isVisible(),
            false,
            `${expected}: legacy ${id} must be hidden`,
        );
    }
    assert.equal(await page.locator('#mute').isVisible(), true);
    assert.equal(await page.locator('#reset').isVisible(), true);
}
async function openSaved() {
    await button('开始聆听');
    await button('继续探索');
    await button('自由创作');
    if (await page.getByRole('button', { name: '切换到手动种音', exact: true }).isVisible())
        await button('切换到手动种音');
    await page.waitForTimeout(1800);
}
try {
    await page.goto(report.url);
    assert.equal(
        await page.evaluate(() => localStorage.length),
        0,
        'fresh browser must have no saved state',
    );
    assert.equal(
        await page.evaluate(() => window.__audioProbe.contexts.length),
        0,
        'no audio before user gesture',
    );
    await page.waitForFunction(
        () => document.querySelector('#dialogue-text')?.textContent.length > 0,
    );
    const partial = await page.locator('#dialogue-text').textContent();
    await page.keyboard.press('e');
    const complete = await page.locator('#dialogue-text').textContent();
    assert.ok(complete.includes('晶体'));
    assert.ok(complete.length > partial.length, 'first E reveals the remaining text');
    assert.equal(
        await page.evaluate(() => window.__audioProbe.contexts.length),
        0,
        'revealing text must not start the next action',
    );
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => window.__audioProbe.contexts[0].state), 'running');
    await title(/触碰/);
    await page.keyboard.press('e');
    await page.keyboard.press('Enter');
    await title(/触碰/);
    assert.equal(await page.locator('header h1').isVisible(), false);
    assert.equal(await page.locator('#world-dialogue').isVisible(), true);
    const initialCanvas = await page.locator('canvas').elementHandle();
    passed('Fresh production homepage and gesture-unlocked audio');
    await button('重听结构');
    await title(/触碰/);
    await touch('#note-label');
    await title(/音程/);
    await touch('#root-label');
    await title(/大三度/);
    const [x, y] = await point('#note-label');
    const beforeDrag = await page.locator('#note-label').textContent();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 45, { steps: 12 });
    await page.mouse.up();
    assert.notEqual(
        await page.locator('#note-label').textContent(),
        beforeDrag,
        'real drag changes pitch',
    );
    // Return to E4 using the displayed pitch, without touching application state.
    const current = await page.locator('#note-label').textContent();
    const match = /([A-G])([#b]?)(-?\d+)/.exec(current);
    assert.ok(match, current);
    const semitone =
        { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[match[1]] +
        (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0);
    const midi = (Number(match[3]) + 1) * 12 + semitone;
    await keys(midi > 64 ? 'ArrowDown' : 'ArrowUp', Math.abs(64 - midi));
    await title(/纯五度/);
    await keys('ArrowUp', 3);
    await title(/小三度/);
    await keys('ArrowDown', 4);
    await title(/三种距离/);
    await page.keyboard.press('e');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1800);
    await touch('#fifth-label');
    await title(/C Major/);
    await button('重听结构');
    await title(/移动三音/);
    await keys('ArrowDown', 1);
    await title(/再听/);
    await keys('ArrowUp', 1);
    await title(/从距离/);
    assert.deepEqual(
        await page.evaluate(
            () => JSON.parse(localStorage.getItem('resonance-learning-v2')).completedLessons,
        ),
        ['intervals', 'triads'],
    );
    await page.screenshot({ path: `${output}/lesson.png` });
    passed('Discovery, actual pitch drag, M3/m3/P5 and major/minor lessons');
    await page.keyboard.press('c');
    await button('验证结构');
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await button('听目标');
    await keys('ArrowUp', 5);
    await stored('resonance-challenges-v2', JSON.stringify(['interval']));
    assert.match(await page.locator('#feedback').textContent(), /已形成/);
    await page.waitForTimeout(4500);
    await page.keyboard.press('c');
    await button('验证结构');
    assert.match(await page.locator('#feedback').textContent(), /再听/);
    await keys('ArrowUp', 2);
    await page.waitForTimeout(1000);
    await touch('#fifth-label');
    await page.waitForFunction(() =>
        document.querySelector('#fifth-label').textContent.includes('已选中'),
    );
    await keys('ArrowUp', 1);
    await stored('resonance-challenges-v2', JSON.stringify(['interval', 'chord']));
    assert.deepEqual(
        await page.evaluate(() => JSON.parse(localStorage.getItem('resonance-challenges-v2'))),
        ['interval', 'chord'],
    );
    await page.waitForTimeout(5000);
    passed('Wrong answers, target playback, both challenges and island growth');
    await walkTo(page, [7, 0, 0]);
    await touch('#scale-entry');
    await page.waitForTimeout(4500);
    await cleanChapter('scale');
    await page.screenshot({ path: `${output}/scale.png` });
    await button('上行试听');
    await page.waitForTimeout(4600);
    await button('下行试听');
    await button('停止');
    for (const note of [60, 62, 64, 65, 67, 69, 71, 72]) {
        await touch(`[data-scale-note="${note}"]`);
        await page.waitForTimeout(350);
    }
    await stored('resonance-scale-v2', 'complete');
    passed('C major scale: eight discoveries, ascending/descending playback');
    await button('探索和弦结构');
    await page.waitForTimeout(3500);
    for (const [degree, name] of [
        ['I', 'C Major'],
        ['IV', 'F Major'],
        ['V', 'G Major'],
        ['vi', 'A Minor'],
    ]) {
        const station = ['I', 'IV', 'V', 'vi'].indexOf(degree) * 3;
        await walkTo(
            page,
            (
                await page
                    .locator(`[data-player-note="${station}"]`)
                    .getAttribute('data-world-position')
            )
                .split(',')
                .map(Number),
        );
        await touch(`[data-chord-note="${degree}-0"]`);
        assert.ok((await page.locator('#chord-name').textContent()).includes(name));
        await page.keyboard.press('f');
        await page.waitForTimeout(1000);
        for (const voice of [0, 1, 2]) await touch(`[data-chord-note="${degree}-${voice}"]`);
        await page.keyboard.press('f');
        await page.waitForTimeout(1000);
    }
    await stored('resonance-chords-v2', 'complete');
    await cleanChapter('chords');
    await button('返回音阶');
    await cleanChapter('scale');
    await button('探索和弦结构');
    await cleanChapter('chords');
    passed('I/IV/V/vi exploration, decomposition, single voices and recombination');
    await button('探索音乐路径');
    await page.waitForTimeout(2000);
    await cleanChapter('path');
    await button('返回和弦');
    await cleanChapter('chords');
    await button('探索音乐路径');
    await cleanChapter('path');
    await button('重听进行');
    await page.waitForFunction(
        () => document.querySelector('#path-panel').dataset.station === 'IV',
    );
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-progression-v2')), null);
    await page.keyboard.press('c');
    await touch('[data-chord-note="IV-0"]');
    assert.match(await page.locator('#path-status').textContent(), /再试/);
    await page.keyboard.press('c');
    for (const index of [0, 6, 9, 3]) {
        const target = (
            await page.locator(`[data-player-note="${index}"]`).getAttribute('data-world-position')
        )
            .split(',')
            .map(Number);
        await walkTo(page, target);
    }
    await stored('resonance-progression-v2', 'complete');
    await page.waitForFunction(
        () => Number(document.querySelector('#planet-panel').dataset.progress) > 0.2,
    );
    assert.ok(Number(await page.locator('#planet-panel').getAttribute('data-progress')) < 1);
    await cleanChapter('forming');
    await page.screenshot({ path: `${output}/forming.png` });
    await stored('resonance-planet-v2', 'complete');
    assert(
        await page.evaluate((c) => c === document.querySelector('canvas'), initialCanvas),
        'all chapters use one canvas',
    );
    await button('继续探索');
    await cleanChapter('planet');
    await page.mouse.move(550, 440);
    assert.equal(await page.locator('canvas').evaluate((c) => c.style.cursor), 'pointer');
    const voices = await page.evaluate(() => window.__audioProbe.voices.length);
    await page.mouse.click(550, 440);
    assert.ok((await page.evaluate(() => window.__audioProbe.voices.length)) > voices);
    passed('Path challenge, W movement, animated planet closure and playable surface');
    await button('自由创作');
    if (await page.getByRole('button', { name: '切换到手动种音', exact: true }).isVisible())
        await button('切换到手动种音');
    await page.waitForTimeout(1500);
    for (const [pitch, x, y] of [
        [60, 420, 540],
        [64, 500, 500],
        [67, 650, 540],
        [65, 480, 630],
        [69, 620, 620],
        [72, 700, 500],
    ]) {
        await page.getByLabel('音高', { exact: true }).selectOption(String(pitch));
        await page.mouse.click(x, y);
        await page.waitForTimeout(300);
    }
    assert.equal(await page.locator('#creation-panel').getAttribute('data-notes'), '6');
    await button('放置音符：开');
    await page.waitForTimeout(1800);
    for (const ids of [
        [0, 1, 2],
        [3, 4, 5],
    ]) {
        await button('取消选择');
        for (const id of ids) await touch(`[data-creation-note="${id}"]`, true);
        await button('组合和弦');
        await button('加入序列');
    }
    assert.equal(await page.locator('#creation-sequence').textContent(), 'C Major → F Major');
    await button('播放作品');
    await page.waitForFunction(
        () => document.querySelector('#creation-panel').dataset.playing === 'false',
    );
    await button('播放作品');
    await button('停止作品');
    const save = await page.evaluate(() => localStorage.getItem('resonance-composition-v1'));
    assert.equal(JSON.parse(save).notes.length, 6);
    await button('静音');
    assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'true');
    await button('开启声音');
    assert.equal(await page.locator('#mute').getAttribute('aria-pressed'), 'false');
    report.audio = await page.evaluate(() => ({
        contexts: window.__audioProbe.contexts.length,
        voices: window.__audioProbe.voices.length,
        hasC4: window.__audioProbe.voices.some((v) => Math.abs(v.frequency - 261.625565) < 0.01),
    }));
    assert.equal(report.audio.contexts, 1);
    assert.ok(report.audio.hasC4);
    report.fps = await page.evaluate(
        () =>
            new Promise((resolve) => {
                let count = 0;
                const start = performance.now();
                function tick() {
                    if (++count === 90) resolve(90000 / (performance.now() - start));
                    else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            }),
    );
    await cleanChapter('creation');
    assert.equal(await page.locator('[data-chord-note]:visible').count(), 0);
    await page.screenshot({ path: `${output}/creation.png` });
    await button('返回探索');
    await cleanChapter('planet');
    await button('自由创作');
    if (await page.getByRole('button', { name: '切换到手动种音', exact: true }).isVisible())
        await button('切换到手动种音');
    await cleanChapter('creation');
    passed('Six planted notes, two chords, composition playback/stop, mute and save');
    await page.reload();
    await openSaved();
    assert.equal(await page.locator('[data-creation-note]').count(), 6);
    assert.equal(await page.locator('#creation-sequence').textContent(), 'C Major → F Major');
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-composition-v1')), save);
    await button('播放作品');
    await button('停止作品');
    await button('放置音符：开');
    await touch('[data-creation-note="1"]', true);
    await page.getByLabel('音高', { exact: true }).selectOption('62');
    await button('修改选中音高');
    const edited = JSON.parse(
        await page.evaluate(() => localStorage.getItem('resonance-composition-v1')),
    );
    assert.equal(edited.notes[1].pitch, 62);
    assert.equal(edited.chords.length, 1);
    assert.equal(edited.sequence.length, 1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForFunction(() => document.querySelector('canvas').clientWidth === 1440);
    await button('清空作品');
    assert.equal(await page.locator('[data-creation-note]').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('resonance-composition-v1')), null);
    await page.reload();
    await openSaved();
    assert.equal(await page.locator('[data-creation-note]').count(), 0);
    passed('Exact reload, continued pitch edit, resize, clear and no resurrection');
    await button('重新开始');
    await title(/触碰/);
    await page.waitForFunction(() => document.body.dataset.chapter === 'lesson');
    assert.equal(await page.locator('#replay').isVisible(), true);
    assert.equal(await page.locator('#root-label').isVisible(), true);
    assert.equal(await page.locator('#submit').isVisible(), false);
    const remaining = await page.evaluate(() =>
        Object.keys(localStorage).filter(
            (k) => k.startsWith('resonance-') && k !== 'resonance-render-quality',
        ),
    );
    assert.deepEqual(remaining, []);
    await page.reload();
    await button('开始聆听');
    await title(/触碰/);
    assert.equal(await page.locator('#creation-entry').isVisible(), false);
    passed('Full reset and fresh restart after reload');
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.networkErrors, []);
    report.result = 'passed';
} catch (error) {
    report.result = 'failed';
    report.failure = error.stack;
    await page.screenshot({ path: `${output}/failure.png` }).catch(() => {});
    process.exitCode = 1;
    console.error(error);
} finally {
    report.durationSeconds = Math.round((Date.now() - started) / 1000);
    fs.writeFileSync(`${output}/report.json`, JSON.stringify(report, null, 4) + '\n');
    await context.tracing.stop({ path: `${output}/trace.zip` });
    await browser.close();
    console.log(
        `Full flow ${report.result}: ${report.steps.length} checkpoints, ${report.durationSeconds}s; report: ${output}/report.json`,
    );
}
