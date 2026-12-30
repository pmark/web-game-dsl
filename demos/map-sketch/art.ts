/** Draws Map Sketch. The ground never moves, so it is painted once per map. */
import type { Frame } from '../../src/gamespec/play.js';
import type { Point } from '../../src/gamespec/spec.js';

function disc(
    on: CanvasRenderingContext2D,
    unit: number,
    at: Point,
    r: number,
    fill: string,
) {
    on.fillStyle = fill;
    on.beginPath();
    on.arc(at.x * unit, at.y * unit, r * unit, 0, Math.PI * 2);
    on.fill();
}

/** Paints the floor, the walls and the bogs of a drawing. */
export function paintGround(
    u: CanvasRenderingContext2D,
    drawn: readonly string[],
    unit: number,
) {
    u.fillStyle = '#e9dcbc';
    u.fillRect(0, 0, u.canvas.width, u.canvas.height);
    drawn.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            const at = { x: x + 0.5, y: y + 0.5 };
            if (letter === '~') disc(u, unit, at, 0.62, '#7f9a5b');
            if (letter !== '#') return;
            u.fillStyle = '#2f5d50';
            u.fillRect(x * unit, y * unit, unit + 1, unit + 1);
            if (drawn[y + 1]?.[x] !== '#') {
                u.fillStyle = '#1f4239';
                u.fillRect(x * unit, (y + 0.7) * unit, unit + 1, unit * 0.3);
            }
        }),
    );
}

/** Draws what moves or can go away. */
export function drawThings(
    g: CanvasRenderingContext2D,
    { entities, tick, unit }: Frame,
) {
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    for (const { kind, at, id, statuses } of entities) {
        if (kind === 'gem') {
            const r = 0.36 * unit;
            const x = at.x * unit;
            const y = (at.y + Math.sin(tick / 4 + id) * 0.06) * unit;
            g.fillStyle = '#2a7fd4';
            g.beginPath();
            g.moveTo(x, y - r);
            g.lineTo(x + r * 0.8, y);
            g.lineTo(x, y + r);
            g.lineTo(x - r * 0.8, y);
            g.fill();
        }
        if (kind === 'fire') {
            const flicker = Math.sin(tick + id) * 0.04;
            disc(g, unit, at, 0.46, '#5a3a35');
            disc(g, unit, at, 0.32 + flicker, '#f0732f');
            disc(g, unit, at, 0.17 - flicker, '#ffd166');
        }
        if (kind === 'beetle') {
            const color = statuses?.includes('burning') ? '#f0732f' : '#5b2a55';
            disc(g, unit, at, 0.4, color);
            disc(g, unit, { x: at.x - 0.14, y: at.y - 0.1 }, 0.08, '#fff');
            disc(g, unit, { x: at.x + 0.14, y: at.y - 0.1 }, 0.08, '#fff');
        }
        if (kind === 'hero') {
            disc(g, unit, at, 0.42, '#fff');
            disc(g, unit, at, 0.34, '#d8344a');
        }
    }
}
