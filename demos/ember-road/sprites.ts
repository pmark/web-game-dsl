/** Pictures for what Ember Road adds to Tinderbox's room. */
import { extras as keep } from '../cinder-keep/sprites.js';
import type { Extras } from '../tinderbox/scene.js';
import { type Paint, paints } from '../tinderbox/sprites.js';
import { type TowerId, UPGRADES, kindOf, towerIds } from './game.js';

const INK = '#1d1522';

function round(
    g: CanvasRenderingContext2D,
    r: number,
    fill: string,
    x = 0,
    y = 0,
    line = 0,
) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    if (!line) return;
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
}

function shape(
    g: CanvasRenderingContext2D,
    fill: string,
    points: readonly (readonly [number, number])[],
    line = 0.09,
) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = line;
    g.strokeStyle = INK;
    g.stroke();
}

/** What stands on each tower's round stone top. */
const tops: Record<TowerId, Paint> = {
    archer(g) {
        // A drawn bow.
        g.beginPath();
        g.arc(-0.12, 0, 0.5, -1.25, 1.25);
        g.lineWidth = 0.14;
        g.strokeStyle = '#8a5a2c';
        g.stroke();
        g.beginPath();
        g.moveTo(0.04, -0.47);
        g.lineTo(-0.3, 0);
        g.lineTo(0.04, 0.47);
        g.lineWidth = 0.05;
        g.strokeStyle = '#fff6d8';
        g.stroke();
        shape(
            g,
            '#fff6d8',
            [
                [0.72, 0],
                [0.42, -0.17],
                [0.42, -0.05],
                [-0.3, -0.05],
                [-0.3, 0.05],
                [0.42, 0.05],
                [0.42, 0.17],
            ],
            0.05,
        );
    },
    oiler(g) {
        round(g, 0.52, '#2b1a45', 0, 0, 0.1);
        round(g, 0.34, '#130c1e');
        round(g, 0.13, '#8c68c4', -0.12, -0.12);
        round(g, 0.07, '#62beba', 0.12, 0.08);
    },
    torch(g) {
        round(g, 0.5, '#5b2a1a', 0, 0, 0.1);
        for (const [size, color] of [
            [1, '#f0531d'],
            [0.68, '#ff9d2e'],
            [0.36, '#ffe58a'],
        ] as const) {
            g.beginPath();
            g.moveTo(0, -0.72 * size);
            g.quadraticCurveTo(0.52 * size, 0, 0.3 * size, 0.28 * size);
            g.quadraticCurveTo(0, 0.52 * size, -0.3 * size, 0.28 * size);
            g.quadraticCurveTo(-0.52 * size, 0, 0, -0.72 * size);
            g.fillStyle = color;
            g.fill();
        }
    },
    frost(g) {
        shape(g, '#8fd8ff', [
            [0, -0.72],
            [0.4, -0.12],
            [0.24, 0.5],
            [-0.24, 0.5],
            [-0.4, -0.12],
        ]);
        shape(
            g,
            '#e8f9ff',
            [
                [0, -0.72],
                [0.1, -0.1],
                [0, 0.5],
                [-0.14, -0.1],
            ],
            0.03,
        );
    },
};

/** An upgraded tower has a gold rim, and a bright stud for each upgrade. */
const tower =
    (id: TowerId, level: number): Paint =>
    (g) => {
        round(g, 1, level ? '#ffc23d' : '#6f667c', 0, 0, 0.12);
        round(g, 0.76, '#b9b0c4', 0, 0, 0.08);
        tops[id](g);
        for (let stud = 0; stud < level; stud++) {
            const x = (stud - (level - 1) / 2) * 0.56;
            round(g, 0.24, '#fffbe6', x, 0.86 - x * x * 0.4, 0.1);
        }
    };

/** A shot that bursts is bigger and has a dark rim. */
const bursting =
    (glow: string, core: string): Paint =>
    (g) => {
        round(g, 1, glow, 0, 0, 0.16);
        round(g, 0.62, core);
    };
const cloud =
    (outer: string, inner: string): Paint =>
    (g) => {
        round(g, 1, outer);
        round(g, 0.62, inner);
    };
const glob: Paint = (g) => {
    round(g, 1, '#130c1e');
    round(g, 0.3, '#8c68c4', -0.25, -0.25);
};

const gate: Paint = (g) => {
    shape(
        g,
        '#7d7389',
        [
            [-1.15, 1],
            [-1.15, -0.55],
            [-0.7, -1.05],
            [0.7, -1.05],
            [1.15, -0.55],
            [1.15, 1],
        ],
        0.12,
    );
    shape(
        g,
        '#2a1a08',
        [
            [-0.62, 1],
            [-0.62, -0.3],
            [-0.3, -0.66],
            [0.3, -0.66],
            [0.62, -0.3],
            [0.62, 1],
        ],
        0.08,
    );
    round(g, 0.26, '#ffcf5c', 0, 0.2);
    round(g, 0.13, '#fffbe6', 0, 0.2);
};

export const extras: Extras = {
    puddles: ['bigoil', 'tar'],
    ground: {
        pad: keep.ground.pad,
        bigoil: paints.oil,
        tar(g) {
            paints.oil(g);
            // Thicker, so its rim shows.
            g.beginPath();
            g.arc(0, 0, 0.8, 0, Math.PI * 2);
            g.lineWidth = 0.09;
            g.strokeStyle = 'rgba(140, 104, 196, 0.6)';
            g.stroke();
        },
        embers(g) {
            round(g, 1, 'rgba(255, 110, 40, 0.3)');
            for (const [x, y, r] of [
                [-0.45, 0.1, 0.24],
                [0.35, 0.35, 0.2],
                [0.1, -0.4, 0.22],
                [0.55, -0.2, 0.15],
                [-0.1, 0.55, 0.15],
            ] as const) {
                round(g, r, '#e8541f', x, y);
                round(g, r * 0.5, '#ffe58a', x, y);
            }
        },
        flare: cloud('rgba(255, 120, 40, 0.5)', 'rgba(255, 206, 92, 0.6)'),
        chill: cloud('rgba(120, 210, 255, 0.4)', 'rgba(232, 249, 255, 0.5)'),
        crack: cloud('rgba(150, 190, 255, 0.5)', 'rgba(255, 255, 255, 0.6)'),
    },
    above: {
        gate,
        ...Object.fromEntries(
            towerIds.flatMap((id) =>
                Array.from({ length: UPGRADES + 1 }, (_, level) => [
                    kindOf(id, level),
                    tower(id, level),
                ]),
            ),
        ),
        king: keep.above.king,
        coal: keep.above.coal,
        glob,
        bigglob: glob,
        targlob: glob,
        dart: paints.bolt,
        firedart: paints.hotBolt,
        fireburst: bursting('#f0531d', '#ffe58a'),
        emberburst: bursting('#c23a14', '#ffd45e'),
        coldburst: bursting('#6cc4f2', '#eefaff'),
        crackburst: bursting('#5b8fe0', '#ffffff'),
        spark: (g) => {
            round(g, 1, 'rgba(255, 110, 40, 0.55)');
            round(g, 0.6, '#ffd45e');
        },
        shard: (g) => {
            round(g, 1, 'rgba(120, 210, 255, 0.5)');
            round(g, 0.6, '#eefaff');
        },
    },
};
