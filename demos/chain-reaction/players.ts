/** The players who judge the levels, and who show the game with `?autoplay`. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { ARENA, CLOUD, FIRE, FLIGHT, SECOND } from './spec';

type Seen = GameSnapshot['entities'][number];
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const isCargo = (kind: string): kind is Exclude<keyof typeof FIRE, 'match'> =>
    kind !== 'match' && kind in FIRE;
/** Sparks and magnets do something to things farther away than their fire. */
const EXTRA: Record<string, number> = { sparkler: 1.2, magnet: 1 };

const seaOf = ({ entities }: GameSnapshot) => {
    const clouds = entities.filter(({ kind }) => kind === 'cloud');
    return {
        cargo: entities.filter(
            ({ kind, at }) =>
                isCargo(kind) && clouds.every((one) => gap(one.at, at) > CLOUD),
        ),
        ducks: entities.filter(({ kind }) => kind === 'duck'),
        /** Whether only the golden ones count. */
        gold: entities.some(({ kind }) => kind === 'gold'),
    };
};
type Seas = ReturnType<typeof seaOf>;

/** Follows the links from a tap, as an eye does, without knowing where things drift. */
function chainFrom(at: Point, { cargo, ducks, gold }: Seas) {
    const left = new Set<Seen>(cargo);
    const fires: { at: Point; far: number; extra: number }[] = [
        { at, far: FIRE.match, extra: 0 },
    ];
    let size = 0;
    for (const { at: from, far, extra } of fires) {
        // One that is this near may well drift into the fire.
        if (ducks.some((duck) => gap(duck.at, from) < far + 1.9)) return 0;
        for (const one of left) {
            if (gap(one.at, from) >= far + extra + one.radius) continue;
            left.delete(one);
            if (!gold || one.kind === 'gold') size++;
            const { x, y } = one.at;
            fires.push({
                at:
                    one.kind === 'rocket'
                        ? { x, y: Math.max(y - FLIGHT, FLIGHT - y) }
                        : one.at,
                far: isCargo(one.kind) ? FIRE[one.kind] : 0,
                extra: EXTRA[one.kind] ?? 0,
            });
        }
    }
    return size;
}

function bestSpot(now: GameSnapshot, doubt = () => 1) {
    const sea = seaOf(now);
    let best = { at: { x: ARENA.width / 2, y: 2 }, size: 0, felt: 0 };
    for (const { at } of sea.cargo) {
        const size = chainFrom(at, sea);
        const felt = size * doubt();
        if (felt > best.felt) best = { at, size, felt };
    }
    return { ...best, most: sea.cargo.length };
}

const matchIn = ({ entities }: GameSnapshot) =>
    entities.find(({ kind }) => kind === 'match' || kind === 'matches');
const tap = (now: GameSnapshot, order: Parameters<Player>[1]) => {
    const match = matchIn(now);
    if (match) order({ command: 'light', target: match.id });
};

/** Taps anywhere, at any moment. */
export const careless = (seed: number): Player => {
    const random = randomFrom(seed, 'careless');
    let when = 6 + Math.floor(random.next() * 100);
    let at: Point | undefined;
    return (now, order) => {
        if (now.state !== 'aim' || now.tick < when) return at;
        when = now.tick + 20;
        at = {
            x: 1 + random.next() * (ARENA.width - 2),
            y: 1 + random.next() * (ARENA.height - 2),
        };
        tap(now, order);
        return at;
    };
};

/** Taps the biggest crowd it sees at once, without waiting for a better one. */
const hasty = (): Player => (now, order) => {
    if (now.state !== 'aim' || now.tick < 6) return undefined;
    tap(now, order);
    return bestSpot(now).at;
};

/**
 * Sees a crowd, but not surely the biggest, and taps near it when it feels like it.
 * A level is as easy as the part of these that win it.
 */
export const casual = (seed: number): Player => {
    const random = randomFrom(seed, 'casual');
    const off = () => (random.next() + random.next() - 1) * 0.9;
    let when = 8 + Math.floor(random.next() * 110);
    let at: Point | undefined;
    return (now, order) => {
        if (now.state !== 'aim' || now.tick < when) return at;
        when = now.tick + 10 + Math.floor(random.next() * 40);
        const best = bestSpot(now, () => 0.7 + random.next() * 0.6).at;
        at = { x: best.x + off(), y: best.y + off() };
        tap(now, order);
        return at;
    };
};

/** Waits for a crowd as big as the level asks for, and settles for less as the fuse runs down. `wants` more or less. */
export const patient = (_seed?: number, wants = 1.5): Player => {
    let full = 0;
    return (now, order) => {
        const { fuse, goal, done } = now.counters;
        full = Math.max(full, fuse);
        if (now.state !== 'aim' || now.tick < 6 || now.tick % 2) return;
        const { at, size, most } = bestSpot(now);
        const matches = matchIn(now)?.kind === 'matches' ? 2 : 1;
        const spent = 1 - fuse / full;
        const hopes = Math.min(
            most,
            ((goal - done) / matches) * (wants - spent),
        );
        if (size >= Math.max(1, hopes) || fuse * SECOND < 24) tap(now, order);
        return at;
    };
};

export const players = { careless, hasty, casual, patient };
