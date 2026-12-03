export type Chapter =
    'lesson' | 'challenge' | 'scale' | 'chords' | 'path' | 'forming' | 'planet' | 'creation';

const descriptions: Partial<Record<Chapter, [string, string, string]>> = {
    scale: [
        '一组音，成为一个区域。',
        '探索新岛的音阶晶体，比较相邻音与八度。',
        '点击晶体试听 · 拖动空白处环绕 · 滚轮缩放',
    ],
    chords: [
        '音符连接，形成和弦。',
        '探索四个三角结构，比较组成音与整体声音。',
        '点击结构试听 · 拆开后逐音探索 · 拖动空白处环绕',
    ],
    path: [
        '和弦相连，成为一条路。',
        '沿 I → V → vi → IV 行走，听见和弦的先后关系。',
        'WASD 行走 · 靠近结构自动演奏 · 鼠标可远距离点击',
    ],
    forming: [
        '你的音乐，正在成为世界。',
        '土地逐渐闭合，学过的和弦在同一颗星球上共鸣。',
        '星球形成中',
    ],
    planet: [
        '这个世界，记住了你的触碰。',
        '继续演奏星球，或进入自由创作种下新的声音。',
        '点击表面或晶体发声 · 拖动环绕 · 滚轮缩放',
    ],
    creation: [
        '把声音，种进你的世界。',
        '音符生长为晶体，和弦形成结构，序列连接世界。',
        '点击区域，用 1–7 演奏 · 可切换手动种音 · 拖动环绕',
    ],
};

/** Chapter-owned controls stay separate from persistent audio/reset controls. */
export class ChapterUI {
    private previous?: Chapter;
    private controls = [
        'replay',
        'submit',
        'target',
        'next-challenge',
        'feedback',
        'continue',
        'challenge-link',
    ];
    private labels = [
        'root-label',
        'note-label',
        'fifth-label',
        'interval-label',
        'edge-0',
        'edge-1',
        'edge-2',
    ];

    update(
        chapter: Chapter,
        state: {
            third: boolean;
            nextChallenge: boolean;
            continueLesson: boolean;
            challengeLink: boolean;
        },
    ) {
        const early = chapter === 'lesson' || chapter === 'challenge';
        const visible = new Set<string>();
        if (early) {
            visible.add('replay');
            if (chapter === 'challenge')
                ['submit', 'target', 'feedback'].forEach((id) => visible.add(id));
            if (state.nextChallenge) visible.add('next-challenge');
            if (state.continueLesson) visible.add('continue');
            if (state.challengeLink) visible.add('challenge-link');
        }
        for (const id of this.controls) {
            const element = document.getElementById(id);
            const hidden = !visible.has(id);
            if (element && element.hidden !== hidden) element.hidden = hidden;
        }
        for (const id of this.labels) {
            const element = document.getElementById(id);
            const hidden =
                !early || (!state.third && (id === 'fifth-label' || id.startsWith('edge-')));
            if (element && element.hidden !== hidden) element.hidden = hidden;
        }
        if (chapter === this.previous) return;
        this.previous = chapter;
        document.body.dataset.chapter = chapter;
        const copy = descriptions[chapter];
        if (copy) {
            document.querySelector('h1')!.textContent = copy[0];
            document.querySelector('header p')!.textContent = copy[1];
            document.querySelector('footer')!.textContent = copy[2];
            document.querySelector('canvas')!.setAttribute('aria-label', `${copy[0]} ${copy[2]}`);
            document.getElementById('feedback')!.textContent = '';
        } else {
            document
                .querySelector('canvas')!
                .setAttribute('aria-label', '音乐结构：点击晶体试听，上下拖动或用方向键调整音高');
        }
    }
}
