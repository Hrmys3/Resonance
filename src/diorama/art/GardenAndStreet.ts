import { bench, blossoms, obstacle, rng, tuft, type Studio, type Model } from './Model';

export function origin(s: Studio) {
    const { fixed, green, accent } = s;
    const random = rng(830);
    const x = -1.75,
        z = 0;
    const wood = '#795d45';
    fixed.rod([x, 0, z], [x - 0.17, 0.54, z + 0.03], 0.2, 0.145, wood);
    fixed.rod([x - 0.17, 0.54, z + 0.03], [x + 0.03, 1.13, z - 0.02], 0.15, 0.1, '#806449');
    fixed.rod([x - 0.08, 0.05, z + 0.03], [x - 0.22, 0.55, z + 0.08], 0.074, 0.062, '#977c56');
    for (let i = 0; i < 5; i++) {
        const a = i * 2.4;
        fixed.rod(
            [x + Math.cos(a) * 0.36, 0.008, z + Math.sin(a) * 0.31],
            [x - 0.04, 0.23, z],
            0.015,
            0.11,
            wood,
        );
    }
    // Each bough has its own fork, a ribbon of dense foliage and lighter outer shoots.
    const boughs = [
        [-0.69, 1.63, 0.11],
        [-0.39, 2.01, -0.16],
        [0.17, 2.2, -0.42],
        [0.65, 2.26, -0.12],
        [0.94, 1.85, 0.19],
        [0.31, 1.7, 0.41],
    ];
    const leaves = ['#647e63', '#889877', '#98a387', '#a79b71', '#789577', '#789b7d'];
    for (const [i, [dx, dy, dz]] of boughs.entries()) {
        const elbow: [number, number, number] = [x + dx * 0.49, dy - 0.35, z + dz * 0.62];
        fixed.rod([x - 0.05, 0.93 + (i % 3) * 0.12, z], elbow, 0.11, 0.061, wood);
        fixed.rod(elbow, [x + dx, dy, z + dz], 0.062, 0.027, '#886e51');
        fixed.oval(
            [x + dx, dy + 0.1, z + dz],
            [0.43, 0.23, 0.35],
            leaves[i],
            [dz, i * 0.63, dx * 0.22],
            true,
        );
        for (let j = 0; j < 5; j++) {
            const a = j * 2.38 + i * 0.7;
            const xx = x + dx + Math.cos(a) * 0.33,
                zz = z + dz + Math.sin(a) * 0.24;
            fixed.oval(
                [xx, dy + 0.12 + 0.12 * Math.sin(a), zz],
                [0.23, 0.105, 0.15],
                (i + j) % 3 === 0 ? '#9bb499' : leaves[(i + j) % leaves.length],
                [0.17, a, dx * 0.24],
            );
        }
    }
    obstacle(s, x, z, 0.38);
    for (let i = 0; i < 10; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const x = side * (1.35 + random() * 0.7);
        const z = -1.7 + random() * 2.8;
        const size = 0.18 + random() * 0.16;
        fixed.oval(
            [x, 0.07, z],
            [size * 1.3, size * 0.7, size],
            ['#b0a594', '#948d7a', '#d4c5a4'][i % 3],
            [0.1, random() * 3, -0.12],
        );
    }
    for (let i = 0; i < 3; i++) {
        fixed.oval(
            [1.43 - i * 0.035, 0.14 + i * 0.17, -1.11],
            [0.3 - i * 0.056, 0.15 - i * 0.021, 0.25 - i * 0.048],
            ['#918572', '#c2b49a', '#d9cdb5'][i],
            [0.1, i, 0],
        );
    }
    for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        const x = Math.cos(a) * (1.75 + (i % 3) * 0.18);
        const z = Math.sin(a) * (1.69 + (i % 2) * 0.24);
        blossoms(green, x, z, 0.37, 7, ['#f4da99', '#fcdfb7', '#c69269'], 458 + i);
        for (let j = 0; j < 4; j++)
            tuft(
                accent,
                x + (random() - 0.5) * 0.55,
                z + (random() - 0.5) * 0.55,
                0.18 + random() * 0.17,
                '#90a071',
                a + j,
            );
    }
    // The spring crosses the meadow on the opposite side of the spreading crown.
    fixed.oval([1.45, 0.02, 0.53], [0.71, 0.032, 0.49], '#a2aa87', [0, 0.45, 0], true);
    fixed.oval([1.43, 0.04, 0.5], [0.61, 0.02, 0.4], '#79a49a', [0, 0.45, 0], true);
    fixed.oval([1.51, 0.056, 0.43], [0.34, 0.008, 0.07], '#b8c9a9', [0, 0.25, 0]);
    for (let i = 0; i < 6; i++) {
        const a = i * 0.71;
        const x = 1.45 + Math.cos(a) * 0.65;
        const z = 0.52 + Math.sin(a) * 0.44;
        fixed.oval([x, 0.055, z], [0.13, 0.076, 0.105], i % 2 ? '#c3bd9d' : '#9b9a80', [0, a, 0]);
        tuft(green, x, z + 0.06, 0.2 + 0.06 * (i % 3), '#758f68', a);
    }
    for (let i = 0; i < 5; i++) {
        const x = -0.34 + Math.sin(i * 0.86) * 0.38;
        fixed.oval(
            [x, 0.027, 1.92 - i * 0.41],
            [0.21, 0.045, 0.14],
            i % 2 ? '#c7b99a' : '#b7ac90',
            [0, i * 0.61, 0],
        );
    }
    s.motion = 'grass';
}

function dome(m: Model, cx: number, cz: number, simplified: boolean) {
    const rings = [
        [2.26, 1.14],
        [2.37, 1.21],
        [2.45, 1.12],
        [2.73, 0.86],
        [2.94, 0.49],
        [3.01, 0.14],
    ];
    for (let i = 1; i < rings.length; i++) {
        const [y, r] = rings[i];
        const [oldY, oldR] = rings[i - 1];
        m.cylinder(
            [cx, (oldY + y) * 0.5, cz],
            r,
            oldR,
            y - oldY,
            ['#536c65', '#72887b', '#639188', '#82a69a', '#92b1a2'][i - 1],
            8,
        );
        if (!simplified && i >= 2) {
            for (let j = 0; j < 8; j++) {
                const a = (j * Math.PI) / 4;
                m.rod(
                    [cx + oldR * Math.sin(a), oldY, cz + oldR * Math.cos(a)],
                    [cx + r * Math.sin(a), y, cz + r * Math.cos(a)],
                    0.016,
                    0.014,
                    '#b4c5a8',
                    5,
                );
            }
        }
    }
    m.cylinder([cx, 3.13, cz], 0.04, 0.08, 0.24, '#9c7952', 8);
    m.oval([cx, 3.29, cz], [0.09, 0.16, 0.09], '#d3ae69');
}

export function classical(s: Studio) {
    const { fixed, outline, green, accent } = s;
    const cx = 0.1,
        cz = -1.66;
    for (const m of [fixed, outline]) {
        m.cylinder([cx, 0.12, cz], 1.3, 1.37, 0.24, '#c4b796', 8);
        m.cylinder([cx, 0.27, cz], 1.21, 1.29, 0.13, '#e2d3ad', 8);
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            const x = cx + Math.cos(a) * 0.94,
                z = cz + Math.sin(a) * 0.94;
            m.cylinder([x, 1.3, z], 0.08, 0.107, 1.78, '#f0ddb6', 10);
            if (m === fixed) {
                m.cylinder([x, 0.43, z], 0.135, 0.16, 0.21, '#d0b991', 8);
                m.cylinder([x, 2.12, z], 0.16, 0.117, 0.15, '#f4e4c3', 8);
            }
        }
        m.cylinder([cx, 2.22, cz], 1.14, 1.09, 0.17, '#ddceb1', 8);
        dome(m, cx, cz, m === outline);
    }
    obstacle(s, cx, cz, 1.12);
    for (const side of [-1, 1]) {
        const x = side * 1.99;
        for (let j = 0; j < 4; j++) {
            const z = -1.27 + j * 0.69;
            fixed.cylinder([x, 0.14, z], 0.19, 0.14, 0.28, '#d2ba90', 9);
            fixed.oval(
                [x, 0.55, z],
                [0.27, 0.48, 0.27],
                j % 2 ? '#768757' : '#627955',
                [0, j, 0],
                true,
            );
        }
        fixed.box([x * 0.77, 0.075, 1.55], [1.13, 0.15, 0.66], '#ccba93');
        green.box([x * 0.77, 0.16, 1.55], [1.01, 0.16, 0.56], '#7b925d');
        blossoms(green, x * 0.77, 1.55, 0.46, 16, ['#f2c7ac', '#e8a49b', '#f4e6c3'], side + 130);
    }
    bench(fixed, -1.46, -0.43, 0.65, '#b08a59', '#798271');
    const x = 1.24,
        z = 0.08;
    fixed.cylinder([x, 0.13, z], 0.38, 0.43, 0.23, '#b3ab90');
    fixed.cylinder([x, 0.34, z], 0.13, 0.2, 0.35, '#c8bb9b');
    fixed.cylinder([x, 0.55, z], 0.44, 0.16, 0.18, '#dcd1ae', 16);
    fixed.cylinder([x, 0.65, z], 0.38, 0.39, 0.015, '#78a5a0', 16);
    accent.oval([0, 0.2, 0], [0.038, 0.2, 0.038], '#bcddcc', [0, 0, 0], true);
    for (let i = 0; i < 5; i++) {
        const a = i * 1.257;
        accent.rod(
            [0, 0.27, 0],
            [Math.cos(a) * 0.13, 0.11, Math.sin(a) * 0.13],
            0.012,
            0.019,
            '#b2d5c7',
            5,
        );
    }
    s.pivot = [x, 0.65, z];
    s.motion = 'fountain';
}

function windows(m: Model, x: number, y: number, z: number, w: number, h: number, glow: boolean) {
    m.box([x, y, z], [w + 0.08, h + 0.08, 0.07], '#4b4e4c');
    m.box([x, y, z + 0.05], [w, h, 0.045], glow ? '#e9b977' : '#839e9c');
    m.box([x, y, z + 0.08], [0.03, h, 0.035], '#59615b');
    m.box([x, y + h * 0.08, z + 0.08], [w, 0.034, 0.035], '#62665d');
    m.box([x, y - h * 0.5 - 0.025, z + 0.02], [w + 0.17, 0.06, 0.16], '#cfb598');
}

export function bebop(s: Studio) {
    const { fixed, outline, green, accent } = s;
    for (const m of [fixed, outline]) {
        m.box([-0.43, 1.35, -1.66], [2.56, 2.7, 1.47], '#9b6958');
        m.box([-0.43, 2.74, -1.66], [2.7, 0.16, 1.58], '#d0af8c');
        m.box([1.4, 0.99, -1.53], [1.12, 1.98, 1.17], '#8a7965');
        m.box([1.4, 2.02, -1.53], [1.22, 0.11, 1.27], '#ad9880');
        m.box([-1.45, 1.8, -0.84], [0.3, 1.77, 0.24], '#456e6d');
    }
    obstacle(s, -0.45, -1.65, 1.25);
    obstacle(s, 1.41, -1.54, 0.65);
    for (let j = 0; j < 3; j++)
        windows(fixed, -1.18 + j * 0.76, 2.0, -0.917, 0.42, 0.67, j % 2 === 0);
    for (let j = 0; j < 2; j++) windows(fixed, 1.15 + j * 0.49, 1.43, -0.925, 0.29, 0.46, false);
    for (let j = 0; j < 9; j++)
        fixed.box([-1.62 + j * 0.3, 2.62, -0.9], [0.13, 0.075, 0.11], '#d6b999');
    fixed.box([-0.39, 0.77, -0.875], [1.85, 1.47, 0.13], '#38494c');
    windows(fixed, -0.77, 0.71, -0.76, 0.72, 0.89, true);
    fixed.box([0.17, 0.61, -0.74], [0.52, 1.09, 0.12], '#715244');
    fixed.box([0.17, 0.8, -0.66], [0.36, 0.49, 0.04], '#c6a077');
    fixed.box([0.36, 0.56, -0.635], [0.035, 0.15, 0.025], '#ecc688');
    fixed.box([-0.42, 1.38, -0.58], [2.28, 0.14, 0.77], '#46706b', [0.1, 0, 0]);
    fixed.box([-0.42, 1.28, -0.205], [2.32, 0.14, 0.075], '#d5b482');
    for (let j = 0; j < 10; j++)
        fixed.oval([-1.42 + j * 0.225, 1.28, -0.157], [0.036, 0.04, 0.028], '#ffe7b4');
    for (let j = 0; j < 4; j++)
        fixed.box([-1.45, 1.26 + j * 0.32, -0.698], [0.15, 0.062, 0.045], '#f6c77e');
    fixed.box([0, 0.042, -0.18], [4.25, 0.084, 1.0], '#bab3a1');
    for (let j = 0; j < 7; j++)
        fixed.box([-1.95 + j * 0.66, 0.086, -0.14], [0.016, 0.009, 0.88], '#968d7d');
    for (const x of [-1.91, 1.96]) {
        fixed.cylinder([x, 0.92, 0.34], 0.031, 0.055, 1.84, '#4b5752', 8);
        fixed.cylinder([x, 1.83, 0.34], 0.14, 0.072, 0.09, '#424e4a', 6);
        accent.oval([x, 1.99, 0.34], [0.115, 0.16, 0.115], '#ffe5af', [0, 0, 0], true);
        fixed.cylinder([x, 2.15, 0.34], 0.036, 0.14, 0.09, '#47574e', 6);
    }
    fixed.box([1.48, 0.36, -0.38], [0.53, 0.7, 0.34], '#47645c');
    fixed.box([1.48, 0.57, -0.195], [0.43, 0.09, 0.025], '#babc9d');
    green.oval([-2.2, 0.38, -0.84], [0.4, 0.44, 0.43], '#7d8e68', [0, 0.8, 0], true);
    for (const x of [-1.82, 1.65]) {
        fixed.cylinder([x, 0.22, 1.31], 0.26, 0.18, 0.44, '#967252', 8);
        green.oval([x, 0.65, 1.31], [0.35, 0.36, 0.34], '#839468', [0, x, 0], true);
    }
    // Bay returns and roof hardware make the club legible when approached from the side.
    for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
            const y = 0.75 + row * 0.78,
                z = -1.27 - col * 0.52;
            fixed.box([1.983, y, z], [0.05, 0.43, 0.31], '#765f51');
            fixed.box([2.013, y, z], [0.024, 0.35, 0.245], row % 2 ? '#79918a' : '#ca9e70');
            fixed.box([2.037, y - 0.22, z], [0.085, 0.045, 0.39], '#bca185');
        }
    }
    fixed.box([-1.29, 2.95, -1.95], [0.27, 0.35, 0.29], '#aa8068');
    fixed.box([-1.29, 3.15, -1.95], [0.32, 0.075, 0.35], '#c4aa8b');
    fixed.rod([-1.71, 2.61, -1.03], [-1.71, 0.17, -1.03], 0.031, 0.031, '#71867b', 8);
    bench(fixed, 1.72, 0.68, 0.72, '#a6815d', '#667267');
    for (let i = 0; i < 12; i++) {
        const x = -2.24 + (i % 6) * 0.79 + (i > 5 ? 0.11 : 0);
        fixed.box(
            [x, 0.018, 1.97 + Math.floor(i / 6) * 0.17],
            [0.58, 0.025, 0.115],
            i % 3 ? '#b69b7f' : '#a58d75',
        );
    }
    s.motion = 'lamp';
}
