/** Players for `npm run trials -- ducks-in-a-row`, the tests and `?autoplay`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { LEVELS, POND, specFor as rules } from './spec';

/** Level 1 first, then every other level in turn. */
export const specFor = (seed: number) => rules(seed, 1 + ((seed - 1) % LEVELS));

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Gathers a row of `size` and takes it home. With `quacks`, it also scares foxes. */
const leader = (size: number, quacks: boolean): Player => {
    let home = false;
    return ({ entities, counters }, order, can) => {
        const of = (wanted: string) =>
            entities.filter(({ kind }) => kind === wanted);
        const [mother] = of('mother');
        const row = of('duckling');
        const near = (a: { at: Point }, b: { at: Point }) =>
            gap(a.at, mother.at) - gap(b.at, mother.at);
        // What is on its way home counts too.
        const worth = 5 * row.length * (row.length + 1);
        if (row.length >= size || worth + counters.score >= counters.goal)
            home = true;
        if (row.length === 0) home = false;
        const [thief] = of('thief').sort(near);
        if (quacks) {
            const [voice] = of('voice');
            const close = of('fox').some(({ at }) =>
                row.some((one) => gap(one.at, at) < 2.2),
            );
            const quack = { command: 'quack', target: voice?.id ?? -1 };
            if (
                voice &&
                (close || (thief && gap(thief.at, mother.at) < 4.5)) &&
                can(quack)
            )
                order(quack);
            if (thief && gap(thief.at, mother.at) < 9) return thief.at;
        }
        if (home) return POND;
        const [gift] = [...of('egg'), ...of('bread')].sort(near);
        if (quacks && gift && gap(gift.at, mother.at) < 8) return gift.at;
        // Around the pond, so as not to hand in the row too soon.
        const [next] = of('lost').sort(near);
        if (!next) return undefined;
        const [x, y] = [next.at.x - mother.at.x, next.at.y - mother.at.y];
        const long = Math.hypot(x, y) || 1;
        const ahead =
            ((POND.x - mother.at.x) * x + (POND.y - mother.at.y) * y) / long;
        const aside =
            ((POND.x - mother.at.x) * y - (POND.y - mother.at.y) * x) / long;
        if (ahead < 0 || ahead > long || Math.abs(aside) > 3.6) return next.at;
        const side = aside > 0 ? -1 : 1;
        return {
            x: POND.x + ((side * y) / long) * 4.2,
            y: POND.y - ((side * x) / long) * 4.2,
        };
    };
};

/** The same player, but seeing the game 0.4 seconds late, as people do. */
const late = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    return (now, order, can) => {
        seen.push(now);
        const then = seen.length > 8 ? (seen.shift() as GameSnapshot) : now;
        return play(then, order, can);
    };
};

export const keeper = (): Player => leader(12, true);
export const players = {
    idle: (): Player => () => undefined,
    /** Stays at the pond and quacks all the time. */
    camper:
        (): Player =>
        ({ entities }, order, can) => {
            const voice = entities.find(({ kind }) => kind === 'voice');
            const quack = { command: 'quack', target: voice?.id ?? -1 };
            if (voice && can(quack)) order(quack);
            return { x: POND.x, y: POND.y + 1 };
        },
    /** Goes around the pond, quacks all the time and dips in now and then. */
    circler:
        (): Player =>
        ({ tick, entities }, order, can) => {
            const voice = entities.find(({ kind }) => kind === 'voice');
            const quack = { command: 'quack', target: voice?.id ?? -1 };
            if (voice && can(quack)) order(quack);
            const far = tick % 80 < 20 ? 0 : 4.5;
            return {
                x: POND.x + far * Math.cos(tick / 12),
                y: POND.y + far * Math.sin(tick / 12),
            };
        },
    one: (): Player => leader(1, true),
    three: (): Player => leader(3, true),
    five: (): Player => leader(5, true),
    silent: (): Player => leader(12, false),
    slow: (): Player => late(keeper),
    keeper,
};
export const thoughtful = 'keeper';
