/** Players for `npm run trials -- chain-reaction`, the tests and `?autoplay`. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { ARENA, FUSE, LEVELS, rules } from './spec';

/** Without the first level, which any tap wins. Seeds 1 to 10 are the levels as written, and later seeds go through them with other layouts. */
export const specFor = (seed: number) => {
    const written = LEVELS[(seed - 1) % LEVELS.length];
    return rules(
        seed <= LEVELS.length ? written : { ...written, seed: seed + 1000 },
    );
};

/** How far apart two things can be and still set each other off. */
const REACH = 2.5;
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const cargo = ({ entities }: GameSnapshot) =>
    entities
        .filter(({ kind }) => !['match', 'hand'].includes(kind))
        .map(({ at }) => at);

/** Follows the links from a tap, as an eye does, without knowing where things drift. */
function chainFrom(at: Point, all: readonly Point[]) {
    const left = new Set(all);
    const fires = [at];
    for (const fire of fires)
        for (const one of left)
            if (gap(one, fire) < REACH) {
                left.delete(one);
                fires.push(one);
            }
    return fires.length - 1;
}

function bestSpot(now: GameSnapshot) {
    const all = cargo(now);
    const spots = all.map((at) => ({ at, size: chainFrom(at, all) }));
    return spots.reduce((best, one) => (one.size > best.size ? one : best));
}

const tap = (now: GameSnapshot, order: Parameters<Player>[1]) => {
    const match = now.entities.find(({ kind }) => kind === 'match');
    if (match) order({ command: 'light', target: match.id });
};

/** Taps anywhere, at any moment. */
const careless = (seed: number): Player => {
    const random = randomFrom(seed, 'careless');
    const at = {
        x: 1 + random.next() * (ARENA.width - 2),
        y: 1 + random.next() * (ARENA.height - 2),
    };
    const when = 6 + Math.floor(random.next() * 150);
    return (now, order) => {
        if (now.tick === when) tap(now, order);
        return at;
    };
};

/** Taps the biggest crowd it sees at once, without waiting for a better one. */
const hasty = (): Player => (now, order) => {
    if (now.state !== 'aim' || now.tick < 6) return undefined;
    tap(now, order);
    return bestSpot(now).at;
};

/** Waits for a crowd as big as the level asks for, and settles for less as the fuse runs down. */
export const patient = (): Player => (now, order) => {
    if (now.state !== 'aim' || now.tick < 6) return undefined;
    const { at, size } = bestSpot(now);
    const most = cargo(now).length;
    const hopes = Math.min(most, now.counters.goal * (1.5 - now.tick / FUSE));
    if (size >= hopes || now.tick > FUSE - 20) tap(now, order);
    return at;
};

export const players = { careless, hasty, patient };
