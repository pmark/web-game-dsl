/** Pictures for what Cinder Keep adds to Tinderbox's room. */
import type { Extras } from '../tinderbox/scene.js';
import type { Paint } from '../tinderbox/sprites.js';

const INK = '#1d1522';

function shape(
    g: CanvasRenderingContext2D,
    fill: string,
    points: readonly (readonly [number, number])[],
    width = 0.12,
) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineJoin = 'round';
    g.lineWidth = width;
    g.strokeStyle = INK;
    g.stroke();
}

function round(
    g: CanvasRenderingContext2D,
    r: number,
    fill: string,
    x = 0,
    y = 0,
) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
}

/** A carved stone head. The tower is the same one with a gold crown. */
const head =
    (crowned: boolean): Paint =>
    (g) => {
        shape(g, '#9c93a8', [
            [-0.62, -0.75],
            [0.62, -0.75],
            [0.8, 0.85],
            [-0.8, 0.85],
        ]);
        shape(
            g,
            '#7d7389',
            [
                [-0.72, -0.28],
                [0.72, -0.28],
                [0.66, -0.06],
                [-0.66, -0.06],
            ],
            0.08,
        );
        for (const side of [-1, 1])
            round(g, 0.17, '#ffd45e', side * 0.32, 0.14);
        shape(
            g,
            INK,
            [
                [-0.32, 0.48],
                [0.32, 0.48],
                [0.24, 0.66],
                [-0.24, 0.66],
            ],
            0.05,
        );
        if (crowned)
            shape(
                g,
                '#ffc23d',
                [
                    [-0.68, -0.6],
                    [-0.78, -1.1],
                    [-0.32, -0.82],
                    [0, -1.18],
                    [0.32, -0.82],
                    [0.78, -1.1],
                    [0.68, -0.6],
                ],
                0.1,
            );
    };

const pad: Paint = (g) => {
    round(g, 1, 'rgba(255, 214, 94, 0.14)');
    g.setLineDash([0.42, 0.27]);
    g.lineWidth = 0.13;
    g.strokeStyle = '#ffd45e';
    g.beginPath();
    g.arc(0, 0, 0.9, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffd45e';
    g.fillRect(-0.4, -0.08, 0.8, 0.16);
    g.fillRect(-0.08, -0.4, 0.16, 0.8);
};

const king: Paint = (g) => {
    round(g, 1, INK);
    round(g, 0.93, '#6b3440');
    round(g, 0.72, '#84414a');
    // Cracks with the forge showing through.
    g.strokeStyle = '#ff9d2e';
    g.lineWidth = 0.05;
    for (const turn of [0.3, 1.2, 2.2, 3.4, 4.4, 5.6]) {
        g.beginPath();
        g.moveTo(Math.cos(turn) * 0.9, Math.sin(turn) * 0.9);
        g.lineTo(Math.cos(turn + 0.14) * 0.72, Math.sin(turn + 0.14) * 0.72);
        g.lineTo(Math.cos(turn - 0.05) * 0.58, Math.sin(turn - 0.05) * 0.58);
        g.stroke();
    }
    for (const side of [-1, 1]) {
        round(g, 0.15, '#ffe58a', side * 0.3, -0.02);
        round(g, 0.07, INK, side * 0.3, 0.02);
        g.beginPath();
        g.moveTo(side * 0.5, -0.3);
        g.lineTo(side * 0.14, -0.14);
        g.lineWidth = 0.09;
        g.strokeStyle = INK;
        g.stroke();
    }
    shape(
        g,
        '#ff9d2e',
        [
            [-0.36, 0.32],
            [0.36, 0.32],
            [0.2, 0.54],
            [-0.2, 0.54],
        ],
        0.06,
    );
    shape(
        g,
        '#ffc23d',
        [
            [-0.48, -0.5],
            [-0.6, -1],
            [-0.24, -0.76],
            [0, -1.12],
            [0.24, -0.76],
            [0.6, -1],
            [0.48, -0.5],
        ],
        0.06,
    );
};

const coal: Paint = (g) => {
    shape(g, '#3a2228', [
        [-0.8, -0.4],
        [-0.1, -0.95],
        [0.75, -0.55],
        [0.95, 0.3],
        [0.25, 0.95],
        [-0.75, 0.6],
    ]);
    round(g, 0.55, '#f0531d');
    round(g, 0.3, '#ffd45e');
};

export const extras: Extras = {
    ground: { pad, totem: head(false), tower: head(true) },
    above: { king, coal },
};
