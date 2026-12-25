/** Players for `npm run trials -- paint-tag`, the tests and `?autoplay`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { paintTag } from './spec';

export const specFor = (seed: number) => ({ ...paintTag, seed });

const of = ({ entities }: GameSnapshot, ...kinds: string[]) =>
    entities.filter(({ kind }) => kinds.includes(kind));
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = <T extends { at: Point }>(all: readonly T[], to: Point) =>
    [...all].sort((a, b) => gap(a.at, to) - gap(b.at, to))[0];

/** Runs at the nearest teal dot and never uses a spark. */
const brawler = (): Player => (now) => {
    const [you] = of(now, 'you');
    return nearest(of(now, 'teal'), you.at)?.at;
};

/** Spends every spark at once, on whoever is first. */
const spender = (): Player => (now, order, can) => {
    const [you] = of(now, 'you');
    const [friend] = of(now, 'coral');
    const coat = friend && { command: 'coat', target: friend.id };
    if (coat && can(coat)) order(coat);
    return nearest(of(now, 'teal'), you.at)?.at;
};

/**
 * Keeps its dots together: calls them in when they are scattered or
 * outnumbered, and gives a thick coat only to one in the middle of a fight.
 */
export const captain = (): Player => (now, order, can) => {
    const [you] = of(now, 'you');
    const friends = of(now, 'coral', 'champion');
    const foes = of(now, 'teal');
    const near = (all: typeof foes, at: Point, range: number) =>
        all.filter((one) => gap(one.at, at) < range).length;
    const front = of(now, 'coral')
        .map((one) => ({
            id: one.id,
            foes: near(foes, one.at, 2.5),
            friends: near(friends, one.at, 3),
        }))
        .sort((a, b) => b.foes + b.friends / 3 - a.foes - a.friends / 3)[0];
    const coat = front && { command: 'coat', target: front.id };
    const rally = { command: 'rally', target: you.id };
    const home = { x: 9, y: 19 };
    const together = near(friends, you.at, 4.5) / friends.length;
    const behind = friends.length < foes.length;
    if (now.tick === 1 || (behind && together < 0.4 && now.counters.sparks > 1))
        order(rally);
    else if (coat && front.foes > 0 && can(coat)) order(coat);
    if (now.tick < 60 || behind) return home;
    const pot = nearest(of(now, 'tealPot'), you.at);
    const foe = nearest(foes, you.at);
    return foe && gap(foe.at, you.at) < 6 ? foe.at : pot?.at;
};

export const players = {
    idle: (): Player => () => undefined,
    brawler,
    spender,
    captain,
};
