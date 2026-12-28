/** Players that test the game: `npm run trials -- honey-hurry`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { specFor as rules } from './spec';

/** Level 1 for any seed. Change the level here to try a later one. */
export const specFor = (seed: number) => rules(seed, 1);

const SPEED = 0.26;
const home = { x: 12, y: 12 };
/** How far around each thing the first bee flies. */
const AROUND: Readonly<Record<string, number>> = {
    stone: 2.4,
    bramble: 2,
    log: 3.2,
};

/** Where to fly on the way to a place, past whatever stands between. */
function past(now: GameSnapshot, from: Point, to: Point, hive = 0): Point {
    const [x, y] = [to.x - from.x, to.y - from.y];
    const long = Math.hypot(x, y) || 1;
    for (const { kind, at } of now.entities) {
        const wide = ['hive', 'openHive'].includes(kind) ? hive : AROUND[kind];
        if (!wide) continue;
        const ahead = ((at.x - from.x) * x + (at.y - from.y) * y) / long;
        const aside = ((at.x - from.x) * y - (at.y - from.y) * x) / long;
        if (ahead < 0 || ahead > Math.min(long, 5) || Math.abs(aside) > wide)
            continue;
        const side = aside > 0 ? -1 : 1;
        return {
            x: at.x + ((side * y) / long) * wide,
            y: at.y - ((side * x) / long) * wide,
        };
    }
    return to;
}

/**
 * Fills up to `load` flowers. With `careful` it also goes home when the sky darkens
 * or the load is enough to win, and turns aside for what is rare.
 */
const gather =
    (load: number, careful = false): Player =>
    (now) => {
        const { entities, counters } = now;
        const bee = entities.find(({ kind }) => kind === 'bee');
        if (!bee) return undefined;
        const far = (at: Point) => Math.hypot(at.x - bee.at.x, at.y - bee.at.y);
        const { pollen, nectar, honey, goal, sky } = counters;
        // It only knows about the rain once it can see it coming.
        const soon = sky < 80 && sky - 30 < far(home) / SPEED + 35;
        const enough = nectar + honey >= goal;
        if (pollen >= load || (careful && pollen > 0 && (soon || enough)))
            return past(now, bee.at, home);
        const rushed = bee.statuses?.includes('fast');
        /** A rare thing is worth a detour. */
        const cost = ({ kind, at }: (typeof entities)[number]) =>
            far(at) +
            (careful && Math.hypot(at.x - 12, at.y - 12) < 3 ? 9 : 0) -
            (careful && kind !== 'flower' ? 7 : 0);
        const next = entities
            .filter(({ kind }) => ['flower', 'gold', 'jelly'].includes(kind))
            // In a rush, the brambles beside a golden flower are a trap.
            .filter(({ kind }) => !(careful && rushed && kind === 'gold'))
            .sort((a, b) => cost(a) - cost(b))[0];
        // Brushing the hive would bring the load home too soon.
        return next && past(now, bee.at, next.at, careful ? 2.8 : 0);
    };

/** The same player, but seeing the game almost half a second late, as people do. */
const late = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    return (now, order, can) => {
        seen.push(now);
        return play(
            seen.length > 9 ? (seen.shift() as GameSnapshot) : now,
            order,
            can,
        );
    };
};

export const keeper = (): Player => gather(99, true);
export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: 12 + 8 * Math.cos(tick / 40),
            y: 12 + 8 * Math.sin(tick / 40),
        }),
    one: (): Player => gather(1),
    three: (): Player => gather(3),
    six: (): Player => gather(6),
    ten: (): Player => gather(10),
    greedy: (): Player => gather(30),
    keeper,
    slow: (): Player => late(keeper),
};
