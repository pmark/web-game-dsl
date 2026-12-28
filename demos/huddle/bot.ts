/** Players that test the game: `npm run trials -- huddle`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { LEVELS, SIZES, specFor as rules } from './spec';

/** Goes through the levels in turn, because a careless player gets by on the first ones. */
export const specFor = (seed: number) => rules(seed, 1 + ((seed - 1) % LEVELS));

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

/** Gets behind one of a pair, and then shoves it into the other. */
export const matchmaker = (): Player => (now: GameSnapshot) => {
    const { entities } = now;
    const shovel = entities.find(({ kind }) => kind === 'shovel');
    if (!shovel) return undefined;
    let best: Point | undefined;
    let least = Number.POSITIVE_INFINITY;
    for (const one of entities)
        for (const two of entities) {
            const size = sizeOf(one.kind);
            if (one === two || !size || size !== sizeOf(two.kind)) continue;
            const reach = SIZES[size - 1] + BLADE;
            const start = behind(one.at, two.at, reach + 0.6);
            const lined =
                gap(shovel.at, two.at) > gap(one.at, two.at) &&
                gap(shovel.at, start) < 1.1 + SIZES[size - 1] / 2;
            const cold = one.kind.startsWith('cold') ? 4 : 0;
            const cost =
                (lined ? -6 : 0) +
                gap(shovel.at, start) +
                gap(one.at, two.at) -
                size * 2 -
                cold;
            if (cost >= least) continue;
            least = cost;
            best = lined ? two.at : start;
        }
    return best;
};

/** Goes from one puff to the next without thinking of pairs. */
const chaser = (): Player => (now) => {
    const shovel = now.entities.find(({ kind }) => kind === 'shovel');
    if (!shovel) return undefined;
    return now.entities
        .filter(({ kind }) => sizeOf(kind))
        .sort((a, b) => gap(a.at, shovel.at) - gap(b.at, shovel.at))[0]?.at;
};

/** The same player, but seeing the game 0.4 seconds late, as people do. */
const late = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    return (now, order, can) => {
        seen.push(now);
        const then = seen.length > 8 ? seen.shift() ?? now : now;
        return play(then, order, can);
    };
};

export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: 9 + 6 * Math.cos(tick / 25),
            y: 13 + 9 * Math.sin(tick / 25),
        }),
    chaser,
    late: (): Player => late(matchmaker),
    matchmaker,
};
