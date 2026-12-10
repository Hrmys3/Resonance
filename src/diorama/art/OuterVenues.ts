import { bench, obstacle, tuft, type Studio } from './Model';

const iron = '#43544f';
const brass = '#d8a34d';
const chalk = '#e7d2a7';
const plum = '#744459';

/** An open-sided Dayton weekend dance pavilion. Each panel is a separate folded baffle. */
export function funk(s: Studio) {
    const { fixed, outline, green, accent } = s;
    for (const m of [fixed, outline]) {
        m.cylinder([-0.35, 0.13, -1.08], 1.61, 1.72, 0.26, '#975d40', 12);
        m.box([-0.35, 0.95, -2.04], [2.91, 1.65, 0.16], plum);
        const inks = ['#aa5640', '#e1a04b', '#c97740', '#eac475', '#aa5640'];
        for (let i = 0; i < 5; i++) {
            const x = -1.62 + i * 0.625;
            const crown = 1.83 + Math.sin(((i + 1) * Math.PI) / 6) * 0.88;
            m.relief(
                [
                    [x - 0.34, 0.47],
                    [x + 0.34, 0.47],
                    [x + 0.29, crown - 0.18],
                    [x, crown],
                    [x - 0.29, crown - 0.18],
                ],
                -1.98,
                0.14,
                inks[i],
            );
            m.rod([x, 0.64, -1.78], [x, crown - 0.18, -1.78], 0.027, 0.024, chalk);
        }
        m.box([-0.35, 1.97, -1.3], [3.38, 0.105, 0.12], '#744748');
        for (const x of [-1.95, 1.25])
            m.rod([x, 0.09, -1.32], [x, 2.03, -1.32], 0.059, 0.048, '#917758');
    }
    for (let i = 0; i < 5; i++) {
        const x = -1.48 + i * 0.57;
        fixed.cylinder([x, 1.89, -1.26], 0.09, 0.12, 0.16, iron, 10, [0.77, 0, 0]);
        fixed.oval([x, 1.83, -1.18], [0.076, 0.035, 0.074], '#ebc66d');
    }
    // The drum kit sits on a carpet in front of the folded sound wall.
    fixed.box([-0.33, 0.276, -0.83], [1.49, 0.03, 1.0], '#896350');
    fixed.cylinder([-0.32, 0.57, -0.75], 0.305, 0.305, 0.4, '#ab533f', 16, [Math.PI / 2, 0, 0]);
    fixed.cylinder([-0.32, 0.57, -0.535], 0.276, 0.276, 0.024, chalk, 16, [Math.PI / 2, 0, 0]);
    for (const [x, z, height] of [
        [-0.67, -0.93, 0.75],
        [-0.11, -0.97, 0.91],
        [0.24, -0.8, 0.58],
    ]) {
        fixed.cylinder([x, height, z], 0.167, 0.16, 0.18, '#b06341', 12);
        fixed.cylinder([x, height + 0.096, z], 0.171, 0.171, 0.026, chalk, 12);
        fixed.rod([x, 0.27, z], [x, height - 0.06, z], 0.024, 0.019, iron);
    }
    fixed.rod([-0.99, 0.26, -0.79], [-0.99, 1.16, -0.79], 0.025, 0.014, iron);
    s.pivot = [-0.99, 1.16, -0.79];
    accent.cylinder([0, 0, 0], 0.046, 0.293, 0.065, brass, 18);
    accent.cylinder([0, 0.043, 0], 0.015, 0.052, 0.041, '#e6b963', 12);
    // A low parquet edge keeps the dance floor continuous with the landing.
    for (let i = 0; i < 8; i++)
        fixed.box(
            [-1.47 + 0.37 * i, 0.028, 0.51],
            [0.355, 0.053, 0.67],
            i % 2 ? '#c8976a' : '#bc865b',
        );
    for (let i = 0; i < 7; i++)
        tuft(
            green,
            1.65 + 0.15 * Math.sin(i),
            -1.24 + i * 0.3,
            0.38 + (i % 3) * 0.12,
            '#859357',
            i,
        );
    green.oval([-2.13, 0.22, -0.77], [0.42, 0.33, 0.37], '#84935d', [0, 0.4, 0], true);
    // A low riverbank terrace steps down to two bands of dance-floor inlay.
    for (let i = 0; i < 6; i++) {
        fixed.box(
            [-1.39 + i * 0.49, 0.025, 1.04],
            [0.47, 0.049, 0.37],
            i % 2 ? '#bf8d5d' : '#bb8a60',
        );
        fixed.box([-1.39 + i * 0.49, 0.027, 1.26], [0.47, 0.048, 0.05], chalk);
    }
    for (let i = 0; i < 4; i++) {
        const z = 0.14 + i * 0.44;
        fixed.oval([-2.15 + i * 0.12, 0.13, z], [0.41, 0.22, 0.35], '#9f9372', [0, i * 0.57, 0]);
        tuft(green, -2.18 + i * 0.12, z, 0.28 + i * 0.04, '#849261', i);
    }
    obstacle(s, -1.07, -1.55, 0.69);
    obstacle(s, 0.33, -1.48, 0.66);
    s.motion = 'cymbal';
}

/** An after-hours keyboard circle at the foot of an Old City bay window. */
export function neosoul(s: Studio) {
    const { fixed, outline, green, accent } = s;
    const brick = '#985f4e';
    const wood = '#945d47';
    const glass = '#71938b';
    for (const m of [fixed, outline]) {
        m.box([-0.2, 1.24, -1.93], [3.0, 2.48, 0.56], brick);
        m.box([-0.2, 2.58, -1.92], [3.18, 0.17, 0.71], '#685e54');
        m.box([-1.27, 1, -1.28], [0.19, 2.0, 1.11], '#a76e58');
        m.box([0.35, 1.76, -1.54], [1.23, 1.18, 0.38], glass);
        m.box([0.35, 2.37, -1.52], [1.42, 0.13, 0.56], chalk);
        m.box([0.35, 1.13, -1.53], [1.38, 0.11, 0.49], chalk);
        for (const side of [-1, 1]) {
            m.box([0.35 + side * 0.68, 1.75, -1.57], [0.29, 1.12, 0.19], glass, [
                0,
                side * 0.64,
                0,
            ]);
        }
    }
    for (const x of [-0.22, 0.13, 0.58, 0.92])
        fixed.box([x, 1.77, -1.325], [0.047, 1.09, 0.036], chalk);
    fixed.box([0.35, 1.79, -1.319], [1.19, 0.046, 0.04], chalk);
    fixed.box([-0.83, 0.82, -1.621], [0.61, 1.64, 0.09], wood);
    for (let r = 0; r < 3; r++)
        fixed.box([-0.83, 0.38 + r * 0.5, -1.566], [0.45, 0.32, 0.035], '#784d40');
    fixed.oval([-0.61, 0.84, -1.53], [0.041, 0.041, 0.033], brass);
    for (let i = 0; i < 9; i++)
        fixed.box(
            [-1.08 + 0.273 * i, 0.037, -0.34],
            [0.26, 0.065, 1.62],
            i % 2 ? '#b38463' : '#bb9273',
        );
    // An electric tine piano on crossed legs, a folded set sheet on its lid.
    for (const x of [0.14, 1.18]) {
        fixed.rod([x - 0.08, 0.1, -0.78], [x + 0.06, 0.63, -0.29], 0.028, 0.024, iron);
        fixed.rod([x + 0.06, 0.1, -0.29], [x - 0.08, 0.63, -0.78], 0.028, 0.024, iron);
    }
    fixed.box([0.67, 0.7, -0.53], [1.37, 0.18, 0.58], '#574d4c');
    fixed.box([0.67, 0.812, -0.67], [1.36, 0.09, 0.33], '#929d94');
    for (let i = 0; i < 13; i++) {
        fixed.box([0.08 + i * 0.099, 0.804, -0.379], [0.093, 0.041, 0.194], '#ecdec1');
        if (![2, 6].includes(i % 7))
            fixed.box([0.128 + i * 0.099, 0.837, -0.408], [0.04, 0.04, 0.109], iron);
    }
    fixed.box([0.98, 0.872, -0.65], [0.32, 0.015, 0.19], '#ebcf9a', [0, 0.17, 0.012]);
    // The boom head nods from its clamp with the phrase.
    fixed.cylinder([-0.57, 0.098, 0.14], 0.17, 0.22, 0.07, iron);
    fixed.rod([-0.57, 0.13, 0.14], [-0.57, 0.98, 0.14], 0.021, 0.018, iron);
    s.pivot = [-0.57, 0.98, 0.14];
    accent.rod([-0.22, -0.07, 0], [0.38, 0.14, 0.07], 0.025, 0.02, iron);
    accent.oval([0.4, 0.14, 0.08], [0.1, 0.062, 0.063], '#b2a797', [0, 0, 0.25], true);
    bench(fixed, -1.57, -0.16, 0.77, wood, iron);
    for (const x of [-1.81, 1.51]) {
        fixed.cylinder([x, 0.18, -1.24], 0.25, 0.16, 0.33, '#ae7658', 8);
        for (let i = 0; i < 5; i++)
            green.oval(
                [x + Math.sin(i * 2.4) * 0.16, 0.42 + i * 0.048, -1.24 + Math.cos(i * 2.4) * 0.14],
                [0.12, 0.27, 0.12],
                i % 2 ? '#829b6e' : '#657f67',
                [0, i, i * 0.13],
                true,
            );
    }
    // The brick threshold is flushed into the path. Vines grow up the exposed party wall.
    for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
            fixed.box(
                [-0.56 + col * 0.4 + (row % 2) * 0.09, 0.028, 0.63 + row * 0.34],
                [0.382, 0.045, 0.313],
                (row + col) % 3 ? '#b2836d' : '#bf9378',
            );
        }
    }
    for (let i = 0; i < 6; i++) {
        const y = 0.25 + i * 0.245;
        green.rod(
            [-1.38, y, -0.8 - i * 0.07],
            [-1.38, y + 0.22, -0.87 - i * 0.07],
            0.019,
            0.017,
            '#786e50',
            5,
        );
        green.oval([-1.395, y + 0.1, -0.84 - i * 0.07], [0.045, 0.14, 0.1], '#81936a', [
            i * 0.47,
            0,
            0,
        ]);
    }
    obstacle(s, -0.87, -1.56, 0.59);
    obstacle(s, 0.57, -1.51, 0.75);
    obstacle(s, 0.67, -0.5, 0.51);
    s.motion = 'microphone';
}

/** A mill's exposed roof truss frames a gig load-in on the gritstone edge. */
export function rock(s: Studio) {
    const { fixed, outline, green, accent } = s;
    const steel = '#536066';
    const slate = '#727b79';
    for (const m of [fixed, outline]) {
        m.relief(
            [
                [-2.38, 0],
                [-2.29, 0.46],
                [-1.83, 0.81],
                [-1.46, 0.78],
                [-1.11, 0.48],
                [-0.63, 0.38],
                [-0.49, 0],
            ],
            -1.96,
            0.8,
            '#8f8779',
        );
        m.relief(
            [
                [0.95, 0],
                [0.89, 0.58],
                [1.15, 0.78],
                [1.24, 1.07],
                [1.91, 1.22],
                [2.12, 0.72],
                [2.36, 0.61],
                [2.46, 0],
            ],
            -1.88,
            0.71,
            '#938b7e',
        );
        for (const x of [-1.5, 1.35])
            m.rod([x, 0.13, -1.5], [x, 1.85, -1.5], 0.078, 0.065, steel, 6);
        for (const z of [-1.77, -1.3]) {
            m.rod([-1.72, 1.76, z], [-0.08, 2.59, z], 0.061, 0.066, steel, 5);
            m.rod([-0.08, 2.59, z], [1.57, 1.76, z], 0.066, 0.06, steel, 5);
            m.rod([-1.53, 1.81, z], [1.39, 1.81, z], 0.052, 0.052, steel, 5);
        }
    }
    for (let i = 0; i < 6; i++) {
        const x = -1.51 + i * 0.48;
        const top = 2.57 - Math.abs(x + 0.08) * 0.5;
        fixed.rod([x, 1.82, -1.3], [x + 0.23, top, -1.3], 0.029, 0.028, '#83908c');
        fixed.rod([x + 0.23, top, -1.3], [x + 0.48, 1.82, -1.3], 0.029, 0.028, '#83908c');
    }
    // Flight cases double as an amp stand. Small latches make the boxes legible at player scale.
    for (const [x, z, w, h] of [
        [-1.0, -1.09, 0.9, 0.63],
        [0.81, -1.11, 0.7, 0.42],
    ]) {
        fixed.box([x, h / 2, z], [w, h, 0.53], '#4f5b5c');
        for (const y of [0.07, h - 0.055]) fixed.box([x, y, z], [w + 0.03, 0.044, 0.56], '#bdab8d');
        for (const side of [-1, 1])
            fixed.box(
                [x + side * (w / 2 - 0.07), h * 0.64, z + 0.276],
                [0.07, 0.095, 0.026],
                '#cfbd99',
            );
    }
    fixed.box([-0.98, 0.97, -1.11], [0.8, 0.7, 0.47], '#645a53');
    fixed.box([-0.98, 0.94, -0.859], [0.71, 0.48, 0.043], '#8b7860');
    for (let row = 0; row < 3; row++)
        fixed.box([-0.98, 0.79 + row * 0.15, -0.828], [0.65, 0.025, 0.02], '#605f56');
    for (let k = 0; k < 4; k++)
        fixed.oval([-1.22 + k * 0.15, 1.22, -0.848], [0.034, 0.034, 0.026], '#cfb57e');
    // Oversized treadle above a beveled pedalboard.
    fixed.box([-0.46, 0.075, 0.02], [0.74, 0.15, 0.94], slate, [0, 0.03, 0]);
    s.pivot = [-0.46, 0.19, 0.03];
    accent.box([0, 0.025, 0], [0.53, 0.095, 0.76], '#bc854d');
    for (let k = 0; k < 6; k++)
        accent.box([0, 0.083, -0.26 + k * 0.108], [0.47, 0.028, 0.042], '#534f48');
    fixed.rod([-0.77, 0.06, -0.22], [-1.35, 0.05, -0.34], 0.025, 0.025, '#564c49');
    fixed.rod([-1.35, 0.05, -0.34], [-1.47, 0.1, -0.96], 0.025, 0.025, '#564c49');
    for (let i = 0; i < 14; i++) {
        const x = (i % 2 ? -1 : 1) * (1.47 + 0.19 * (i % 3));
        const z = -1.32 + 0.2 * (i % 7);
        tuft(green, x, z, 0.2 + (i % 3) * 0.09, i % 2 ? '#8e9168' : '#9a7d87', i);
    }
    // Gritstone beds emerge in layers at the edges of the mill yard.
    for (let i = 0; i < 3; i++) {
        const x = 2.05 - i * 0.22,
            z = -0.61 + 0.37 * i;
        fixed.oval([x, 0.19, z], [0.48, 0.26, 0.38], '#8c8271', [0, 0.72 * i, 0]);
        fixed.oval([x - 0.025, 0.33, z], [0.42, 0.16, 0.36], '#a59983', [0, 0.72 * i, 0]);
    }
    for (let i = 0; i < 5; i++) {
        const z = 0.46 + 0.29 * i;
        fixed.oval(
            [0.12 + Math.sin(i) * 0.22, 0.022, z],
            [0.39, 0.044, 0.24],
            i % 2 ? '#a79478' : '#9b8b78',
            [0, i * 0.7, 0],
        );
    }
    obstacle(s, -1.68, -1.48, 0.65);
    obstacle(s, 1.71, -1.49, 0.65);
    obstacle(s, -0.95, -1.06, 0.43);
    s.motion = 'treadle';
}
