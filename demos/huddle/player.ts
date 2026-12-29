/** The player that matches colors, with the hands of a machine or of a person. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { HEIGHT, SIZES, WIDTH } from './spec';

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const sizeOf = (kind: string) =>
    /^(puff|cold)\d$/.test(kind) ? Number(kind.at(-1)) : 0;
/** How far in front of the shovel's middle its flat side is. */
const BLADE = 1.2;

/** The place `far` behind `one`, seen from `two`. */
function behind(one: Point, two: Point, far: number): Point {
    const long = gap(one, two) || 1;
    return {
        x: one.x + ((one.x - two.x) / long) * far,
        y: one.y + ((one.y - two.y) / long) * far,
    };
}

/** What stands in the way of a shove from `from` to `to`, or of a walk. */
const blocked = (
    now: GameSnapshot,
    from: Point,
    to: Point,
    radius: number,
): Point | undefined =>
    now.entities.find(({ kind, at, radius: wide }) => {
        if (!/^(rock|fire|penguin.)$/.test(kind)) return false;
        const long = gap(from, to) || 1;
        const along =
            ((at.x - from.x) * (to.x - from.x) +
                (at.y - from.y) * (to.y - from.y)) /
            long;
        if (along < 0 || along > long) return false;
        const nearest = {
            x: from.x + ((to.x - from.x) * along) / long,
            y: from.y + ((to.y - from.y) * along) / long,
        };
        return gap(nearest, at) < wide + radius;
    })?.at;

/** Goes to a place, and round whatever stands in the way. */
function walk(now: GameSnapshot, from: Point, to: Point): Point {
    const wall = blocked(now, from, to, 1.1);
    if (!wall) return to;
    const way = { x: to.x - from.x, y: to.y - from.y };
    const long = Math.hypot(way.x, way.y) || 1;
    const side =
        way.x * (wall.y - from.y) - way.y * (wall.x - from.x) > 0 ? 1 : -1;
    return {
        x: wall.x + (side * way.y * 3.2) / long,
        y: wall.y - (side * way.x * 3.2) / long,
    };
}
const inside = ({ x, y }: Point) =>
    x > 0.9 && y > 0.9 && x < WIDTH - 0.9 && y < HEIGHT - 0.9;

/** Gets behind one of a pair, and then shoves it into the other. */
export const matchmaker = (): Player => (now: GameSnapshot) => {
    const { entities } = now;
    const shovel = entities.find(({ kind }) => kind === 'shovel');
    if (!shovel) return undefined;
    let best: Point | undefined;
    let least = Number.POSITIVE_INFINITY;
    let shoves = false;
    const puffs = entities.filter(
        ({ kind }) => sizeOf(kind) || kind === 'wild',
    );
    const consider = (
        one: (typeof entities)[number],
        two: Point,
        bonus: number,
    ) => {
        const start = behind(one.at, two, one.radius + BLADE + 0.6);
        const lined =
            gap(shovel.at, two) > gap(one.at, two) &&
            gap(shovel.at, start) < 1.1 + one.radius / 2;
        const cost =
            (lined ? -6 : 0) +
            (inside(start) ? 0 : 5) +
            (blocked(now, one.at, two, one.radius) ? 9 : 0) +
            gap(shovel.at, start) +
            gap(one.at, two) -
            bonus;
        if (cost >= least) return;
        least = cost;
        shoves = lined;
        best = lined ? two : start;
    };
    for (const one of puffs)
        for (const two of puffs) {
            if (one === two) continue;
            const [a, b] = [sizeOf(one.kind), sizeOf(two.kind)];
            const wild = one.kind === 'wild' || two.kind === 'wild';
            if (wild ? !(a || b) : a !== b) continue;
            const cold = one.kind.startsWith('cold') ? 4 : 0;
            consider(one, two.at, Math.max(a, b) * 2 + cold);
        }
    const ice = entities.filter(({ kind }) => kind === 'ice');
    // Ice belongs in the fire.
    for (const fire of entities.filter(({ kind }) => kind === 'fire'))
        for (const block of ice) consider(block, fire.at, 1 + ice.length);
    if (!best) return undefined;
    return shoves ? best : walk(now, shovel.at, best);
};

/** Goes from one puff to the next without thinking of pairs. */
export const chaser = (): Player => (now) => {
    const shovel = now.entities.find(({ kind }) => kind === 'shovel');
    if (!shovel) return undefined;
    return now.entities
        .filter(({ kind }) => sizeOf(kind))
        .sort((a, b) => gap(a.at, shovel.at) - gap(b.at, shovel.at))[0]?.at;
};

/** Ticks between seeing something and doing something about it. */
const LATE = { slow: 9, quick: 3, sharp: 0 };
/** How far the thumb strays. */
const STRAYS = { slow: 1.3, quick: 0, sharp: 0.3 };
/**
 * The matchmaker, or another one, with a person's hands: it sees the game a little late,
 * and its thumb strays a little, another way every second.
 */
export function player({
    skill,
    seed,
    mind = matchmaker,
}: Readonly<{
    skill: keyof typeof LATE;
    seed: number;
    mind?: () => Player;
}>): Player {
    const play = mind();
    const random = randomFrom(seed, 'thumb');
    const seen: GameSnapshot[] = [];
    let stray = { x: 0, y: 0 };
    return (now, order, can) => {
        if (now.tick % 20 === 0)
            stray = {
                x: (random.next() - 0.5) * 2 * STRAYS[skill],
                y: (random.next() - 0.5) * 2 * STRAYS[skill],
            };
        seen.push(now);
        const then = seen.length > LATE[skill] ? seen.shift() ?? now : now;
        const to = play(then, order, can);
        return to && { x: to.x + stray.x, y: to.y + stray.y };
    };
}
