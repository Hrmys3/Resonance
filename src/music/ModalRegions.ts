import { chordDefinitions, createChord, identifyChord } from './MusicTheory';

const definitions = [
    [
        'C 大调 / Ionian',
        60,
        [0, 2, 4, 5, 7, 9, 11],
        'C D E F G A B',
        '#9ce4bf',
        '大三度与大七度围绕 C 组织。先听 G7，再回到 C，比较导音 B 向 C 的移动。',
    ],
    [
        'A 自然小调 / Aeolian',
        57,
        [0, 2, 3, 5, 7, 8, 10],
        'A B C D E F G',
        '#bfabef',
        '自然小调的第七级距主音一个全音。实际小调作品也会使用升高的第六、七级；本区先固定自然小调。',
    ],
    [
        'D 多利亚 / Dorian',
        62,
        [0, 2, 3, 5, 7, 9, 10],
        'D E F G A B C',
        '#82cfe9',
        '小三度与大六度是多利亚的特征。比较 Dm 与 G：G 和弦中的 B 突出了大六级。',
    ],
    [
        'E 弗里几亚 / Phrygian',
        64,
        [0, 1, 3, 5, 7, 8, 10],
        'E F G A B C D',
        '#e9a58c',
        '主音上方的半音 E–F 是显著特征。试着交替演奏 Em 与 F，听低二级靠近主音的色彩。',
    ],
    [
        'D 利底亚 / Lydian',
        62,
        [0, 2, 4, 6, 7, 9, 11],
        'D E F# G# A B C#',
        '#efd582',
        '利底亚在大调基础上升高第四级。本区的 G# 区别于 D 大调的 G；不要把这一变化直接等同于情绪标签。',
    ],
    [
        'G 混合利底亚 / Mixolydian',
        55,
        [0, 2, 4, 5, 7, 9, 10],
        'G A B C D E F',
        '#97cba2',
        '大三度与小七度并存。G7 在此可以是主音上的色彩，而不一定要求像 C 大调中的属七那样解决。',
    ],
    [
        'B 洛克里亚 / Locrian',
        59,
        [0, 1, 3, 5, 6, 8, 10],
        'B C D E F G A',
        '#c391b5',
        '低二级与减五度使主音三和弦成为减三和弦。其落点感较特殊，可以通过反复强调 B 来探索调式中心。',
    ],
    [
        'E 和声小调',
        64,
        [0, 2, 3, 5, 7, 8, 11],
        'E F# G A B C D#',
        '#e6a56f',
        '和声小调升高第七级。本区的 D# 引向 E，C–D# 构成增二度；音阶内还会出现增三和弦与减七和弦。',
    ],
    [
        'A 旋律小调（上行型）',
        57,
        [0, 2, 3, 5, 7, 9, 11],
        'A B C D E F# G#',
        '#9dacf0',
        '这里固定使用上行型：升高第六、七级。传统旋律小调下行常恢复自然小调，爵士应用也常上下行使用同一套上行型音。',
    ],
] as const;
export const tonicNames = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const modeNames = definitions.map(([name]) => name.slice(name.indexOf(' ') + 1));
export interface RegionSetting {
    tonic: number;
    mode: number;
}
export const defaultRegionSettings: RegionSetting[] = definitions.map(([, root], mode) => ({
    tonic: root % 12,
    mode,
}));
export function validRegionSetting(value: unknown): value is RegionSetting {
    const setting = value as RegionSetting | null;
    return (
        !!setting &&
        Number.isInteger(setting.tonic) &&
        setting.tonic >= 0 &&
        setting.tonic < 12 &&
        Number.isInteger(setting.mode) &&
        setting.mode >= 0 &&
        setting.mode < definitions.length
    );
}
export function buildRegion(setting: RegionSetting, region: number) {
    if (!validRegionSetting(setting) || !defaultRegionSettings[region])
        throw new RangeError('Invalid region setting');
    const definition = definitions[setting.mode];
    const unchanged = setting.tonic === definition[1] % 12;
    const root = unchanged ? definition[1] : 60 + setting.tonic;
    const notes = definition[2].map((interval) => root + interval);
    const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const naturals = [0, 2, 4, 5, 7, 9, 11];
    const first = letters.indexOf(tonicNames[setting.tonic][0]);
    const spelling = notes.map((note, i) => {
        const letter = (first + i) % 7;
        const accidental = ((note - naturals[letter] + 18) % 12) - 6;
        return (
            letters[letter] + (accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental))
        );
    });
    return {
        ...setting,
        name: `${tonicNames[setting.tonic]} ${modeNames[setting.mode]}`,
        root,
        notes,
        spelling: unchanged ? definition[3].split(' ') : spelling,
        color: definitions[region][4],
        background: unchanged
            ? definition[5]
            : `${modeNames[setting.mode]}：以 ${tonicNames[setting.tonic]} 为中心，音阶为 ${spelling.join('、')}。各级距主音的半音数为 ${definition[2].join('、')}；比较主和弦与其他级数的连接。`,
    };
}
export const modalRegions = defaultRegionSettings.map(buildRegion);
export function configureRegion(region: number, setting: RegionSetting) {
    modalRegions[region] = buildRegion(setting, region);
}
export function restoreRegionSettings(value: unknown) {
    defaultRegionSettings.forEach((fallback, region) => {
        const setting = Array.isArray(value) ? value[region] : undefined;
        configureRegion(region, validRegionSetting(setting) ? setting : fallback);
    });
}
export const mixtureSource = 'https://viva.pressbooks.pub/openmusictheory/chapter/modal-mixture/';
export const modalSource =
    'https://viva.pressbooks.pub/openmusictheory/chapter/chord-scale-theory/';
export const modulationSource =
    'https://viva.pressbooks.pub/openmusictheory/chapter/extended-tonicization-and-modulation-to-closely-related-keys/';

/** Nine equal-area patches: three longitude columns and three equal-height bands. */
export function regionAt(x: number, z: number, y = Math.hypot(x, z)) {
    const latitude = y / Math.max(1e-9, Math.hypot(x, y, z));
    const row = latitude > 1 / 3 ? 0 : latitude > -1 / 3 ? 1 : 2;
    const column = Math.floor(
        ((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / 3),
    );
    return row * 3 + column;
}
export function regionBounds(index: number) {
    const row = Math.floor(index / 3),
        column = index % 3;
    return {
        thetaStart: Math.acos(1 - (row * 2) / 3),
        thetaEnd: Math.acos(1 - ((row + 1) * 2) / 3),
        phiStart: Math.PI - ((column + 1) * Math.PI * 2) / 3,
        phiLength: (Math.PI * 2) / 3,
    };
}
export function regionDirection(index: number, degree = 3) {
    const y = 2 / 3 - (Math.floor(index / 3) * 2) / 3;
    const angle = (((index % 3) + 0.5) * Math.PI * 2) / 3 + (degree - 4.5) * 0.12;
    const radius = Math.sqrt(1 - y * y);
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius] as const;
}
export function modalChord(region: number, degree: number, seventh = false) {
    if (
        !Number.isInteger(region) ||
        region < 0 ||
        region >= modalRegions.length ||
        !Number.isInteger(degree) ||
        degree < 0 ||
        degree > 9
    )
        throw new RangeError('Invalid region or degree');
    const mode = modalRegions[region];
    if (degree >= 7) return extraChord(region, degree, seventh);
    const indices = (seventh ? [0, 2, 4, 6] : [0, 2, 4]).map((offset) => degree + offset);
    const notes = indices.map((i) => mode.notes[i % 7] + Math.floor(i / 7) * 12);
    const chord = identifyChord(notes)!;
    const triad = identifyChord(notes.slice(0, 3))!;
    const roman = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][degree];
    let numeral =
        (triad.type === 'major' || triad.type === 'augmented' ? roman : roman.toLowerCase()) +
        (triad.type === 'diminished' ? '°' : triad.type === 'augmented' ? '+' : '') +
        (seventh ? '7' : '');
    if (chord.type === 'halfDiminished7') numeral = roman.toLowerCase() + 'ø7';
    if (chord.type === 'major7') numeral = roman + 'maj7';
    if (chord.type === 'minorMajor7') numeral = roman.toLowerCase() + '(maj7)';
    if (chord.type === 'augmentedMajor7') numeral = roman + '+maj7';
    const name = `${mode.spelling[degree]} ${chordDefinitions[chord.type].name} · ${numeral}`;
    const noteNames = indices.map((i, j) => {
        const spelling = mode.spelling[i % 7];
        const natural = [0, 2, 4, 5, 7, 9, 11]['CDEFGAB'.indexOf(spelling[0])];
        const accidental = [...spelling.slice(1)].reduce(
            (sum, symbol) => sum + (symbol === '#' ? 1 : -1),
            0,
        );
        return `${spelling}${(notes[j] - natural - accidental) / 12 - 1}`;
    });
    return {
        key: `${region}:${mode.tonic}:${mode.mode}:${degree}:${seventh ? '7' : '3'}`,
        region,
        degree,
        seventh,
        notes,
        name,
        cards: [
            `${mode.name} · ${numeral}\n${noteNames.join(' + ')}\n以 ${mode.spelling[degree]} 为根音，在音阶中隔音取音，构成${chordDefinitions[chord.type].label}。根音以上各音距根音 ${notes
                .slice(1)
                .map((n) => n - notes[0])
                .join('、')} 个半音。`,
            seventh
                ? '对照按同一个数字键，听三和弦；再按 Shift＋该数字键，听加入七音后的色彩。七音的张力取决于排列和前后连接，不代表错误。'
                : '先听三和弦，再按 Shift＋同一个数字键加入七音。也可以回到 1 级和弦，比较主音的落点；减和弦与增和弦会保留其特有张力。',
            `${mode.background}\n和弦色彩不限定曲风，还需结合节奏、音色与连接。`,
        ],
    };
}
function extraChord(region: number, degree: number, seventh: boolean) {
    const mode = modalRegions[region];
    const majorColor = mode.notes[2] - mode.root === 4;
    const fourthMajor = mode.notes[3] - mode.root === 5 && mode.notes[5] - mode.notes[3] === 4;
    const options: {
        offset: number;
        minor: boolean;
        label: string;
        source: string;
        dominant?: boolean;
    }[] = majorColor
        ? [
              { offset: 0, minor: true, label: 'i', source: '借用同主音自然小调的主和弦。' },
              { offset: 8, minor: false, label: '♭VI', source: '借用同主音自然小调的降六级和弦。' },
              { offset: 5, minor: true, label: 'iv', source: '借用同主音自然小调的小下属和弦。' },
          ]
        : [
              {
                  offset: 0,
                  minor: false,
                  label: 'I',
                  source: '借用同主音大调的主和弦，比较大小三度的变化。',
              },
              {
                  offset: 5,
                  minor: fourthMajor,
                  label: fourthMajor ? 'iv' : 'IV',
                  source: fourthMajor
                      ? '借用同主音自然小调的小下属和弦。'
                      : '借用同主音大调的大下属和弦。',
              },
              {
                  offset: 2,
                  minor: false,
                  label: 'V/V',
                  dominant: true,
                  source: '扩展为副属和弦：指向主音上方纯五度的大和弦。该目标在部分调式中也属于外来和弦，试听后可回到主和弦比较。',
              },
          ];
    const option = options[degree - 7];
    const type = option.minor
        ? seventh
            ? 'minor7'
            : 'minor'
        : seventh
          ? option.dominant
              ? 'dominant7'
              : 'major7'
          : 'major';
    const chord = createChord(mode.root + option.offset, type);
    return {
        key: `${region}:${mode.tonic}:${mode.mode}:${degree}:${seventh ? '7' : '3'}`,
        region,
        degree,
        seventh,
        notes: chord.notes,
        name: `${chord.name} · ${option.label}${seventh ? '（七和弦）' : ''} · 扩展`,
        cards: [
            `${mode.name} · ${chord.name}\n${option.source}\n这是扩展／借用和弦，不是本区域七级音阶内的和弦。`,
            `根音以上各音距根音 ${chord.intervals.slice(1).join('、')} 个半音。按 ${degree === 9 ? '0' : degree + 1} 听三和弦，Shift＋同键听七和弦。`,
            '先演奏 1，再演奏这个和弦，最后回到 1。借用带来新的色彩与张力，单个外来和弦不意味着已经转调。',
        ],
    };
}
export type ModalChord = ReturnType<typeof modalChord>;

export function regionTransition(from: number, to: number) {
    const a = modalRegions[from],
        b = modalRegions[to];
    const sameRoot = a.root % 12 === b.root % 12;
    const sameCollection = a.notes.every((n) => b.notes.some((m) => m % 12 === n % 12));
    const shared = Array.from({ length: 7 }, (_, degree) => modalChord(from, degree)).find(
        (chord) => chord.notes.every((n) => b.notes.some((m) => m % 12 === n % 12)),
    );
    // Only the major/minor arrivals use a tonal dominant. Modal arrivals retain their scale.
    const tonal = [0, 1, 7, 8].includes(b.mode);
    const arrival = modalChord(to, 0).notes;
    const bridge = tonal
        ? createChord(b.root + 7, 'dominant7').notes
        : (shared?.notes ?? modalChord(to, 4).notes);
    return {
        name: `${a.name} → ${b.name}`,
        chords: [modalChord(from, 0).notes, bridge, arrival],
        text:
            sameRoot && sameCollection
                ? '两个区域共享主音与音集，这次移动没有改变调性。可以比较它们在空间中的声音位置。'
                : sameRoot
                  ? '主音保持不变，音阶结构改变：这是同主音的调式／音阶转换，不必称为转调。'
                  : sameCollection
                    ? '音集相同，中心音改变：这是调式中心的转换。留意新的反复落点，而不只是白键音的次序。'
                    : tonal
                      ? '中心音与音集发生变化。听旧中心、新调属七和弦、新主和弦的连接；中间允许出现区域外的音来准备新调。'
                      : '中心音与音集发生变化。通过连接和弦进入新的调式中心；这不等同于每次换一个和弦都发生转调。',
        bridgeName: identifyChord(bridge)!.name,
    };
}
