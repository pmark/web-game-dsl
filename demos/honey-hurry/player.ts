/** The queen that a bot flies, with the hands of a machine or of a person. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';

const SPEED = 0.26;
const HIVES = ['hive', 'openHive'];
/** How far around each thing the queen flies. */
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
        const wide = HIVES.includes(kind) ? hive : AROUND[kind];
        if (!wide) continue;
        const ahead = ((at.x - from.x) * x + (at.y - from.y) * y) / long;
        const aside = ((at.x - from.x) * y - (at.y - from.y) * x) / long;
        // Beside it is as good as past it. Otherwise she would wait there.
        if (ahead < 0.4 || ahead > Math.min(long, 5) || Math.abs(aside) > wide)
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
 * Fills up to `load` flowers. With `careful` it also takes the load out of the rain when
 * the sky darkens, goes home when it is enough to win, and turns aside for what is rare.
 */
export const gather =
    (load: number, careful = false): Player =>
    (now) => {
        const { entities, counters } = now;
        const bee = entities.find(({ kind }) => kind === 'bee');
        const hive = entities.find(({ kind }) => HIVES.includes(kind));
        if (!bee || !hive) return undefined;
        const home = hive.at;
        const far = (at: Point) => Math.hypot(at.x - bee.at.x, at.y - bee.at.y);
        const { pollen, nectar, honey, goal, sky, time } = counters;
        // It only knows about the rain once it can see it coming.
        const soon = sky < 80 && sky - 30 < far(home) / SPEED + 35;
        const last = time * 20 < far(home) / SPEED + 45;
        const enough = nectar + honey >= goal;
        if (
            pollen >= load ||
            (careful && pollen > 0 && (enough || last || soon))
        )
            return past(now, bee.at, home);
        const rushed = bee.statuses?.includes('fast');
        /** A rare thing is worth a detour. */
        const cost = ({ kind, at }: (typeof entities)[number]) =>
            far(at) +
            (careful && Math.hypot(at.x - home.x, at.y - home.y) < 3 ? 9 : 0) -
            (careful && kind !== 'flower' ? 7 : 0);
        const wanted = ['flower', 'gold', 'jelly'];
        const next = entities
            .filter(({ kind }) => wanted.includes(kind))
            // In a rush, the brambles beside a golden flower are a trap.
            .filter(({ kind }) => !(careful && rushed && kind === 'gold'))
            .sort((a, b) => cost(a) - cost(b))[0];
        // Brushing the hive would bring the load home too soon.
        return next && past(now, bee.at, next.at, careful ? 2.8 : 0);
    };

/** The same player with a person's hands: almost half a second late, and a little off. */
export const human = (make: () => Player, seed = 1, strays = 0): Player => {
    const play = make();
    const random = randomFrom(seed, 'thumb');
    const seen: GameSnapshot[] = [];
    let off = { x: 0, y: 0 };
    return (now, order, can) => {
        if (now.tick % 20 === 0)
            off = {
                x: (random.next() * 2 - 1) * strays,
                y: (random.next() * 2 - 1) * strays,
            };
        seen.push(now);
        const then = seen.length > 9 ? (seen.shift() as GameSnapshot) : now;
        const to = play(then, order, can);
        return to && { x: to.x + off.x, y: to.y + off.y };
    };
};

export const keeper = (): Player => gather(99, true);
