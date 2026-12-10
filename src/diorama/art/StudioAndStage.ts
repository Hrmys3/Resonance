import { obstacle, tuft, type Studio } from './Model';

export function electronic(s: Studio) {
    const { fixed, outline, green, accent } = s;
    for (const m of [fixed, outline]) {
        m.box([-0.34, 1.05, -1.72], [2.58, 2.1, 0.32], '#99846c');
        m.box([-0.34, 1.76, -1.47], [2.4, 0.37, 0.25], '#969d8c');
        m.box([-0.34, 0.7, -1.39], [2.46, 1.05, 0.63], '#4f6765', [-0.15, 0, 0]);
        m.box([1.35, 0.73, -1.53], [0.62, 1.46, 0.61], '#ad896b');
        m.box([1.35, 0.75, -1.2], [0.51, 1.28, 0.044], '#4c5853');
    }
    obstacle(s, -0.34, -1.55, 1.16);
    obstacle(s, 1.39, -1.52, 0.43);
    for (let i = 0; i < 9; i++) {
        const x = -1.38 + i * 0.259;
        fixed.box([x, 1.18, -1.4], [0.232, 0.88, 0.13], ['#567276', '#8f9788', '#617b76'][i % 3]);
        for (let j = 0; j < 3; j++) {
            fixed.cylinder(
                [x, 1.43 - j * 0.2, -1.313],
                0.049,
                0.055,
                0.07,
                j === 0 ? '#d7c69f' : '#344b4e',
                9,
                [Math.PI / 2, 0, 0],
            );
        }
        fixed.box([x, 1.64, -1.326], [0.15, 0.028, 0.025], '#ead8b1');
        if (i % 2 === 0) {
            const x2 = x + 0.29;
            const hue = i % 4 ? '#d28c63' : '#dbbe7f';
            fixed.rod([x, 0.99, -1.28], [x + 0.035, 0.8, -1.18], 0.014, 0.014, hue, 5);
            fixed.rod([x + 0.035, 0.8, -1.18], [x2 - 0.04, 0.78, -1.17], 0.014, 0.014, hue, 5);
            fixed.rod([x2 - 0.04, 0.78, -1.17], [x2, 1.17, -1.28], 0.014, 0.014, hue, 5);
        }
    }
    fixed.box([-0.34, 0.68, -0.94], [2.49, 0.17, 0.61], '#bb9168');
    fixed.box([-0.34, 0.785, -0.9], [2.28, 0.055, 0.42], '#526660');
    for (let i = 0; i < 14; i++) {
        const x = -1.32 + i * 0.15;
        fixed.box([x, 0.826, -0.78], [0.133, 0.051, 0.22], '#e3dcc3');
        if ([0, 1, 3, 4, 5].includes(i % 7))
            fixed.box([x + 0.068, 0.86, -0.845], [0.06, 0.057, 0.15], '#4d5550');
    }
    for (const y of [0.48, 1.08]) {
        fixed.cylinder([1.35, y, -1.154], 0.19, 0.2, 0.06, '#75857a', 16, [Math.PI / 2, 0, 0]);
        fixed.cylinder([1.35, y, -1.108], 0.09, 0.155, 0.078, '#414e47', 16, [Math.PI / 2, 0, 0]);
    }
    // A playable tape transport on a separate signal bench.
    fixed.box([-1.65, 0.32, 0.07], [0.82, 0.64, 0.62], '#8f795f');
    fixed.box([-1.65, 0.67, 0.07], [0.87, 0.05, 0.62], '#d3c1a1');
    s.pivot = [-1.82, 0.74, 0.04];
    for (const x of [0, 0.355]) {
        const part = x === 0 ? accent : fixed;
        const xx = x === 0 ? 0 : s.pivot[0] + x;
        const yy = x === 0 ? 0 : s.pivot[1];
        const zz = x === 0 ? 0 : s.pivot[2];
        part.cylinder([xx, yy, zz], 0.155, 0.155, 0.065, '#a88e68', 18);
        part.cylinder([xx, yy + 0.046, zz], 0.134, 0.134, 0.03, '#d9c799', 18);
        for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI * 2) / 3;
            part.cylinder(
                [xx + Math.sin(a) * 0.074, yy + 0.068, zz + Math.cos(a) * 0.074],
                0.025,
                0.025,
                0.017,
                '#736955',
                6,
            );
        }
    }
    for (let i = 0; i < 6; i++) {
        const x = 0.48 + i * 0.25;
        const h = 0.16 + i * 0.078;
        green.box([x, h * 0.5, 1.07 + i * 0.035], [0.15, h, 0.35], i % 2 ? '#93a292' : '#b1ad8c');
    }
    fixed.box([0, 0.04, -0.74], [3.88, 0.08, 2.14], '#948e79');
    for (let j = 0; j < 5; j++)
        fixed.box([1.29 + j * 0.105, 0.087, -0.22], [0.05, 0.012, 0.5], '#6f776a');
    // Twin VU meters and a conduit are readable from the back of the open workbench.
    for (const xx of [-0.7, 0.06]) {
        fixed.box([xx, 1.78, -1.315], [0.55, 0.21, 0.09], '#454f4a');
        fixed.box([xx, 1.79, -1.257], [0.46, 0.15, 0.039], '#dec8a0');
        fixed.rod([xx, 1.72, -1.228], [xx - 0.079, 1.83, -1.228], 0.01, 0.005, '#87694d', 4);
    }
    for (let i = 0; i < 7; i++) {
        const z = 0.46 + i * 0.32;
        fixed.box([-0.38, 0.027, z], [0.68, 0.049, 0.18], i % 4 === 0 ? '#ab9e77' : '#8e9e92');
    }
    s.motion = 'reel';
}

export function cinematic(s: Studio) {
    const { fixed, outline, green, accent } = s;
    const arch = (
        m: typeof fixed,
        x: number,
        y: number,
        z: number,
        width: number,
        rise: number,
        color: string,
    ) => {
        for (const side of [-1, 1]) m.box([x + side * width, y * 0.5, z], [0.17, y, 0.21], color);
        let px = x - width,
            py = y;
        for (let i = 1; i <= 14; i++) {
            const a = Math.PI - (i / 14) * Math.PI;
            const xx = x + width * Math.cos(a),
                yy = y + rise * Math.sin(a);
            m.rod([px, py, z], [xx, yy, z], 0.12, 0.12, color, 6);
            px = xx;
            py = yy;
        }
    };
    for (const m of [fixed, outline]) {
        m.box([0, 0.16, -1.41], [3.29, 0.32, 1.65], '#ad987c');
        arch(m, 0, 1.62, -1.69, 1.61, 0.98, '#b4a487');
        arch(m, 0, 1.52, -1.98, 1.42, 0.83, '#8b9b90');
        m.relief(
            [
                [-1.31, 0.3],
                [-1.31, 0.96],
                [-0.92, 1.24],
                [-0.65, 1.09],
                [-0.08, 1.76],
                [0.26, 1.33],
                [0.67, 1.6],
                [1.31, 1.08],
                [1.31, 0.3],
            ],
            -2.04,
            0.12,
            '#829b9a',
        );
    }
    obstacle(s, -1.47, -1.6, 0.4);
    obstacle(s, 1.46, -1.61, 0.4);
    obstacle(s, 0, -1.92, 0.88);
    fixed.relief(
        [
            [-1.33, 0.3],
            [-1.33, 0.82],
            [-0.85, 1.15],
            [-0.32, 0.95],
            [0.02, 1.14],
            [0.54, 0.92],
            [1.02, 1.3],
            [1.33, 1.09],
            [1.33, 0.3],
        ],
        -1.9,
        0.07,
        '#749083',
    );
    fixed.relief(
        [
            [-1.29, 0.3],
            [-1.29, 0.64],
            [-0.8, 0.72],
            [-0.17, 0.56],
            [0.28, 0.81],
            [0.82, 0.71],
            [1.29, 0.9],
            [1.29, 0.3],
        ],
        -1.77,
        0.055,
        '#607666',
    );
    for (let j = 0; j < 3; j++)
        fixed.box(
            [0, 0.053 + j * 0.096, -0.33 - j * 0.14],
            [1.43 + j * 0.14, 0.105, 0.21],
            '#d8bf96',
        );
    for (const side of [-1, 1]) {
        const x = side * 1.44;
        for (let i = 0; i < 3; i++)
            fixed.box([x, 0.49 + i * 0.36, -1.33], [0.26, 0.18, 0.19], '#bfa884');
        fixed.rod([x, 0.18, -0.9], [x * 1.08, 1.76, -0.73], 0.025, 0.027, '#8d7756');
        fixed.cylinder([x * 1.08, 1.74, -0.7], 0.12, 0.1, 0.18, '#b7905d', 10, [Math.PI / 2, 0, 0]);
    }
    // A pleated acoustic drape: motion changes the light between its folds.
    s.pivot = [0, 2.03, -1.42];
    for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++)
            accent.rod(
                [side * (1.3 + i * 0.046), -1.57 + (i % 2) * 0.06, 0.018 * (i % 2)],
                [side * (1.05 + i * 0.091), -0.055 - i * 0.028, 0.045 * (i % 2)],
                0.058,
                0.082,
                i % 2 ? '#a57566' : '#865d55',
                7,
            );
    }
    // A hand-cranked projector on its tripod establishes the film set from behind.
    const x = -1.54,
        z = 0.68;
    for (let i = 0; i < 3; i++) {
        const a = i * 2.094;
        fixed.rod(
            [x + Math.sin(a) * 0.25, 0.03, z + Math.cos(a) * 0.25],
            [x, 0.66, z],
            0.029,
            0.041,
            '#916f4f',
        );
    }
    fixed.box([x, 0.81, z], [0.27, 0.31, 0.39], '#536562');
    for (const offset of [-0.12, 0.14]) {
        fixed.cylinder([x, 1.06, z + offset], 0.132, 0.132, 0.09, '#a3957c', 14, [
            0,
            0,
            Math.PI / 2,
        ]);
        fixed.cylinder([x - 0.05, 1.06, z + offset], 0.044, 0.044, 0.035, '#66716a', 8, [
            0,
            0,
            Math.PI / 2,
        ]);
    }
    fixed.cylinder([x, 0.83, z - 0.25], 0.065, 0.071, 0.2, '#a49069', 10, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 8; i++)
        tuft(
            green,
            1.84 + 0.33 * Math.sin(i * 1.6),
            -1.4 + i * 0.43,
            0.24 + (i % 3) * 0.08,
            '#778663',
            i,
        );
    for (let i = 0; i < 6; i++) {
        const side = i < 3 ? 1 : -1;
        const x = side * (2.05 + (i % 3) * 0.15),
            z = -1.65 + (i % 3) * 0.58;
        const h = 0.64 + (i % 3) * 0.17;
        fixed.rod([x, 0.02, z], [x, 0.43, z], 0.048, 0.035, '#816f55');
        for (let j = 0; j < 3; j++)
            green.cylinder(
                [x, 0.27 + j * h * 0.2, z],
                0.012,
                0.26 - j * 0.045,
                h * (0.56 - j * 0.06),
                ['#647d69', '#77927b', '#86a187'][j],
                7,
            );
    }
    s.motion = 'curtain';
}
