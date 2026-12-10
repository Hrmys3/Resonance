import { blossoms, obstacle, tree, tuft, type Model, type Studio } from './Model';

function roof(
    m: Model,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    rise: number,
    color: string,
) {
    const half = w / 2;
    const slope = Math.atan2(rise, half);
    for (const side of [-1, 1]) {
        m.box(
            [x + side * half * 0.5, y + rise * 0.5, z],
            [Math.hypot(half, rise) + 0.05, 0.11, d],
            color,
            [0, 0, -side * slope],
        );
    }
    m.relief(
        [
            [x - half + 0.13, y],
            [x + half - 0.13, y],
            [x, y + rise - 0.04],
        ],
        z + d * 0.5 - 0.18,
        0.08,
        '#c6a57a',
    );
}

function chair(m: Model, x: number, y: number, z: number, wood: string, fabric: string) {
    for (const dx of [-0.16, 0.16]) {
        m.rod([x + dx * 1.15, y, z + 0.145], [x + dx, y + 0.3, z + 0.13], 0.027, 0.028, wood);
        m.rod([x + dx * 1.15, y, z - 0.14], [x + dx, y + 0.68, z - 0.17], 0.027, 0.032, wood);
    }
    m.box([x, y + 0.29, z], [0.39, 0.065, 0.34], fabric);
    for (let i = 0; i < 2; i++)
        m.box([x, y + 0.53 + i * 0.098, z - 0.168], [0.37, 0.067, 0.048], fabric, [-0.06, 0, 0]);
}

export function blues(s: Studio) {
    const { fixed, outline, green, accent } = s;
    const x = -0.52,
        z = -1.32;
    for (const m of [fixed, outline]) {
        m.box([x, 0.87, z], [2.35, 1.49, 1.35], '#ab815e');
        roof(m, x, 1.67, z, 2.66, 1.78, 0.69, '#718b84');
        m.box([x, 1.53, z + 0.99], [2.69, 0.13, 0.83], '#95a19a', [0.17, 0, 0]);
        m.box([x, 0.19, z + 0.89], [2.6, 0.26, 1.04], '#9d7756');
        for (const a of [-1.19, 1.19])
            m.box([x + a, 0.88, z + 1.28], [0.082, 1.25, 0.082], '#d5b088');
    }
    obstacle(s, x, z, 1.18);
    for (let j = 0; j < 10; j++) {
        fixed.box(
            [x, 0.25 + j * 0.14, z + 0.69],
            [2.32, 0.055, 0.05],
            j % 3 ? '#b99470' : '#c19a72',
        );
    }
    for (let j = 0; j < 16; j++) {
        fixed.box(
            [x - 1.2 + j * 0.16, 1.565, z + 0.98],
            [0.016, 0.024, 0.8],
            '#bec5b3',
            [0.17, 0, 0],
        );
    }
    for (const a of [-0.76, 0.73]) {
        fixed.box([x + a, 0.96, z + 0.73], [0.57, 0.69, 0.09], '#e0c39a');
        fixed.box([x + a, 0.96, z + 0.79], [0.44, 0.55, 0.04], '#657c72');
        fixed.box([x + a, 0.96, z + 0.82], [0.032, 0.54, 0.035], '#d0b590');
        fixed.box([x + a, 0.95, z + 0.82], [0.43, 0.04, 0.035], '#d0b590');
    }
    fixed.box([x, 0.83, z + 0.75], [0.53, 1.05, 0.1], '#56736b');
    fixed.box([x + 0.17, 0.79, z + 0.82], [0.045, 0.075, 0.022], '#dbb875');
    for (let j = 0; j < 3; j++)
        fixed.box([x + 0.2, 0.05 + j * 0.077, z + 1.7 - j * 0.13], [0.89, 0.1, 0.19], '#ba9a74');
    s.pivot = [x - 0.7, 0.32, z + 1.1];
    chair(accent, 0, 0.055, 0, '#644f41', '#cead7d');
    for (const side of [-1, 1]) {
        accent.rod([side * 0.18, 0.055, -0.24], [side * 0.18, 0.022, 0], 0.025, 0.025, '#805d40');
        accent.rod([side * 0.18, 0.022, 0], [side * 0.18, 0.07, 0.26], 0.025, 0.025, '#805d40');
    }
    for (let j = 0; j < 3; j++) {
        const xx = 1.8 + j * 0.08,
            zz = 0.2 - j * 0.83;
        fixed.oval([xx, 0.13, zz], [0.73, 0.19, 0.66], '#a86f50', [0, j * 0.22, 0]);
        fixed.oval([xx + 0.03, 0.3, zz], [0.61, 0.13, 0.55], '#d3a175', [0, j * 0.22, 0]);
    }
    for (let j = 0; j < 8; j++)
        tuft(green, 2.12 + Math.sin(j) * 0.25, -1.8 + j * 0.42, 0.3 + (j % 3) * 0.1, '#909856', j);
    tree(fixed, -2.03, -0.55, 0.56, 41, ['#7b855b', '#93935f', '#8d9a65', '#a3a165']);
    for (let i = 0; i < 9; i++) {
        fixed.box([x + 1.185, 0.34 + i * 0.14, z], [0.036, 0.045, 1.29], '#c39c78');
    }
    fixed.box([x + 1.21, 1.05, z], [0.06, 0.63, 0.56], '#dec19c');
    fixed.box([x + 1.25, 1.06, z], [0.04, 0.49, 0.41], '#748a7e');
    fixed.box([x + 1.28, 1.06, z], [0.03, 0.035, 0.41], '#bdab8e');
    for (let i = 0; i < 5; i++) {
        const z = 1.21 + i * 0.27;
        fixed.oval(
            [1.72 + 0.19 * Math.sin(i), 0.024, z],
            [0.52, 0.026, 0.32],
            i % 2 ? '#8a9c89' : '#91a894',
            [0, 0.22, 0],
            true,
        );
        tuft(green, 2.15, z, 0.26 + (i % 2) * 0.21, '#98965e', i);
    }
    s.motion = 'chair';
}

function guitar(m: Model, x: number, y: number, z: number) {
    const contour = [
        [-0.01, 0],
        [-0.19, 0.02],
        [-0.28, 0.12],
        [-0.29, 0.24],
        [-0.24, 0.34],
        [-0.15, 0.41],
        [-0.14, 0.48],
        [-0.19, 0.54],
        [-0.17, 0.63],
        [-0.09, 0.7],
        [0.09, 0.7],
        [0.18, 0.64],
        [0.19, 0.55],
        [0.14, 0.47],
        [0.15, 0.41],
        [0.24, 0.35],
        [0.29, 0.23],
        [0.28, 0.12],
        [0.18, 0.03],
        [0.01, 0],
    ];
    const points = (factor: number): [number, number][] =>
        contour.map(([a, b]) => [x + a * factor + b * 0.12, y + b]);
    m.relief(points(1.01), z, 0.134, '#915934');
    m.relief(points(0.96), z + 0.134, 0.016, '#e3ae6d');
    m.cylinder([x + 0.062, y + 0.465, z + 0.157], 0.086, 0.086, 0.018, '#81563a', 16, [
        Math.PI / 2,
        0,
        0,
    ]);
    m.cylinder([x + 0.062, y + 0.465, z + 0.171], 0.066, 0.066, 0.013, '#433f37', 16, [
        Math.PI / 2,
        0,
        0,
    ]);
    m.box([x + 0.103, y + 0.9, z + 0.142], [0.09, 0.63, 0.045], '#775338', [0, 0, -0.115]);
    m.box([x + 0.151, y + 1.28, z + 0.137], [0.14, 0.21, 0.065], '#b58356', [0, 0, -0.115]);
    m.box([x + 0.026, y + 0.24, z + 0.166], [0.19, 0.041, 0.035], '#765139');
    for (let i = 0; i < 3; i++) {
        const offset = (i - 1) * 0.022;
        m.rod(
            [x + 0.029 + offset, y + 0.25, z + 0.191],
            [x + 0.15 + offset, y + 1.27, z + 0.178],
            0.004,
            0.004,
            '#efe1af',
            4,
        );
    }
}

export function bossa(s: Studio) {
    const { fixed, green, outline, accent } = s;
    for (const m of [fixed, outline]) {
        m.box([-0.21, 0.49, -1.8], [3.15, 0.98, 0.19], '#e7cdaa');
        m.box([-1.66, 1.25, -1.32], [0.18, 2.5, 1.1], '#e9d9b7');
        m.box([1.32, 1.25, -1.78], [0.19, 2.5, 0.22], '#eddfc1');
        m.box([-0.13, 2.44, -1.64], [3.29, 0.16, 0.47], '#eee4ca');
        m.box([-0.12, 1.01, -1.7], [3.2, 0.11, 0.42], '#8c775a');
    }
    for (const xx of [-1.4, 0.92]) {
        for (let j = 0; j < 9; j++)
            fixed.box([xx, 1.13 + j * 0.144, -1.66], [0.39, 0.102, 0.14], '#8b9f88', [-0.29, 0, 0]);
    }
    fixed.box([-0.43, 1.73, -1.79], [0.055, 1.37, 0.09], '#967d59');
    fixed.box([-0.2, 0.045, -0.87], [3.28, 0.09, 2.14], '#caa982');
    for (let i = 0; i < 12; i++)
        fixed.box([-1.69 + i * 0.265, 0.093, -0.87], [0.012, 0.008, 2.13], '#ad8e6c');
    chair(fixed, -0.9, 0.1, -0.74, '#8a6748', '#bba378');
    chair(fixed, 0.64, 0.1, -0.38, '#906c4d', '#c4ac7d');
    guitar(accent, 0, 0, 0);
    s.pivot = [0.15, 0.1, -0.44];
    fixed.box([-0.92, 1.07, -1.53], [0.33, 0.02, 0.2], '#f5e9d0', [0.035, 0.24, 0]);
    fixed.box([-0.8, 1.1, -1.54], [0.09, 0.014, 0.2], '#e5d7bc', [0.035, 0.24, 0.38]);
    obstacle(s, -0.92, -1.52, 0.73);
    obstacle(s, 0.8, -1.55, 0.63);
    obstacle(s, 0.61, -0.39, 0.25);
    fixed.oval([0, 0.59, -2.38], [1.65, 0.51, 0.41], '#779e8e', [0, -0.2, 0]);
    fixed.oval([0.83, 0.72, -2.46], [0.56, 0.84, 0.48], '#90b39b', [0, 0.35, -0.14]);
    for (let i = 0; i < 11; i++) {
        fixed.box(
            [-1.63 + i * 0.29, 0.06, 0.55 + Math.sin(i * 0.51) * 0.13],
            [0.23, 0.025, 0.059],
            '#807e6c',
            [0, -Math.cos(i * 0.51) * 0.23, 0],
        );
    }
    for (const x of [-2.23, 1.83]) {
        fixed.cylinder([x, 0.25, -0.37], 0.23, 0.18, 0.5, '#bd8766', 10);
        for (let i = 0; i < 7; i++) {
            const theta = i * 2.4 + x;
            green.oval(
                [x + Math.cos(theta) * 0.16, 0.69 + (i % 3) * 0.12, -0.37 + Math.sin(theta) * 0.15],
                [0.12, 0.33, 0.06],
                i % 2 ? '#72957b' : '#638877',
                [Math.sin(theta) * 0.62, theta, Math.cos(theta) * 0.54],
                true,
            );
        }
    }
    blossoms(green, 1.63, 1.27, 0.3, 6, ['#ecd2a3', '#e7b789'], 203);
    // A low coastal mosaic gives the visitor a route from the boardwalk to the window.
    for (let i = 0; i < 17; i++) {
        const z = 0.88 + i * 0.13;
        const x = 0.68 * Math.sin(z * 2.3);
        for (const side of [-1, 1]) {
            fixed.box(
                [x * 0.36 + side * 0.47, 0.029, z],
                [0.18, 0.039, 0.12],
                i % 3 ? '#ede0b7' : '#a7a898',
                [0, 0.19 * Math.cos(z * 2.3), 0],
            );
        }
    }
    fixed.oval([2.46, 0.017, 0.1], [0.43, 0.033, 1.2], '#82b7a9', [0, -0.2, 0], true);
    fixed.oval([2.52, 0.044, 0.25], [0.09, 0.013, 0.72], '#c4dcc1', [0, -0.18, 0], true);
    s.motion = 'strings';
}
