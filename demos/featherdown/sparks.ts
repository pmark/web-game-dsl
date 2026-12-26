/**
 * Exhaust, dust and drifting motes. They are drawn by the page and change
 * nothing in the rules, but they feel the same gravity, wells and vents as the
 * lander, so they show where the forces are.
 */
import type { Point } from '../../src/gamespec/spec.js';
import { TICKS_PER_SECOND, VENT, WELL } from './game.js';
import { HEIGHT, type Site, WIDTH, groundAt } from './land.js';
import type { Look } from './looks.js';

const MOST = 1100;
const MOTES = 80;
const FIRE_STEPS = 6;
/** Speed per tick, each tick, as speed per second, each second. */
const PER_SECOND = TICKS_PER_SECOND * TICKS_PER_SECOND;

export type Spray = Readonly<{
    at: Point;
    /** Which way, in radians, and how far to either side. */
    way: number;
    spread: number;
    speed: number;
    count: number;
    /** Seconds. */
    life: number;
    /** 0 is exhaust, 1 is dust. */
    sort?: 0 | 1;
    /** How much of the lander's gravity it feels. */
    weight?: number;
    size?: number;
}>;

export function createSparks() {
    const x = new Float32Array(MOST);
    const y = new Float32Array(MOST);
    const vx = new Float32Array(MOST);
    const vy = new Float32Array(MOST);
    const age = new Float32Array(MOST).fill(1);
    const life = new Float32Array(MOST).fill(1);
    const weight = new Float32Array(MOST);
    const size = new Float32Array(MOST);
    const sort = new Uint8Array(MOST);
    let next = 0;
    let site: Site;
    let blowing: readonly Point[] = [];
    const motes = Array.from({ length: MOTES }, () => ({
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
    }));
    /** The pull at the point asked for last. */
    const pull = { x: 0, y: 0 };

    /** Adds up what the rules would do to a lander here, and lets things circle a well. */
    function feel(px: number, py: number, down: number, swirl: number) {
        pull.x = 0;
        pull.y = site.gravity * PER_SECOND * down;
        for (const well of site.moonlets) {
            const dx = well.x - px;
            const dy = well.y - py;
            const gap = Math.sqrt(dx * dx + dy * dy) + 0.01;
            if (gap > WELL.radius) continue;
            const by = (WELL.pull * PER_SECOND * 2.5) / gap;
            pull.x += (dx - dy * swirl) * by;
            pull.y += (dy + dx * swirl) * by;
        }
        for (const vent of blowing) {
            const dx = px - vent.x;
            const dy = py - vent.y;
            const gap = Math.sqrt(dx * dx + dy * dy) + 0.01;
            if (gap > VENT.radius) continue;
            const by = (VENT.push * PER_SECOND * 3) / gap;
            pull.x += dx * by;
            pull.y += dy * by;
        }
    }

    function settle(mote: (typeof motes)[number]) {
        mote.x = Math.random() * WIDTH;
        mote.y = Math.random() * (groundAt(site.ground, mote.x) - 1);
        mote.vx = (Math.random() - 0.5) * 0.6;
        mote.vy = (Math.random() - 0.5) * 0.4;
    }

    function spray(from: Spray) {
        for (let i = 0; i < from.count; i++) {
            next = (next + 1) % MOST;
            const way = from.way + (Math.random() * 2 - 1) * from.spread;
            const speed = from.speed * (0.55 + Math.random() * 0.45);
            // Not all from one point, or slow frames would show clumps.
            const ahead = (Math.random() * speed) / 60;
            vx[next] = Math.cos(way) * speed;
            vy[next] = Math.sin(way) * speed;
            x[next] = from.at.x + Math.cos(way) * ahead;
            y[next] = from.at.y + Math.sin(way) * ahead;
            age[next] = 0;
            life[next] = from.life * (0.5 + Math.random() * 0.5);
            weight[next] = from.weight ?? 0.6;
            size[next] = (from.size ?? 1) * (0.6 + Math.random() * 0.7);
            sort[next] = from.sort ?? 0;
        }
    }

    return {
        load(next: Site) {
            site = next;
            blowing = [];
            age.fill(1);
            life.fill(1);
            for (const mote of motes) settle(mote);
        },
        /** The vents that blow now. */
        blow(vents: readonly Point[]) {
            blowing = vents;
        },
        spray,
        /** Moves everything by a real length of time. Returns whether anything still burns. */
        move(seconds: number) {
            const time = Math.min(seconds, 0.05);
            const slow = 1 - 0.7 * time;
            let alive = false;
            for (let i = 0; i < MOST; i++) {
                if (age[i] >= life[i]) continue;
                alive = true;
                age[i] += time;
                feel(x[i], y[i], weight[i], 0);
                vx[i] = (vx[i] + pull.x * time) * slow;
                vy[i] = (vy[i] + pull.y * time) * slow;
                x[i] += vx[i] * time;
                y[i] += vy[i] * time;
                const floor = groundAt(site.ground, x[i]);
                if (y[i] < floor) continue;
                // Splashes along the slope. Fast exhaust kicks up dust.
                const slope =
                    groundAt(site.ground, x[i] + 0.3) -
                    groundAt(site.ground, x[i] - 0.3);
                const hit = Math.abs(vy[i]);
                y[i] = floor - 0.02;
                vx[i] = vx[i] * 0.7 + (Math.random() - 0.5) * hit * 1.3;
                vy[i] = -hit * (0.08 + Math.random() * 0.22);
                vx[i] += slope * hit * 0.3;
                if (sort[i] === 0 && hit > 3 && Math.random() < 0.6) {
                    sort[i] = 1;
                    age[i] = 0;
                    life[i] = 0.5 + Math.random() * 0.9;
                    weight[i] = 0.5;
                }
            }
            for (const mote of motes) {
                feel(mote.x, mote.y, 0.015, 0.9);
                const drag = 1 - 0.5 * time;
                mote.vx = (mote.vx + pull.x * time * 0.5) * drag;
                mote.vy = (mote.vy + pull.y * time * 0.5) * drag;
                mote.x += mote.vx * time;
                mote.y += mote.vy * time;
                if (
                    mote.x < -1 ||
                    mote.x > WIDTH + 1 ||
                    mote.y < -1 ||
                    mote.y > Math.min(HEIGHT, groundAt(site.ground, mote.x)) ||
                    site.moonlets.some(
                        (well) =>
                            (well.x - mote.x) ** 2 + (well.y - mote.y) ** 2 <
                            WELL.body ** 2,
                    )
                )
                    settle(mote);
            }
            return alive;
        },
        /**
         * Squares on whole pixels, which cost far less to paint than lines or
         * pictures. `from` is the pixel where the arena begins, and `scale`
         * how many pixels a unit takes.
         */
        draw(
            g: CanvasRenderingContext2D,
            look: Look,
            from: Point,
            scale: number,
        ) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            const dot = (px: number, py: number, size: number) => {
                const wide = Math.max(1, Math.round(size * scale));
                g.fillRect(
                    Math.round(from.x + px * scale - wide / 2),
                    Math.round(from.y + py * scale - wide / 2),
                    wide,
                    wide,
                );
            };
            g.globalAlpha = 0.45;
            g.fillStyle = look.rim;
            for (const mote of motes) dot(mote.x, mote.y, 0.09);
            g.globalAlpha = 0.6;
            g.fillStyle = look.dust;
            for (let i = 0; i < MOST; i++)
                if (sort[i] === 1 && age[i] < life[i])
                    dot(x[i], y[i], 0.15 * size[i] * (1.2 - age[i] / life[i]));
            // The oldest first, so the brightest lie on top.
            for (let step = FIRE_STEPS - 1; step >= 0; step--) {
                g.globalAlpha = 1 - step * 0.09;
                g.fillStyle = look.fire[step];
                for (let i = 0; i < MOST; i++) {
                    if (sort[i] === 1 || age[i] >= life[i]) continue;
                    if (Math.floor((age[i] / life[i]) * FIRE_STEPS) === step)
                        dot(x[i], y[i], (0.21 - step * 0.022) * size[i]);
                }
            }
            g.globalAlpha = 1;
        },
    };
}
