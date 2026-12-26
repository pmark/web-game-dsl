import { randomFrom } from '../../src/gamespec/random.js';
import type { Point } from '../../src/gamespec/spec.js';

/** The sky and the ground of one landing site, in arena units. */
export const WIDTH = 24;
export const HEIGHT = 44;
/** The ground is a line through one height for each step along it. */
export const STEP = 0.5;
const COLUMNS = WIDTH / STEP;

/** What a pad is worth. Each pays in points and in fuel. */
export const WORTH = [2, 3, 5] as const;
export type Worth = (typeof WORTH)[number];
/** Half of each pad's width, in steps. */
const HALF: Readonly<Record<Worth, number>> = { 2: 4, 3: 3, 5: 2 };

/** How many steps on each side of a pad lead gently up or down to it. */
const SHOULDER = 2;

export type Pad = Readonly<{ worth: Worth; at: Point; half: number }>;
export type Site = Readonly<{
    depth: number;
    /** The height of the ground at each step, from left to right. `y` grows downward. */
    ground: readonly number[];
    pads: readonly Pad[];
    /** Little moons that hang in the sky and pull. */
    moonlets: readonly Point[];
    /** Cracks that blow gas upward now and then. */
    vents: readonly Point[];
    /** Speed that everything loose gains downward in each tick. */
    gravity: number;
    start: Readonly<{ at: Point; velocity: Point }>;
}>;

/** What hangs in the sky and blows from the ground, site by site. Then it repeats, harder. */
const EXTRAS = [
    { moonlets: 0, vents: 0 },
    { moonlets: 1, vents: 0 },
    { moonlets: 0, vents: 1 },
    { moonlets: 2, vents: 0 },
    { moonlets: 1, vents: 1 },
    { moonlets: 0, vents: 2 },
    { moonlets: 2, vents: 1 },
] as const;

const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));

/** How high the ground is at `x`, between its steps too. */
export function groundAt(ground: readonly number[], x: number): number {
    const place = clamp(x / STEP, 0, ground.length - 1);
    const left = Math.min(Math.floor(place), ground.length - 2);
    return ground[left] + (ground[left + 1] - ground[left]) * (place - left);
}

/** Makes the landing site at `depth`, counted from 1. The same seed always makes the same one. */
export function survey(seed: number, depth: number): Site {
    const random = randomFrom(seed, 'site', depth);
    const between = (low: number, high: number) =>
        low + random.next() * (high - low);
    const rough = Math.min(1, 0.55 + depth * 0.07);

    // Hills first, then smaller and smaller bumps on them.
    let ground = Array.from({ length: COLUMNS / 8 + 1 }, () =>
        between(34 - 5 * rough, 38),
    );
    ground[0] = between(29, 32);
    ground[ground.length - 1] = between(29, 32);
    for (let size = 1.7 * rough; ground.length <= COLUMNS; size *= 0.55)
        ground = ground.flatMap((y, i) =>
            i === 0 ? [y] : [(ground[i - 1] + y) / 2 + between(-size, size), y],
        );
    ground = ground.map((y) => clamp(y, 27, 41));

    // One pad in each third, in any order. The best one lies in a pit.
    const pads = random.some(WORTH, 3).map((worth, third): Pad => {
        const half = HALF[worth];
        const middle = 8 + third * 16 + Math.round(between(-2, 2));
        const column = clamp(middle, half + 3, COLUMNS - half - 3);
        const y = clamp(ground[column] + (worth === 5 ? 1.5 : 0), 27, 41.5);
        // Flat for the pad, then no steeper than a lander can slide off.
        for (let i = 0; i < ground.length; i++) {
            const beside = Math.max(0, Math.abs(i - column) - half);
            if (beside <= SHOULDER)
                ground[i] = clamp(
                    ground[i],
                    y - beside * 0.55,
                    y + beside * 0.55,
                );
        }
        return { worth, at: { x: column * STEP, y }, half: half * STEP };
    });

    const extras = EXTRAS[(depth - 1) % EXTRAS.length];
    const sides = random.some([0, 1], 2);
    const moonlets = sides.slice(0, extras.moonlets).map((side, i) => ({
        x: 7 + side * 10 + between(-1.5, 1.5),
        y: 13 + i * 6 + between(-1, 1),
    }));
    // Between two pads, where it can blow a lander off its way.
    const [one, two, three] = pads;
    const gaps = random.some(
        [
            [one, two],
            [two, three],
        ],
        extras.vents,
    );
    const vents = gaps.map(([left, right]) => {
        const x =
            Math.round(
                (left.at.x + left.half + right.at.x - right.half) / 2 / STEP,
            ) * STEP;
        return { x, y: groundAt(ground, x) };
    });

    const way = random.pick([-1, 1]);
    return {
        depth,
        ground,
        pads,
        moonlets,
        vents,
        gravity: 0.0015 + 0.00005 * Math.min(depth - 1, 12),
        start: {
            at: { x: WIDTH / 2 - way * between(4, 8), y: 2.5 },
            velocity: { x: way * between(0.05, 0.08), y: 0.02 },
        },
    };
}

/** Circles close together just under the ground, so that they feel like one line. */
export function crust({ ground, pads }: Site, radius: number, gap: number) {
    const circles: { at: Point; pad?: Pad }[] = [];
    let since = gap;
    for (let i = 1; i < ground.length; i++) {
        const from = { x: (i - 1) * STEP, y: ground[i - 1] };
        const rise = ground[i] - from.y;
        const long = Math.sqrt(STEP * STEP + rise * rise);
        const pad = pads.find(
            ({ at, half }) =>
                from.x >= at.x - half - 1e-9 && i * STEP <= at.x + half + 1e-9,
        );
        for (; since <= long; since += gap) {
            const part = since / long;
            const x = from.x + STEP * part - (rise / long) * radius;
            const y = from.y + rise * part + (STEP / long) * radius;
            if (x < radius || x > WIDTH - radius || y > HEIGHT - radius)
                continue;
            circles.push({ at: { x, y }, ...(pad && { pad }) });
        }
        since -= long;
    }
    return circles;
}
