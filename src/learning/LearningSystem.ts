export interface LearningEvent {
    kind: 'touch' | 'move' | 'play' | 'continue';
    note?: number;
    third?: number;
}
export interface LessonStep {
    id: string;
    title: string;
    text: string;
    lesson: 'intervals' | 'triads';
    accepts: (event: LearningEvent) => boolean;
}
const movedTo = (note: number) => (event: LearningEvent) =>
    event.kind === 'move' && event.note === note;
export const steps: readonly LessonStep[] = [
    {
        id: 'discover',
        lesson: 'intervals',
        title: '触碰一束光。',
        text: '岛上的晶体正在等待回应。点击任意晶体，听听它的声音。',
        accepts: (e) => e.kind === 'touch',
    },
    {
        id: 'root',
        lesson: 'intervals',
        title: '音程，连接两个音高。',
        text: '左侧 C4 是我们的参照音。点击它，记住这个起点。',
        accepts: (e) => e.kind === 'touch' && e.note === 60,
    },
    {
        id: 'major-third',
        lesson: 'intervals',
        title: '大三度 · 4 个半音',
        text: '向上拖动另一颗晶体到 E4。观察高度与连接，并听 C–E。每一格是一个半音。',
        accepts: movedTo(64),
    },
    {
        id: 'fifth',
        lesson: 'intervals',
        title: '纯五度 · 7 个半音',
        text: '继续升到 G4。连接延长了：C–G 是纯五度 P5。',
        accepts: movedTo(67),
    },
    {
        id: 'minor-third',
        lesson: 'intervals',
        title: '小三度 · 3 个半音',
        text: '降到 Eb4。比较 C–Eb 与刚才的 C–E：只差一个半音，听觉色彩已经变化。',
        accepts: movedTo(63),
    },
    {
        id: 'intervals-complete',
        lesson: 'intervals',
        title: '你听见了三种距离。',
        text: 'M3、P5、m3 都是音高关系。可以继续自由比较，再连接第三个音。',
        accepts: (e) => e.kind === 'continue',
    },
    {
        id: 'discover-fifth',
        lesson: 'triads',
        title: '让连接形成结构。',
        text: '第三颗晶体是 G4。点击它，听见根音 C、三音 E 之外的五音。',
        accepts: (e) => e.kind === 'touch' && e.note === 67,
    },
    {
        id: 'major-triad',
        lesson: 'triads',
        title: 'C Major · C–E–G',
        text: '按 Space 重听结构。根音、三音与五音一起发声，三条音程边构成大三和弦。',
        accepts: (e) => e.kind === 'play' && e.third === 64,
    },
    {
        id: 'minor-triad',
        lesson: 'triads',
        title: '只移动三音。',
        text: '将 E4 降到 Eb4，听 C Minor。根音与五音保持不变；根音到三音由 4 个半音变成 3 个。',
        accepts: movedTo(63),
    },
    {
        id: 'compare',
        lesson: 'triads',
        title: '再听一次变化。',
        text: '把 Eb4 升回 E4，比较两种结构。Major 与 Minor 是不同的和声色彩。',
        accepts: movedTo(64),
    },
];
const STORAGE = 'resonance-learning-v2';
export class LearningSystem {
    private index = 0;
    completedLessons: string[] = [];
    unlockedConcepts: string[] = [];
    constructor(private storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
        try {
            const saved = JSON.parse(storage?.getItem(STORAGE) ?? 'null');
            if (saved?.completedLessons?.includes('intervals')) {
                this.completedLessons = ['intervals'];
                this.index = 6;
                this.unlockedConcepts = ['semitone', 'M3', 'm3', 'P5'];
                if (saved.completedLessons.includes('triads')) {
                    this.completedLessons.push('triads');
                    this.index = steps.length;
                    this.unlockedConcepts.push('major-triad', 'minor-triad');
                }
            }
        } catch {
            /* Storage is optional. */
        }
    }
    get step() {
        return steps[this.index];
    }
    get triads() {
        return this.index >= 6;
    }
    get complete() {
        return this.index === steps.length;
    }
    dispatch(event: LearningEvent): boolean {
        if (!this.step?.accepts(event)) return false;
        this.index++;
        if (this.index === 5) {
            this.completedLessons = ['intervals'];
            this.unlockedConcepts = ['semitone', 'M3', 'm3', 'P5'];
        }
        if (this.complete) {
            this.completedLessons = ['intervals', 'triads'];
            this.unlockedConcepts.push('major-triad', 'minor-triad');
        }
        try {
            this.storage?.setItem(
                STORAGE,
                JSON.stringify({
                    completedLessons: this.completedLessons,
                    unlockedConcepts: this.unlockedConcepts,
                }),
            );
        } catch {}
        return true;
    }
    reset() {
        this.index = 0;
        this.completedLessons = [];
        this.unlockedConcepts = [];
        try {
            this.storage?.removeItem(STORAGE);
        } catch {}
    }
}
