import { getNoteName, identifyChord } from './MusicTheory';

export const modalRegions = [
    {
        name: 'C 大调',
        notes: [60, 62, 64, 65, 67, 69, 71],
        color: '#9ce4bf',
        background:
            '大调与小调是西方调性音乐的重要组织方式。这里用 C 作中心音；同一组白键音也可以围绕其他中心组织。',
    },
    {
        name: 'A 自然小调',
        notes: [57, 59, 60, 62, 64, 65, 67],
        color: '#bfabef',
        background:
            '自然小调也称 Aeolian。实际小调音乐还可能升高第六或第七级；本区域固定使用自然小调，便于先听清一种音阶的关系。',
    },
    {
        name: 'D 多利亚',
        notes: [62, 64, 65, 67, 69, 71, 72],
        color: '#82cfe9',
        background:
            '现代多利亚调式具有小三度与大六度。现代调式名称沿用了历史术语，但不代表古希腊音乐与今天的用法完全相同。',
    },
] as const;
export const modalSource = 'https://viva.pressbooks.pub/openmusictheory/chapter/diatonic-modes/';

export function regionAt(x: number, z: number) {
    return Math.floor(((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / 3));
}

export function modalChord(region: number, degree: number) {
    if (
        !Number.isInteger(region) ||
        region < 0 ||
        region > 2 ||
        !Number.isInteger(degree) ||
        degree < 0 ||
        degree > 6
    )
        throw new RangeError('Invalid region or degree');
    const mode = modalRegions[region];
    const notes = [0, 2, 4].map((offset) => {
        const index = degree + offset;
        return mode.notes[index % 7] + Math.floor(index / 7) * 12;
    });
    const chord = identifyChord(notes)!;
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][degree];
    const numeral =
        chord.type === 'major'
            ? roman
            : roman.toLowerCase() + (chord.type === 'diminished' ? '°' : '');
    const quality = { major: '大三和弦', minor: '小三和弦', diminished: '减三和弦' }[chord.type];
    const homeExamples = [
        '按 5 听 G Major，再按 1 回到 C Major。比较 B → C 的半音移动，以及回到 C 的落点感。',
        '按 4 听 D Minor，再按 1 回到 A Minor。它们共享 A；听 D、F 如何移向 C、E。',
        '按 4 听 G Major，再按 1 回到 D Minor。G Major 中的 B 是 D 多利亚的大六级音；这是它与 D 自然小调的重要区别。',
    ];
    const resolution =
        degree === 0
            ? homeExamples[region]
            : chord.type === 'diminished'
              ? `减五度带来较强张力。试着接到 C Major（本区数字键 ${mode.notes.findIndex((n) => n % 12 === 0) + 1}），听 B → C、F → E 的移动。`
              : `先听这个和弦，再按 1 回到 ${getNoteName(mode.notes[0]).replace(/\d/, '')} 上的主和弦。共享音阶并不代表没有张力：比较保留的音与移动的音。`;
    return {
        key: `${region}:${degree}`,
        region,
        degree,
        notes,
        name: `${chord.name} · ${numeral}`,
        cards: [
            `${mode.name} · ${numeral}\n${notes.map(getNoteName).join(' + ')}\n以 ${getNoteName(notes[0])} 为根音，在区域音阶中隔一个音取一个音，形成${quality}。根音至三音、五音分别相距 ${notes[1] - notes[0]}、${notes[2] - notes[0]} 个半音。`,
            resolution,
            `${mode.background}\n和弦本身不限定曲风；节奏、音色与前后连接也参与形成风格。`,
        ],
    };
}
export type ModalChord = ReturnType<typeof modalChord>;
