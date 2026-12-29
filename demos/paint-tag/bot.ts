/** Players for `npm run trials -- paint-tag`, the tests and `?autoplay`. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { ARENA, LEVELS, SPLASH, rules } from './spec';

/** Seeds 1 to 10 are the levels as people play them, and later seeds go through them again with other luck. */
export const specFor = (seed: number) =>
    rules(((seed - 1) % LEVELS) + 1, seed > LEVELS ? seed : undefined);

type Entity = GameSnapshot['entities'][number];
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (all: readonly Entity[], to: Point) =>
    all.reduce<Entity | undefined>(
        (best, one) =>
            best && gap(best.at, to) <= gap(one.at, to) ? best : one,
        undefined,
    );
const look = ({ entities }: GameSnapshot) => {
    const of = (...kinds: string[]) =>
        entities.filter(({ kind }) => kinds.includes(kind));
    const [you] = of('you');
    return {
        you,
        cans: of('can'),
        chasers: of('teal', 'fast'),
        walls: of('wall'),
    };
};

/** Where to step next to get to a place, or to nowhere in particular, without being touched. */
function step(
    now: GameSnapshot,
    to: Point | undefined,
    avoid: readonly Entity[] = [],
): Point {
    const { you, chasers, walls } = look(now);
    let best = you.at;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 16; i++) {
        const way = (i * Math.PI) / 8;
        const at = {
            x: you.at.x + 1.6 * Math.cos(way),
            y: you.at.y + 1.6 * Math.sin(way),
        };
        const edge = Math.min(
            at.x,
            at.y,
            ARENA.width - at.x,
            ARENA.height - at.y,
        );
        let cost = to ? gap(at, to) : 0;
        if (edge < 0.6) cost += 20;
        cost += Math.max(0, 3 - edge) * 1.2;
        for (const one of chasers)
            cost += 5 / Math.max(0.2, gap(at, one.at) - 0.6) ** 2;
        for (const one of walls) if (gap(at, one.at) < 1.2) cost += 15;
        for (const one of avoid) if (gap(at, one.at) < 1.5) cost += 15;
        if (cost < least) {
            least = cost;
            best = at;
        }
    }
    return {
        x: you.at.x + (best.x - you.at.x) * 2,
        y: you.at.y + (best.y - you.at.y) * 2,
    };
}

/** Runs to the nearest can at once, whoever is there. */
const hasty = (): Player => (now) => {
    const { you, cans } = look(now);
    return step(now, nearest(cans, you.at)?.at);
};
/** Runs from everyone and never touches paint on purpose. */
const runner = (): Player => (now) => step(now, undefined);
/** Goes to random places. */
const wanderer = (seed: number): Player => {
    const random = randomFrom(seed, 'wanderer');
    let to: Point | undefined;
    return ({ tick }) => {
        if (tick % 30 === 0)
            to = {
                x: random.next() * ARENA.width,
                y: random.next() * ARENA.height,
            };
        return to;
    };
};

/** Waits near a can until the crowd is in its ring, and then steps on it. */
export const leader = (): Player => (now) => {
    const { you, cans, chasers } = look(now);
    const inRing = (can: Entity) => {
        // A can that is splashed bursts too.
        const lit = new Set([can]);
        for (const one of lit)
            for (const other of cans)
                if (gap(one.at, other.at) < SPLASH + 0.6) lit.add(other);
        return chasers.filter(({ at }) =>
            [...lit].some((one) => gap(at, one.at) < SPLASH),
        ).length;
    };
    const wanted = Math.max(1, Math.ceil(chasers.length * 0.6));
    const ready = cans
        .map((can) => ({
            can,
            size: inRing(can) - gap(can.at, you.at) * 0.3,
            n: inRing(can),
        }))
        .filter(({ n }) => n >= wanted)
        .sort((a, b) => b.size - a.size)[0];
    if (ready) {
        const dist = gap(ready.can.at, you.at);
        if (dist < 4) return ready.can.at;
        return step(now, ready.can.at);
    }
    const can = nearest(cans, you.at);
    if (!can) return step(now, undefined);
    // Stands on the far side of the can, so that the chasers have to cross its ring.
    const foe = nearest(chasers, can.at);
    if (!foe) return undefined;
    const d = gap(foe.at, can.at) || 1;
    const spot = {
        x: can.at.x - ((foe.at.x - can.at.x) / d) * 1.7,
        y: can.at.y - ((foe.at.y - can.at.y) / d) * 1.7,
    };
    return step(now, spot, cans);
};

/** The same player, but seeing the game 0.4 seconds late, as people do. */
const slow = (): Player => {
    const play = leader();
    const seen: GameSnapshot[] = [];
    return (now, order, can) => {
        seen.push(now);
        const late = seen.length > 8 ? seen.shift() : seen[0];
        return play(late ?? now, order, can);
    };
};

export const players = {
    idle: (): Player => () => undefined,
    runner,
    wanderer,
    hasty,
    leader,
    slow,
};
