import { bench, obstacle, tuft, type Studio } from './Model';

const timber = '#986d47';
const plywood = '#b78e57';
const iron = '#43514e';
const paper = '#e4d3a5';

/** A Kingston sound crew's pull cart opens onto a mangrove-fringed dock. */
export function reggae(s: Studio) {
    const { fixed, green, accent, outline } = s;
    for (const m of [fixed, outline]) {
        m.box([-0.5, 0.24, -1.31], [2.58, 0.24, 1.01], '#78664c');
        for (const x of [-1.24, 0.22]) {
            m.cylinder([x, 0.235, -0.84], 0.19, 0.19, 0.12, iron, 12, [Math.PI / 2, 0, 0]);
            m.box([x, 0.79, -1.27], [1.1, 0.86, 0.91], timber);
            m.box([x, 1.46, -1.28], [0.94, 0.47, 0.78], plywood);
        }
        m.box([-1.24, 1.99, -1.29], [0.78, 0.6, 0.63], '#797b60');
        m.box([-1.24, 2.51, -1.31], [0.66, 0.42, 0.53], '#99764b');
        m.box([0.22, 1.98, -1.31], [0.71, 0.56, 0.61], '#9d754a');
    }
    // Folded bass-horn mouths show their angled plywood flare.
    for (const x of [-1.24, 0.22]) {
        fixed.box([x, 0.78, -0.801], [0.89, 0.63, 0.031], '#3e4840');
        for (const side of [-1, 1])
            fixed.box([x + side * 0.216, 0.79, -0.761], [0.366, 0.49, 0.077], '#c49a62', [
                0,
                side * 0.18,
                side * 0.32,
            ]);
        fixed.box([x, 1.44, -0.87], [0.78, 0.32, 0.034], '#565d4e');
        for (let i = 0; i < 4; i++)
            fixed.box([x, 1.32 + i * 0.084, -0.841], [0.74, 0.017, 0.031], '#c0a16c');
        fixed.cylinder([x, 1.99, -0.943], 0.242, 0.245, 0.052, '#617066', 16, [Math.PI / 2, 0, 0]);
    }
    s.pivot = [-1.24, 1.99, -0.903];
    for (const x of [0, 1.46]) {
        accent.cylinder([x, 0, 0], 0.083, 0.198, 0.087, iron, 16, [Math.PI / 2, 0, 0]);
        accent.cylinder([x, 0, 0.054], 0.028, 0.082, 0.048, '#b0a174', 12, [Math.PI / 2, 0, 0]);
    }
    fixed.box([-1.24, 2.52, -1.025], [0.49, 0.16, 0.035], iron);
    // Tow handle, coils of cable and an unmarked seven-inch sleeve.
    for (const x of [0.7, 1.01])
        fixed.rod([x, 0.32, -1.21], [x + 0.64, 0.76, -1.1], 0.037, 0.03, iron);
    fixed.rod([1.34, 0.76, -1.1], [1.65, 0.76, -1.1], 0.038, 0.038, iron);
    fixed.box([1.19, 0.21, -0.56], [0.62, 0.42, 0.56], '#79664c');
    fixed.box([1.19, 0.45, -0.56], [0.42, 0.031, 0.43], paper, [0, -0.22, 0]);
    fixed.cylinder([1.18, 0.471, -0.56], 0.064, 0.064, 0.009, '#525951', 10);
    for (let i = 0; i < 10; i++)
        fixed.box(
            [-1.57 + i * 0.35, 0.029, 0.16],
            [0.335, 0.053, 1.04],
            i % 3 ? '#b5966b' : '#a58a61',
        );
    // Five exposed prop roots distinguish the harbour edge in silhouette.
    const x = 1.65,
        z = -1.75;
    for (let i = 0; i < 5; i++) {
        const a = i * 1.257;
        green.rod(
            [x + 0.42 * Math.cos(a), 0.02, z + 0.43 * Math.sin(a)],
            [x, 0.67, z],
            0.053,
            0.08,
            '#806c4c',
            6,
        );
    }
    green.rod([x, 0.55, z], [x + 0.07, 1.23, z], 0.109, 0.073, '#78664b');
    for (let i = 0; i < 4; i++)
        green.oval(
            [x + 0.28 * Math.cos(i * 2.3), 1.27 + (i % 2) * 0.2, z + 0.25 * Math.sin(i * 2.3)],
            [0.43, 0.27, 0.36],
            i % 2 ? '#789267' : '#668365',
            [0, i, 0],
            true,
        );
    // Shallow water in a side inlet sits beside a bollard and the landing, away from the cart.
    fixed.oval([1.84, 0.013, 0.42], [0.77, 0.034, 1.05], '#71a6a0', [0, 0.33, 0]);
    for (let i = 0; i < 3; i++)
        fixed.box(
            [1.74 + i * 0.14, 0.059, 0.06 + i * 0.21],
            [0.39, 0.012, 0.037],
            '#a9c1a6',
            [0, -0.38, 0],
        );
    for (const z of [0.86, 1.5]) {
        fixed.cylinder([1.09, 0.2, z], 0.087, 0.108, 0.4, timber, 8);
        fixed.cylinder([1.09, 0.35, z], 0.118, 0.119, 0.074, '#c1ab7b', 8);
    }
    for (let i = 0; i < 4; i++)
        fixed.box(
            [0.06, 0.035, 0.87 + i * 0.22],
            [1.11, 0.068, 0.207],
            i % 2 ? '#b89a70' : '#ad8e65',
        );
    obstacle(s, -1.18, -1.27, 0.7);
    obstacle(s, 0.21, -1.27, 0.66);
    obstacle(s, 1.63, -1.77, 0.25);
    s.motion = 'woofer';
}

/** A neighborhood dance-club patio. The parquet traces a ring around open floor. */
export function tango(s: Studio) {
    const { fixed, green, accent, outline } = s;
    const plaster = '#b88472',
        frame = '#677b76',
        walnut = '#7d5744';
    for (const m of [fixed, outline]) {
        m.box([0, 0.23, -1.56], [3.23, 0.46, 0.94], '#ab937e');
        for (let i = 0; i < 3; i++) {
            const x = -1.05 + i * 1.05,
                half = 0.48;
            for (const side of [-1, 1])
                m.box([x + side * half, 0.99, -1.81], [0.12, 1.96, 0.35], plaster);
            // The open lunette in each arcade remains readable against the sky.
            for (let j = 0; j < 8; j++) {
                const a = (j * Math.PI) / 8,
                    b = ((j + 1) * Math.PI) / 8;
                m.rod(
                    [x + half * Math.cos(a), 1.86 + 0.45 * Math.sin(a), -1.81],
                    [x + half * Math.cos(b), 1.86 + 0.45 * Math.sin(b), -1.81],
                    0.096,
                    0.096,
                    plaster,
                    6,
                );
            }
            m.box([x, 2.43, -1.78], [1.14, 0.14, 0.54], '#ab7961');
        }
    }
    for (let i = 0; i < 3; i++) {
        const x = -1.05 + i * 1.05;
        fixed.box([x, 1.85, -1.8], [0.87, 0.048, 0.09], frame);
        for (let j = 1; j < 4; j++) {
            const a = (j * Math.PI) / 4;
            fixed.rod(
                [x, 1.86, -1.81],
                [x + 0.404 * Math.cos(a), 1.86 + 0.39 * Math.sin(a), -1.81],
                0.022,
                0.022,
                frame,
            );
        }
    }
    fixed.box([0.02, 0.023, 0.08], [2.95, 0.046, 1.85], walnut);
    for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 8; col++) {
            const x = -1.1 + col * 0.32,
                z = -0.5 + row * 0.36;
            fixed.box(
                [x, 0.056, z],
                [0.18, 0.024, 0.319],
                (row + col) % 3 ? '#b58a61' : '#c59b6b',
                [0, (col % 2 ? -1 : 1) * 0.55, 0],
            );
        }
    }
    // A compact bandoneon with two button boxes, alternating folds and two hand straps.
    s.pivot = [-0.33, 0.84, -1.16];
    fixed.box([-0.53, 0.85, -1.16], [0.39, 0.48, 0.52], walnut);
    fixed.box([-0.53, 0.86, -0.89], [0.32, 0.38, 0.035], '#4a5149');
    for (let j = 0; j < 9; j++) {
        const x = 0.032 + j * 0.065,
            h = j % 2 ? 0.349 : 0.427;
        accent.box([x, (0.02 * j) / 8, 0], [0.066, h, h], j % 2 ? '#996b58' : '#d1a776');
    }
    accent.box([0.72, 0.018, 0], [0.34, 0.48, 0.53], '#674b3d');
    accent.box([0.72, 0.018, 0.277], [0.28, 0.39, 0.026], '#48534d');
    for (let i = 0; i < 6; i++) {
        const xx = (i % 2) * 0.096,
            yy = Math.floor(i / 2) * 0.095;
        fixed.oval([-0.585 + xx, 0.756 + yy, -0.859], [0.026, 0.026, 0.017], paper);
        accent.oval([0.666 + xx, -0.084 + yy, 0.296], [0.026, 0.026, 0.017], paper);
    }
    fixed.rod([-0.59, 1.09, -1.28], [-0.49, 1.19, -1.11], 0.035, 0.034, '#685044');
    accent.rod([0.68, 0.263, -0.11], [0.77, 0.338, 0.05], 0.035, 0.033, '#685044');
    for (const x of [-1.68, 1.52]) {
        bench(fixed, x, -0.45, 0.57, walnut, frame);
        fixed.cylinder([x, 0.18, -1.24], 0.21, 0.15, 0.35, '#b7795d', 10);
        for (let i = 0; i < 4; i++)
            green.oval(
                [x + 0.11 * Math.cos(i * 2), 0.45 + i * 0.075, -1.24 + 0.13 * Math.sin(i)],
                [0.17, 0.31, 0.13],
                i % 2 ? '#809677' : '#6e8969',
                [0, i, i * 0.19],
                true,
            );
    }
    for (let row = 0; row < 2; row++)
        for (let col = 0; col < 7; col++)
            fixed.box(
                [-1.13 + col * 0.38, 0.022, 1.13 + row * 0.3],
                [0.37, 0.042, 0.281],
                (row + col) % 2 ? '#a58274' : '#d5bd96',
            );
    for (const x of [-1.83, 1.84]) {
        green.rod([x, 0.04, -1.67], [x - 0.15, 1.5, -1.72], 0.026, 0.023, '#887555');
        for (let i = 0; i < 5; i++)
            green.oval(
                [x - 0.11 + 0.1 * Math.sin(i), 0.31 + i * 0.29, -1.69],
                [0.12, 0.092, 0.088],
                i % 2 ? '#9aaf7c' : '#8f996c',
                [0, 0, i * 0.7],
            );
    }
    obstacle(s, 0.04, -1.49, 0.72);
    obstacle(s, -1.29, -1.6, 0.38);
    obstacle(s, 1.35, -1.6, 0.38);
    s.motion = 'bellows';
}

/** A Bronx park jam. Decks, mixer and sleeve crate face the open painted court. */
export function hiphop(s: Studio) {
    const { fixed, green, accent, outline } = s;
    const blue = '#6c8e91',
        brick = '#a06450',
        deck = '#a9a393';
    for (const m of [fixed, outline]) {
        m.box([-0.3, 0.09, -0.41], [3.86, 0.18, 2.32], blue);
        m.box([-0.5, 0.56, -1.55], [3.39, 1.12, 0.23], brick);
        m.rod([1.17, 0.09, -1.59], [1.17, 2.48, -1.59], 0.077, 0.063, iron);
        m.rod([1.17, 2.41, -1.56], [1.17, 2.23, -1.1], 0.044, 0.044, iron);
        m.box([1.17, 2.23, -1.09], [1.21, 0.81, 0.093], '#e3d8bc');
        m.box([-0.57, 0.79, -0.69], [2.42, 0.14, 0.87], '#7d6352');
        for (const x of [-1.55, 0.39]) m.box([x, 0.44, -0.7], [0.096, 0.68, 0.53], iron);
    }
    for (const x of [0.953, 1.387]) fixed.box([x, 2.2, -1.034], [0.036, 0.29, 0.025], brick);
    for (const y of [2.06, 2.35]) fixed.box([1.17, y, -1.033], [0.47, 0.031, 0.024], brick);
    for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6,
            b = ((i + 1) * Math.PI) / 6;
        const rim = (k: number): [number, number, number] => [
            1.17 + Math.cos(k) * 0.19,
            2.01,
            -0.797 + Math.sin(k) * 0.19,
        ];
        fixed.rod(rim(a), rim(b), 0.023, 0.023, '#b36344', 6);
        if (i % 2 === 0)
            fixed.rod(
                rim(a),
                [1.17 + Math.cos(b) * 0.11, 1.76, -0.797 + Math.sin(b) * 0.11],
                0.012,
                0.011,
                paper,
                4,
            );
    }
    // Two platters enable the hand-off between copies. A cue stripe makes the moving record readable.
    for (let i = 0; i < 2; i++) {
        const x = -1.28 + 1.39 * i;
        fixed.box([x, 0.91, -0.67], [0.8, 0.11, 0.65], deck);
        fixed.cylinder([x - 0.044, 0.983, -0.64], 0.257, 0.266, 0.044, iron, 24);
        fixed.cylinder([x + 0.27, 0.998, -0.87], 0.049, 0.053, 0.059, '#695d51', 10);
        fixed.rod([x + 0.27, 1.04, -0.87], [x + 0.17, 1.037, -0.56], 0.015, 0.013, paper, 6);
        fixed.box([x + 0.166, 1.039, -0.55], [0.069, 0.036, 0.061], '#bd794a');
        if (i === 0) {
            s.pivot = [x - 0.044, 1.013, -0.64];
            accent.cylinder([0, 0, 0], 0.239, 0.239, 0.014, '#343f44', 28);
            accent.cylinder([0, 0.01, 0], 0.096, 0.096, 0.014, '#d7ac72', 16);
            accent.box([0.147, 0.017, 0], [0.122, 0.012, 0.018], paper);
        } else {
            fixed.cylinder([x - 0.044, 1.013, -0.64], 0.239, 0.239, 0.014, '#343f44', 24);
            fixed.cylinder([x - 0.044, 1.025, -0.64], 0.095, 0.095, 0.011, '#ae796b', 16);
        }
    }
    fixed.box([-0.58, 0.914, -0.65], [0.37, 0.1, 0.57], iron);
    for (const x of [-0.65, -0.53]) {
        fixed.box([x, 0.973, -0.65], [0.02, 0.02, 0.31], '#b9ac93');
        fixed.box([x, 0.998, x + 0.02], [0.09, 0.032, 0.034], paper);
    }
    for (let i = 0; i < 3; i++) {
        const x = -1.55 + i * 0.38;
        fixed.box([x, 0.75, -1.417], [0.29, 0.42, 0.019], i === 1 ? '#deb987' : '#cab9a1', [
            0,
            0,
            i * 0.045,
        ]);
        fixed.box([x, 0.81, -1.401], [0.18, 0.062, 0.017], i === 1 ? '#9f6e59' : blue);
    }
    fixed.box([1.07, 0.32, -0.16], [0.55, 0.34, 0.48], timber);
    for (let i = 0; i < 5; i++)
        fixed.box(
            [1.07, 0.48, -0.29 + i * 0.069],
            [0.43, 0.4, 0.032],
            [paper, '#9e7269', '#738c81'][i % 3],
            [0.16, 0, 0.035 * i],
        );
    for (const z of [0.39, 0.48]) fixed.box([-0.25, 0.185, z], [3.58, 0.015, 0.026], paper);
    for (let i = 0; i < 7; i++)
        tuft(
            green,
            -1.77 + 0.4 * i,
            -1.81 - Math.sin(i) * 0.18,
            0.31 + (i % 3) * 0.12,
            '#7f9166',
            i,
        );
    for (let i = 0; i < 3; i++)
        green.oval(
            [-1.65 + 0.36 * i, 0.37 + 0.13 * (i % 2), -1.94],
            [0.43, 0.38, 0.33],
            i % 2 ? '#758a61' : '#8f9c69',
            [0, i, 0],
            true,
        );
    // A second section of painted asphalt marks the half-court entry.
    fixed.box([-0.25, 0.024, 1.04], [3.23, 0.048, 0.74], '#779495');
    let previous: [number, number, number] = [-1.04, 0.057, 0.71];
    for (let i = 1; i <= 12; i++) {
        const a = (i * Math.PI) / 12;
        const point: [number, number, number] = [
            -0.25 - 0.79 * Math.cos(a),
            0.057,
            0.71 + 0.56 * Math.sin(a),
        ];
        fixed.rod(previous, point, 0.019, 0.019, paper, 4);
        previous = point;
    }
    green.rod([-2.0, 0, -0.58], [-2.04, 0.96, -0.56], 0.092, 0.06, timber);
    for (let i = 0; i < 3; i++) {
        const x = -1.98 + 0.25 * Math.cos(i * 2.3),
            z = -0.59 + 0.29 * Math.sin(i * 2.3);
        green.rod([-2.04, 0.79, -0.56], [x, 1.27, z], 0.048, 0.03, timber);
        green.oval(
            [x, 1.29 + i * 0.07, z],
            [0.38, 0.32, 0.39],
            i % 2 ? '#95a776' : '#7e996d',
            [0, i, 0],
            true,
        );
    }
    obstacle(s, -1.25, -0.73, 0.5);
    obstacle(s, 0.09, -0.73, 0.5);
    obstacle(s, 1.17, -1.58, 0.23);
    s.motion = 'turntable';
}
