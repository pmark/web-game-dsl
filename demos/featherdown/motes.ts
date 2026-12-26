/** Bits of light in the air. They drift on the same forces as the exhaust, and swirl around the moonlets and vents. */
import type { Forces } from '../../src/gamespec/sparks.js';
import type { Point } from '../../src/gamespec/spec.js';
import { WELL } from './game.js';
import { HEIGHT, type Site, WIDTH, groundAt } from './land.js';

const SWIRL = 0.9;

export function createMotes(site: Site, count = 80) {
    const settle = () => {
        const x = Math.random() * WIDTH;
        return {
            x,
            y: Math.random() * (groundAt(site.ground, x) - 1),
            vx: (Math.random() - 0.5) * 0.6,
            vy: (Math.random() - 0.5) * 0.4,
        };
    };
    const motes = Array.from({ length: count }, settle);
    const isLost = ({ x, y }: Point) =>
        x < -1 ||
        x > WIDTH + 1 ||
        y < -1 ||
        y > Math.min(HEIGHT, groundAt(site.ground, x)) ||
        site.moonlets.some(
            (well) => (well.x - x) ** 2 + (well.y - y) ** 2 < WELL.body ** 2,
        );
    return {
        move(seconds: number, forces: Forces) {
            const time = Math.min(seconds, 0.05);
            const slow = 1 - 0.5 * time;
            const push = { x: 0, y: 0 };
            for (const mote of motes) {
                push.x = 0;
                push.y = 0;
                forces.add?.(mote.x, mote.y, push);
                const fall = (forces.gravity?.y ?? 0) * 0.015;
                mote.vx =
                    (mote.vx + (push.x - push.y * SWIRL) * time * 0.5) * slow;
                mote.vy =
                    (mote.vy + (push.y + push.x * SWIRL + fall) * time * 0.5) *
                    slow;
                mote.x += mote.vx * time;
                mote.y += mote.vy * time;
                if (isLost(mote)) Object.assign(mote, settle());
            }
        },
        draw(
            g: CanvasRenderingContext2D,
            color: string,
            from: Point,
            scale: number,
        ) {
            const wide = Math.max(1, Math.round(0.09 * scale));
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.globalAlpha = 0.45;
            g.fillStyle = color;
            for (const { x, y } of motes)
                g.fillRect(
                    Math.round(from.x + x * scale - wide / 2),
                    Math.round(from.y + y * scale - wide / 2),
                    wide,
                    wide,
                );
            g.globalAlpha = 1;
        },
    };
}
