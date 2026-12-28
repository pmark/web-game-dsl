/**
 * Thinks up a street for any level, for ever. It draws several from the level's
 * number, throws out those that can't be won, and keeps the one that is as hard as
 * the level should be. Nobody picks or checks them by hand.
 */
import type { Levels } from '../../src/gamespec/arcade';
import { randomFrom } from '../../src/gamespec/random';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import {
    type Slowly,
    atOnce,
    ease,
    goalsOf,
    luck,
    plan,
    runner,
    watch,
} from './route';
import {
    LANES,
    LONG,
    LOOP,
    type Lane,
    type Ride,
    type Street,
    WHEELS,
    WIDTH,
    rules,
    rulesFor,
} from './spec';

type Piece = 'road' | 'roller' | 'vents' | 'hedges' | 'wheel' | 'ring';
/** How much of the street each piece takes, from one pavement to the next. */
const DEEP: Readonly<Record<Piece, number>> = {
    road: 2,
    roller: 1.9,
    vents: 2.4,
    hedges: 1.6,
    wheel: 6,
    ring: 6,
};
/** The street lies between the letterbox and the doorstep. */
const TOP = 3.6;
const BOTTOM = 17.5;

/** What is new in a level, and in every street after it now and then. */
const NEW: Readonly<Record<number, Piece>> = {
    1: 'road',
    3: 'roller',
    5: 'vents',
    7: 'hedges',
    8: 'wheel',
    11: 'ring',
};
/** Every fifth street is all of a kind. */
const THEMES: readonly (readonly Piece[])[] = [
    ['road', 'road', 'road', 'road', 'road'],
    ['wheel', 'wheel'],
    ['vents', 'vents', 'vents', 'vents'],
    ['ring', 'roller', 'ring'],
    ['hedges', 'roller', 'hedges', 'roller', 'hedges', 'roller'],
];

/** How easy a street should be, from 1 for no trouble at all down to 0. */
const easy = (level: number) => Math.max(0.08, 0.88 * 0.935 ** (level - 1));
/** How often walking straight ahead without looking may work. */
const blind = (level: number) => Math.max(0.08, 0.7 * 0.8 ** (level - 1));
/** Streets that are drawn before the best of them is kept. */
const DRAFTS = 8;

type Luck = ReturnType<typeof randomFrom>;
const between = (random: Luck, low: number, high: number) =>
    low + random.next() * (high - low);
const flip = (random: Luck) => random.next() < 0.5;

function piecesOf(level: number, random: Luck): Piece[] {
    const known = Object.entries(NEW)
        .filter(([from]) => Number(from) <= level)
        .map(([, piece]) => piece);
    const pieces: Piece[] = [];
    let left = BOTTOM - TOP;
    const take = (piece: Piece) => {
        const same = pieces.filter((one) => one === piece).length;
        const wheels = pieces.filter((one) => DEEP[one] === 6).length;
        if (DEEP[piece] > left) return;
        if (piece === 'road' && same >= LANES) return;
        if (DEEP[piece] === 6 && wheels >= WHEELS) return;
        pieces.push(piece);
        left -= DEEP[piece];
    };
    const most = Math.min(7, 1 + Math.floor(level / 2));
    if (NEW[level]) take(NEW[level]);
    if (level >= 10 && level % 5 === 0) {
        const themes = THEMES.filter((all) =>
            all.every((piece) => known.includes(piece)),
        );
        for (const piece of random.pick(themes)) take(piece);
    }
    for (let i = 0; i < 12 && pieces.length < most; i++) {
        const piece = random.pick(known);
        // Two of a sort are enough, unless that is the theme. Roads are never the same.
        const same = pieces.filter((one) => one === piece).length;
        if (piece === 'road' || same < 2) take(piece);
    }
    return random.some(pieces, pieces.length);
}

function laneAt(y: number, level: number, random: Luck): Lane {
    const ride = random.pick<Ride>(
        level < 3 ? ['car'] : ['scooter', 'car', 'car', 'truck'],
    );
    const quick = Math.min(1, level / 25);
    const pace = { scooter: 0.17, car: 0.12, truck: 0.09 }[ride];
    const speed = pace * between(random, 0.85, 1.15) * (1 + 0.45 * quick);
    // Spaced by the clock and then nudged, so that some gaps are wider than others.
    const count = Math.min(
        5,
        2 + Math.floor(random.next() * (1.6 + level / 9)),
    );
    const start = random.next() * LOOP;
    const drawn = Array.from({ length: count }, (_, i) => {
        const nudge = between(random, -0.22, 0.22);
        return Math.floor(start + ((i + nudge) * LOOP) / count) % LOOP;
    }).map((tick) => (tick + LOOP) % LOOP);
    // No ride may run into the one ahead of it.
    const room = (2 * LONG[ride] + 0.4) / speed;
    const leaves = drawn.filter((tick, i) =>
        drawn.slice(0, i).every((other) => {
            const apart = Math.abs(tick - other);
            return Math.min(apart, LOOP - apart) >= room;
        }),
    );
    return { y, ride, speed: flip(random) ? speed : -speed, leaves };
}

/** One street, which may well be impossible. */
export function draft(level: number, random: Luck): Street {
    const pieces = piecesOf(level, random);
    const used = pieces.reduce((sum, piece) => sum + DEEP[piece], 0);
    // What is left over becomes pavement to wait on.
    const shares = [...pieces, 0].map(() => 0.3 + random.next());
    const all = shares.reduce((sum, share) => sum + share, 0);
    const spare = BOTTOM - TOP - used;
    const lanes: Lane[] = [];
    const wheels: Street['wheels'][number][] = [];
    const rollers: Street['rollers'][number][] = [];
    const vents: Street['vents'][number][] = [];
    const hedges: Point[] = [];
    let y = TOP + (shares[0] / all) * spare;
    for (const [i, piece] of pieces.entries()) {
        const mid = y + DEEP[piece] / 2;
        if (piece === 'road') lanes.push(laneAt(mid, level, random));
        if (piece === 'roller') {
            const split = level > 5 && flip(random);
            const cut = between(random, 6, 9);
            for (const [from, to] of split
                ? [
                      [0.6, cut - 0.6],
                      [cut + 0.6, WIDTH - 0.6],
                  ]
                : [[0.6, WIDTH - 0.6]])
                rollers.push({ y: mid, from, to, half: flip(random) });
        }
        if (piece === 'vents') {
            const count = 5;
            const wave = random.pick([LOOP / 2, LOOP / 5, LOOP / 3, -LOOP / 5]);
            const start = random.next() * LOOP;
            for (let n = 0; n < count; n++)
                vents.push({
                    at: { x: 1.7 + n * 2.9, y: mid },
                    hiss: Math.floor((start + n * wave + 2 * LOOP) % LOOP),
                });
        }
        if (piece === 'hedges') {
            const gap = Math.floor(random.next() * 7);
            const second = level < 16 ? (gap + 3) % 7 : gap;
            for (let n = 0; n < 8; n++) {
                if (n === gap || n === second) continue;
                hedges.push({ x: 0.96 + n * 1.868, y: mid });
            }
        }
        if (piece === 'wheel' || piece === 'ring')
            wheels.push({
                at: { x: between(random, 4.2, WIDTH - 4.2), y: mid },
                whole: piece === 'wheel',
                arms:
                    piece === 'wheel'
                        ? random.pick(level < 14 ? [2] : [2, 3])
                        : random.pick(level < 16 ? [2, 3] : [3, 4]),
                period:
                    (flip(random) ? 1 : -1) *
                    (piece === 'wheel' && level < 18
                        ? LOOP
                        : random.pick([LOOP, LOOP, LOOP / 2])),
            });
        y += DEEP[piece] + (shares[i + 1] / all) * spare;
    }
    const spot = (away: number): Point => ({
        x: flip(random)
            ? between(random, 2.8, 7.5 - away)
            : between(random, 7.5 + away, WIDTH - 2.8),
        y: between(random, TOP + 1, BOTTOM - 0.5),
    });
    const parcels: Point[] = [];
    const count = level < 2 ? 0 : level < 9 ? 1 : random.pick([1, 2, 2]);
    for (let n = 0; n < count; n++) parcels.push(spot(level < 6 ? 1 : 2.5));
    return {
        lanes,
        wheels,
        rollers,
        vents,
        hedges,
        parcels,
        heart: level % 4 === 0 ? spot(3) : undefined,
        door: level < 3 ? WIDTH / 2 : between(random, 2.5, WIDTH - 2.5),
        start: level < 3 ? WIDTH / 2 : between(random, 3.5, WIDTH - 3.5),
    };
}

/** Whether two things that have to be told apart lie on each other. */
const crowded = ({ parcels, heart, wheels, hedges }: Street) => {
    const things = [...parcels, ...(heart ? [heart] : [])];
    return things.some(
        (a, i) =>
            things.some(
                (b, n) => n > i && Math.hypot(a.x - b.x, a.y - b.y) < 3,
            ) ||
            wheels.some(({ at }) => Math.hypot(a.x - at.x, a.y - at.y) < 1.4) ||
            hedges.some(
                (b) => Math.abs(a.x - b.x) < 1.7 && Math.abs(a.y - b.y) < 1.2,
            ),
    );
};

/** How a street does when it is played, or nothing if nobody could win it. */
export function* judge(street: Street) {
    if (crowded(street)) return undefined;
    const spec = rules(street);
    const fields = yield* watch(spec);
    if (!fields) return undefined;
    const goals = goalsOf(street);
    const room = yield* ease(fields, goals);
    if (room === 0) return undefined;
    return { ease: room, blind: luck(fields[0], goals), fields };
}

/** Plays a street by the real rules, as a last word, and once more for its heart. */
function* proven(street: Street, fields: Parameters<typeof plan>[1]) {
    const spec = rules(street);
    for (const heart of street.heart ? [false, true] : [false]) {
        const found = yield* plan(street, fields, heart);
        // A heart that nobody can bring home would be a lie.
        if (!found) return false;
        const player = runner(street, {}, found);
        const sim = createSimulation(spec);
        let now = sim.snapshot();
        while (now.status === 'running' && now.tick < 400) {
            if (now.tick % 16 === 0) yield;
            now = sim.step(player(now, sim.order, sim.can));
        }
        const tries = spec.counters.tries + Number(heart);
        if (now.status !== 'won' || now.counters.tries < tries) return false;
    }
    return true;
}

/** Finds the street of a level. The same seed always gives the same one. */
function* think(level: number, seed: number): Slowly<Street> {
    const found: { street: Street; miss: number }[] = [];
    for (let n = 0; ; n++) {
        // Should nothing work, which hasn't happened, an easier level surely does.
        const like = Math.max(1, level - Math.max(0, n - 3 * DRAFTS));
        const street = draft(like, randomFrom(seed, 'street', level, n));
        const about = yield* judge(street);
        if (about) {
            const miss =
                Math.abs(about.ease - easy(level)) +
                2 * Math.max(0, about.blind - blind(level));
            if (
                found.every((other) => miss < other.miss) &&
                (yield* proven(street, about.fields))
            )
                found.unshift({ street, miss });
        }
        // Near enough, or as near as it gets. A phone has better things to do.
        if (found[0] && (found[0].miss < 0.08 || n >= DRAFTS - 1))
            return found[0].street;
        yield;
    }
}

/** Milliseconds at a time that a page may think ahead, so that no frame waits long for it. */
const SLICE = 3;
/** The street that is being thought up, and the street itself once it is there. */
let ahead:
    | { level: number; seed: number; work: Slowly<Street>; street?: Street }
    | undefined;

/** Thinks up a street a little at a time, while another one is played. */
function thinkAhead(level: number, seed: number) {
    const mine = { level, seed, work: think(level, seed) };
    ahead = mine;
    const go = () => {
        if (ahead !== mine || ahead.street) return;
        const until = performance.now() + SLICE;
        while (performance.now() < until) {
            const { done, value } = mine.work.next();
            if (!done) continue;
            ahead.street = value;
            return;
        }
        setTimeout(go, 16);
    };
    // Not in the first moments, which are the busiest.
    setTimeout(go, 700);
}

/** The street of a level. The same level and seed always give the same one. */
export function streetFor(level: number, seed: number): Street {
    const mine =
        ahead?.level === level && ahead.seed === seed ? ahead : undefined;
    const street = mine?.street ?? atOnce(mine?.work ?? think(level, seed));
    if (typeof document !== 'undefined') thinkAhead(level + 1, seed + 1);
    made.unshift(street);
    made.length = Math.min(made.length, 20);
    return street;
}

/** The last streets that were asked for, the newest first. */
const made: Street[] = [];
/** The street that a bot sees at the start of a level, because rules don't say how they were made. */
export const streetOf = ({ entities }: GameSnapshot) => {
    const x = (wanted: string) =>
        entities.find(({ kind }) => kind === wanted)?.at.x;
    return made.find(
        ({ door, start }) => door === x('shut') && start === x('step'),
    );
};

export const levels: Levels = {
    carries: ['homes', 'tries'],
    score: 'homes',
    spec: ({ level, seed, carried }) =>
        rulesFor(streetFor(level, seed), carried),
};
