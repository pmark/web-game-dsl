/** Paints each kind once, so a frame only copies finished pictures. */
import type { Kind } from './game.js';

type Paint = (g: CanvasRenderingContext2D) => void;

/**
 * Room around each picture, in units of the entity's radius. Kept tight,
 * because empty pixels cost as much to copy as painted ones.
 */
const REACH: Partial<Record<Kind, number>> = {
    tap: 1.75,
    pan: 1.7,
    duck: 1.35,
    duckling: 1.35,
    stray: 1.35,
    clog: 1.3,
    cup: 1.3,
};
const DEFAULT_REACH = 1.22;

const INK = '#22333b';

function disc(
    g: CanvasRenderingContext2D,
    radius: number,
    fill: string,
    x = 0,
    y = 0,
) {
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
}

function outline(g: CanvasRenderingContext2D, width = 0.1, color = INK) {
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
}

function line(
    g: CanvasRenderingContext2D,
    points: readonly (readonly [number, number])[],
    width: number,
    color: string,
) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    outline(g, width, color);
}

function eyes(g: CanvasRenderingContext2D, y: number, apart: number, size = 1) {
    for (const side of [-1, 1]) {
        disc(g, 0.2 * size, '#fff', side * apart, y);
        disc(g, 0.11 * size, INK, side * apart, y + 0.03);
    }
}

/** A wobbly blob: `bumps` lobes, each `depth` deep. */
function blob(
    g: CanvasRenderingContext2D,
    bumps: number,
    depth: number,
    fill: string,
) {
    g.beginPath();
    for (let i = 0; i <= 72; i++) {
        const angle = (i / 72) * Math.PI * 2;
        const r = 1 - depth + depth * Math.cos(angle * bumps);
        g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
}

const sponge: Paint = (g) => {
    g.beginPath();
    g.roundRect(-0.98, -0.8, 1.96, 1.6, 0.32);
    g.fillStyle = '#ffd23f';
    g.fill();
    outline(g);
    g.beginPath();
    g.roundRect(-0.93, 0.32, 1.86, 0.43, [0, 0, 0.26, 0.26]);
    g.fillStyle = '#2f9e62';
    g.fill();
    for (const [x, y, r] of [
        [-0.7, -0.5, 0.1],
        [0.68, -0.52, 0.13],
        [0.74, 0.1, 0.08],
        [-0.72, 0.05, 0.12],
        [0.02, -0.6, 0.07],
    ])
        disc(g, r, '#e0a91b', x, y);
    eyes(g, -0.17, 0.3, 1.15);
    g.beginPath();
    g.arc(0, 0.02, 0.17, 0.15 * Math.PI, 0.85 * Math.PI);
    outline(g, 0.08);
};

const duck: Paint = (g) => {
    g.beginPath();
    g.ellipse(-0.1, 0.25, 1.05, 0.7, 0, 0, Math.PI * 2);
    g.fillStyle = '#ffdf33';
    g.fill();
    outline(g);
    disc(g, 0.52, '#ffdf33', 0.42, -0.5);
    outline(g);
    g.beginPath();
    g.ellipse(1.0, -0.42, 0.28, 0.15, 0, 0, Math.PI * 2);
    g.fillStyle = '#ff7a1a';
    g.fill();
    outline(g, 0.07);
    disc(g, 0.1, INK, 0.55, -0.62);
    g.beginPath();
    g.ellipse(-0.3, 0.2, 0.42, 0.26, 0.2, 0, Math.PI);
    outline(g, 0.08, '#c99a00');
};

const paints: Record<Kind, Paint> = {
    sponge,
    bubble(g) {
        disc(g, 1, 'rgba(180, 235, 255, 0.55)');
        outline(g, 0.16, '#ffffff');
        disc(g, 0.24, '#ffffff', -0.35, -0.35);
    },
    grease(g) {
        blob(g, 7, 0.08, '#8a5a24');
        outline(g, 0.1, '#4d2f10');
        disc(g, 0.18, '#c08a45', -0.45, -0.5);
        eyes(g, -0.08, 0.3);
        line(
            g,
            [
                [-0.5, -0.42],
                [-0.16, -0.28],
            ],
            0.1,
            '#4d2f10',
        );
        line(
            g,
            [
                [0.5, -0.42],
                [0.16, -0.28],
            ],
            0.1,
            '#4d2f10',
        );
        g.beginPath();
        g.arc(0, 0.58, 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
        outline(g, 0.1, '#4d2f10');
    },
    droplet(g) {
        blob(g, 5, 0.06, '#f29b38');
        outline(g, 0.14, '#7a4310');
        eyes(g, -0.05, 0.34, 1.5);
        disc(g, 0.13, '#7a4310', 0, 0.45);
    },
    sparkle(g) {
        g.beginPath();
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const r = i % 2 ? 0.38 : 1.15;
            g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        }
        g.closePath();
        g.fillStyle = '#ffffff';
        g.fill();
        outline(g, 0.14, '#3aa6d0');
    },
    tap(g) {
        g.beginPath();
        g.roundRect(-0.38, -1.7, 0.76, 1.9, 0.2);
        g.fillStyle = '#e4ebee';
        g.fill();
        outline(g);
        line(
            g,
            [
                [-0.95, -0.95],
                [0.95, -0.95],
            ],
            0.34,
            INK,
        );
        line(
            g,
            [
                [-0.95, -0.95],
                [0.95, -0.95],
            ],
            0.18,
            '#e4483d',
        );
        g.beginPath();
        g.ellipse(0, 0.2, 0.5, 0.26, 0, 0, Math.PI * 2);
        g.fillStyle = '#5b3a17';
        g.fill();
        outline(g);
    },
    pan(g) {
        g.save();
        g.rotate(-0.5);
        g.beginPath();
        g.roundRect(0.8, -0.16, 0.85, 0.32, 0.14);
        g.fillStyle = '#8c3b2e';
        g.fill();
        outline(g, 0.07);
        g.restore();
        disc(g, 1, '#3a4750');
        outline(g, 0.08, '#1b252b');
        disc(g, 0.78, '#54646e');
        g.save();
        g.scale(0.55, 0.55);
        blob(g, 5, 0.12, '#a26a2b');
        g.restore();
        disc(g, 0.12, '#d49c56', -0.18, -0.16);
    },
    cup(g) {
        g.beginPath();
        g.arc(0.82, 0, 0.36, 0, Math.PI * 2);
        outline(g, 0.24);
        outline(g, 0.12, '#5b8def');
        disc(g, 1, '#5b8def');
        outline(g, 0.09);
        disc(g, 0.72, '#ffffff');
        disc(g, 0.56, '#7a4a2b');
    },
    marble(g) {
        disc(g, 1, '#c03fb5');
        outline(g, 0.14, '#5f145a');
        g.beginPath();
        g.ellipse(0.05, 0.05, 0.28, 0.8, 0.7, 0, Math.PI * 2);
        g.fillStyle = '#ffd6fb';
        g.fill();
        disc(g, 0.2, '#ffffff', -0.42, -0.42);
    },
    cork(g) {
        disc(g, 1, '#d9a866');
        outline(g, 0.14, '#7a4f1e');
        disc(g, 0.68, '#e8bf85');
        for (const [x, y] of [
            [-0.3, -0.2],
            [0.28, -0.32],
            [0.05, 0.3],
        ])
            disc(g, 0.11, '#a87437', x, y);
    },
    soda(g) {
        disc(g, 1, '#c9d2d6');
        outline(g, 0.12);
        disc(g, 0.8, '#e4483d');
        g.beginPath();
        g.moveTo(0.18, -0.6);
        g.lineTo(-0.34, 0.1);
        g.lineTo(0, 0.1);
        g.lineTo(-0.18, 0.62);
        g.lineTo(0.36, -0.12);
        g.lineTo(0.02, -0.12);
        g.closePath();
        g.fillStyle = '#ffffff';
        g.fill();
    },
    splash(g) {
        blob(g, 11, 0.12, 'rgba(255, 255, 255, 0.85)');
        outline(g, 0.05, '#e4483d');
        g.save();
        g.scale(0.62, 0.62);
        blob(g, 9, 0.14, '#ff8d80');
        g.restore();
    },
    soap(g) {
        g.beginPath();
        g.roundRect(-1.1, -0.72, 2.2, 1.44, 0.45);
        g.fillStyle = '#ff9ec4';
        g.fill();
        outline(g, 0.1, '#a33d6b');
        g.beginPath();
        g.roundRect(-0.22, -0.46, 0.44, 0.92, 0.08);
        g.roundRect(-0.46, -0.22, 0.92, 0.44, 0.08);
        g.fillStyle = '#ffffff';
        g.fill();
    },
    duck,
    duckling: duck,
    stray: duck,
    wake(g) {
        disc(g, 0.5, 'rgba(255, 255, 255, 0.8)', -0.4, -0.2);
        disc(g, 0.4, 'rgba(255, 255, 255, 0.65)', 0.45, 0.1);
        disc(g, 0.3, 'rgba(255, 255, 255, 0.5)', -0.1, 0.6);
    },
    suds(g) {
        disc(g, 1, 'rgba(255, 255, 255, 0.75)');
        outline(g, 0.12, '#5fb4d8');
        disc(g, 0.25, '#ffffff', -0.35, -0.35);
    },
    gunk(g) {
        blob(g, 6, 0.1, '#5f7a35');
        outline(g, 0.14, '#2f3d18');
        disc(g, 0.2, '#9db56a', -0.3, -0.35);
    },
    tablet(g) {
        disc(g, 1, '#ffffff');
        outline(g, 0.14, '#1583b8');
        for (const [x, y] of [
            [-0.4, -0.3],
            [0.35, -0.42],
            [0.1, 0.15],
            [-0.35, 0.42],
            [0.52, 0.32],
        ])
            disc(g, 0.15, '#39b6ea', x, y);
    },
    fizz(g) {
        disc(g, 1, '#39b6ea');
        outline(g, 0.2, '#ffffff');
        disc(g, 0.4, '#ffffff');
    },
    plug(g) {
        disc(g, 1, '#2c363c');
        outline(g, 0.1, '#0f1518');
        disc(g, 0.72, '#47555d');
        g.beginPath();
        g.arc(0, 0, 0.32, 0, Math.PI * 2);
        outline(g, 0.14, '#dfe7ea');
    },
    gurgle(g) {
        disc(g, 1, '#1d2a30');
        for (const [x, y, r] of [
            [-0.4, -0.2, 0.26],
            [0.35, -0.35, 0.2],
            [0.1, 0.35, 0.32],
        ]) {
            disc(g, r, '#7f9a4c', x, y);
            outline(g, 0.05, '#c5dd8b');
        }
    },
    clog(g) {
        for (let i = 0; i < 26; i++) {
            const angle = (i / 26) * Math.PI * 2;
            const bend = angle + (i % 2 ? 0.28 : -0.22);
            line(
                g,
                [
                    [Math.cos(angle) * 0.7, Math.sin(angle) * 0.7],
                    [Math.cos(angle) * 1, Math.sin(angle) * 1],
                    [Math.cos(bend) * 1.22, Math.sin(bend) * 1.22],
                ],
                0.09,
                '#33240f',
            );
        }
        blob(g, 9, 0.05, '#5c6b2f');
        outline(g, 0.07, '#33240f');
        disc(g, 0.2, '#7f9a4c', -0.5, 0.4);
        disc(g, 0.13, '#7f9a4c', 0.55, 0.3);
        eyes(g, -0.2, 0.34, 1.4);
        line(
            g,
            [
                [-0.68, -0.62],
                [-0.14, -0.42],
            ],
            0.12,
            '#33240f',
        );
        line(
            g,
            [
                [0.68, -0.62],
                [0.14, -0.42],
            ],
            0.12,
            '#33240f',
        );
        g.beginPath();
        g.ellipse(0, 0.42, 0.36, 0.2, 0, 0, Math.PI * 2);
        g.fillStyle = '#22180a';
        g.fill();
    },
    spit(g) {
        blob(g, 5, 0.12, '#a9d13d');
        outline(g, 0.16, '#4c6410');
    },
    swirl(g) {
        disc(g, 1, '#0f5f86');
        for (const turn of [0, Math.PI]) {
            g.beginPath();
            for (let i = 0; i <= 50; i++) {
                const r = (i / 50) * 0.95;
                const angle = turn + r * 5.5;
                g.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
            }
            g.lineCap = 'round';
            outline(g, 0.13, '#a6e6ff');
        }
        disc(g, 0.17, '#08222f');
    },
    rag(g) {
        g.globalAlpha = 0.75;
        g.scale(1.1, 0.55);
        sponge(g);
    },
};

/** Paints every kind for one arena scale, in device pixels per unit. */
export function paintSprites(radii: ReadonlyMap<string, number>, unit: number) {
    const sprites = new Map<string, HTMLCanvasElement>();
    for (const [kind, paint] of Object.entries(paints)) {
        const radius = (radii.get(kind) ?? 1) * unit;
        const sprite = document.createElement('canvas');
        sprite.width = Math.ceil(
            radius * 2 * (REACH[kind as Kind] ?? DEFAULT_REACH),
        );
        sprite.height = sprite.width;
        const g = sprite.getContext('2d');
        if (!g) continue;
        g.translate(sprite.width / 2, sprite.height / 2);
        g.scale(radius, radius);
        paint(g);
        sprites.set(kind, sprite);
    }
    return sprites;
}

/** The sink itself, which never moves. */
export function paintSink(
    sink: HTMLCanvasElement,
    width: number,
    height: number,
    unit: number,
) {
    sink.width = width;
    sink.height = height;
    const g = sink.getContext('2d');
    if (!g) return;
    const steel = g.createLinearGradient(0, 0, width, height);
    steel.addColorStop(0, '#a9c3cc');
    steel.addColorStop(0.5, '#c3d8de');
    steel.addColorStop(1, '#9cb8c2');
    g.fillStyle = steel;
    g.fillRect(0, 0, width, height);
    g.lineCap = 'round';
    // Drainage grooves, then the two lanes the marbles roll along.
    for (let x = 1.5; x < width / unit; x += 1.5) {
        g.beginPath();
        g.moveTo(x * unit, 1.2 * unit);
        g.lineTo(x * unit, height - 1.2 * unit);
        g.lineWidth = 0.12 * unit;
        g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        g.stroke();
    }
    g.lineWidth = 1.1 * unit;
    g.strokeStyle = 'rgba(60, 90, 102, 0.16)';
    for (const [x1, y1, x2, y2] of [
        [1.2, 11, 16.8, 11],
        [15.4, 14, 15.4, 22],
    ]) {
        g.beginPath();
        g.moveTo(x1 * unit, y1 * unit);
        g.lineTo(x2 * unit, y2 * unit);
        g.stroke();
    }
}
