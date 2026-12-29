/**
 * Thinks up a street for any level, for ever. It draws several from the level's
 * number, throws out those that can't be won, and keeps the one that is as hard as
 * the level should be. Nobody picks or checks them by hand.
 */
import type { Levels } from '../../src/gamespec/arcade';
import type { Field } from '../../src/gamespec/crossing';
import {
    type Recipe,
    createLevelMaker,
    easeCurve,
} from '../../src/gamespec/levelMaker';
import type { randomFrom } from '../../src/gamespec/random';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { ease, goalsOf, luck, runner, watch, wayHome } from './route';
import {
    BEAM,
    COURIER,
    LANES,
    LONG,
    LOOP,
    type Ride,
    type Street,
    WHEELS,
    WIDTH,
    rules,
    rulesFor,
} from './spec';
import { DISTRICT, TOUR, districtOf } from './tour';

/** What a street is put together from, while it is being drawn. */
type Drawing = {
    -readonly [Part in
        | 'lanes'
        | 'wheels'
        | 'rollers'
        | 'vents'
        | 'beams'
        | 'hedges'
        | 'parcels']: Street[Part][number][];
};
type Piece = Readonly<{
    /** How much of the street it takes, from one pavement to the next. */
    deep: number;
    draw: (to: Drawing, y: number, random: Luck, how: How) => void;
}>;
/** What a piece may want to know about its street. */
type How = Readonly<{ level: number; twists: readonly string[] }>;

/** The street lies between the letterbox and the doorstep. */
const TOP = 3.6;
const BOTTOM = 17.5;

/** Falls all the way to level 100, and each district starts a little easier than the last one ended. */
const eases = easeCurve({ from: 0.9, to: 0.1, chapter: DISTRICT });
/** Anything harder can be won, but only in a blink that comes round every four seconds. */
const LEAST = 0.06;
/** How often walking straight ahead without looking may work. */
const blind = (level: number) => Math.max(0.08, 0.7 * 0.8 ** (level - 1));

type Luck = ReturnType<typeof randomFrom>;
const between = (random: Luck, low: number, high: number) =>
    low + random.next() * (high - low);
const flip = (random: Luck) => random.next() < 0.5;

/** Hedges from one side to the other, but for the gaps. */
const HEDGES = 8;
function row(to: Drawing, y: number, gaps: readonly number[]) {
    for (let n = 0; n < HEDGES; n++)
        if (!gaps.includes(n)) to.hedges.push({ x: hedgeX(n), y });
}
const hedgeX = (n: number) => 0.96 + n * 1.868;
const any = (random: Luck, count: number) => Math.floor(random.next() * count);

/** Grates side by side. `wave` is how many ticks each comes after the one before. */
function grates(to: Drawing, y: number, start: number, wave: number) {
    for (let n = 0; n < 5; n++)
        to.vents.push({
            at: { x: 1.7 + n * 2.9, y },
            hiss: Math.floor((start + n * wave + 2 * LOOP) % LOOP),
        });
}
/** Wires side by side, all the way across. */
function wires(to: Drawing, y: number, start: number, wave: number) {
    for (let n = 0; n < 3; n++)
        to.beams.push({
            at: { x: WIDTH / 2 + (n - 1) * BEAM, y },
            hiss: Math.floor((start + n * wave + 2 * LOOP) % LOOP),
        });
}

const PACE: Readonly<Record<Ride, number>> = {
    scooter: 0.17,
    car: 0.12,
    truck: 0.09,
    train: 0.17,
};
const oneWay = ({ twists }: How) =>
    twists.includes('oneway') || twists.includes('wave');

/** A lane of single rides. */
const road =
    (ride: Ride): Piece['draw'] =>
    (to, y, random, how) => {
        const { level, twists } = how;
        const first = to.lanes[0];
        if (first && twists.includes('wave')) {
            // As the one before it, but as much later as a courier takes to get here.
            const later = Math.round((first.y - y) / COURIER.speed);
            const leaves = first.leaves.map((tick) => (tick + later) % LOOP);
            to.lanes.push({
                ...first,
                y,
                leaves: leaves.map((t) => (t + LOOP) % LOOP),
            });
            return;
        }
        const quick = Math.min(1, level / 50);
        const rush = twists.includes('rush') ? 1.35 : 1;
        const jam = twists.includes('jam');
        const speed =
            PACE[ride] *
            between(random, 0.85, 1.15) *
            (1 + 0.45 * quick) *
            (jam ? 0.6 : rush);
        // Spaced by the clock and then nudged, so that some gaps are wider than others.
        const count = jam
            ? 5
            : Math.min(5, 2 + Math.floor(random.next() * (1.6 + level / 18)));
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
        to.lanes.push({
            y,
            ride,
            speed: speed * wayOf(to, random, how),
            leaves,
        });
    };
/** 1 to the right or -1 to the left. */
function wayOf(to: Drawing, random: Luck, how: How) {
    const first = to.lanes[0];
    const same = first && oneWay(how);
    return same ? Math.sign(first.speed) : flip(random) ? 1 : -1;
}
/** Wagons that follow each other, and then a while of nothing. */
const track =
    (speed: number, wagons: number): Piece['draw'] =>
    (to, y, random, how) => {
        const apart = Math.ceil((2 * LONG.train + 0.1) / speed);
        const start = any(random, LOOP);
        to.lanes.push({
            y,
            ride: 'train',
            speed: speed * wayOf(to, random, how),
            leaves: Array.from(
                { length: wagons },
                (_, i) => (start + i * apart) % LOOP,
            ),
        });
    };
/** Something that turns about a hub. */
const turning =
    (
        whole: boolean,
        arms: number,
        period: number,
        prize = false,
    ): Piece['draw'] =>
    (to, y, random, { level }) => {
        const at = { x: between(random, 4.2, WIDTH - 4.2), y };
        to.wheels.push({
            at,
            whole,
            arms,
            period: flip(random) ? period : -period,
        });
        if (!prize) return;
        const way = random.next() * 2 * Math.PI;
        to.parcels.push({
            x: at.x + 1.5 * Math.cos(way),
            y: at.y + 1.5 * Math.sin(way),
        });
    };
/** A boulder from side to side. */
const boulder = (to: Drawing, y: number, half: boolean, level: number) =>
    to.rollers.push({
        from: { x: 0.6, y },
        to: { x: WIDTH - 0.6, y },
        half,
        big: true,
        quick: level > 50,
    });

const PIECES: Readonly<Record<string, Piece>> = {
    car: { deep: 2, draw: road('car') },
    scooter: { deep: 2, draw: road('scooter') },
    truck: { deep: 2, draw: road('truck') },
    train: { deep: 2, draw: track(PACE.train, 5) },
    express: { deep: 2, draw: track(0.32, 9) },
    /** A ball between two stones, or two of them side by side. */
    roll: {
        deep: 1.9,
        draw(to, y, random, { level }) {
            const cut = between(random, 6, 9);
            for (const [from, end] of level > 5 && flip(random)
                ? [
                      [0.6, cut - 0.6],
                      [cut + 0.6, WIDTH - 0.6],
                  ]
                : [[0.6, WIDTH - 0.6]])
                to.rollers.push({
                    from: { x: from, y },
                    to: { x: end, y },
                    half: flip(random),
                    quick: level > 50,
                });
        },
    },
    boulder: {
        deep: 3,
        draw: (to, y, random, { level }) => boulder(to, y, flip(random), level),
    },
    /** Two of them that pass each other. */
    stampede: {
        deep: 5.6,
        draw(to, y, random, { level }) {
            const half = flip(random);
            boulder(to, y - 1.35, half, level);
            boulder(to, y + 1.35, !half, level);
        },
    },
    /** Balls that roll up and down the street. */
    bowl: {
        deep: 8,
        draw(to, y, random) {
            const count = random.pick([4, 5]);
            const shift = between(random, -0.4, 0.4);
            const turn = flip(random);
            for (let n = 0; n < count; n++) {
                const x = WIDTH / 2 + shift + (n - (count - 1) / 2) * 2.9;
                to.rollers.push({
                    from: { x, y: y - 3.4 },
                    to: { x, y: y + 3.4 },
                    half: (n % 2 === 0) === turn,
                });
            }
        },
    },
    /** Two balls whose ways cross, or two on each way. */
    cross: {
        deep: 5.6,
        draw(to, y, random, { level }) {
            const [left, right] = [
                between(random, 1, 3),
                between(random, WIDTH - 3, WIDTH - 1),
            ];
            for (const way of [-2.3, 2.3])
                for (const half of level > 50 ? [false, true] : [flip(random)])
                    to.rollers.push({
                        from: { x: left, y: y - way },
                        to: { x: right, y: y + way },
                        half,
                        quick: level > 70,
                    });
        },
    },
    /** Four balls along the sides of a diamond. */
    diamond: {
        deep: 6.4,
        draw(to, y, random) {
            const x = between(random, 6.3, 8.7);
            for (const side of [0.7, WIDTH - 0.7])
                for (const way of [-2.7, 2.7])
                    to.rollers.push({
                        from: { x: side, y },
                        to: { x, y: y + way },
                        half: flip(random),
                        quick: true,
                    });
        },
    },
    vents: {
        deep: 2.4,
        draw: (to, y, random) =>
            grates(
                to,
                y,
                any(random, LOOP),
                random.pick([LOOP / 2, LOOP / 5, LOOP / 3, -LOOP / 5]),
            ),
    },
    /** Every grate at once. */
    geyser: {
        deep: 2.4,
        draw: (to, y, random) => grates(to, y, any(random, LOOP), 0),
    },
    /** Two rows, where one blows while the other rests. */
    minefield: {
        deep: 4.8,
        draw(to, y, random) {
            const start = any(random, LOOP);
            grates(to, y - 1.2, start, LOOP / 2);
            grates(to, y + 1.2, start + LOOP / 2, LOOP / 2);
        },
    },
    /** Wires that spark one after the other. */
    beam: {
        deep: 1.6,
        draw: (to, y, random) =>
            wires(to, y, any(random, LOOP), random.pick([LOOP / 3, -LOOP / 3])),
    },
    /** All of them at once. */
    blackout: {
        deep: 1.6,
        draw: (to, y, random) => wires(to, y, any(random, LOOP), 0),
    },
    hedge: {
        deep: 1.6,
        draw(to, y, random, { level }) {
            const gap = any(random, HEDGES - 1);
            row(to, y, level < 40 ? [gap, (gap + 3) % 7] : [gap]);
        },
    },
    /** Two hedges, with the gaps on one side and then on the other. */
    maze: {
        deep: 3.6,
        draw(to, y, random) {
            const left = any(random, 2) + 1;
            const right = left + 3 + any(random, 2);
            const [a, b] = flip(random) ? [left, right] : [right, left];
            row(to, y - 1.2, [a, a + 1]);
            row(to, y + 1.2, [b, b + 1]);
        },
    },
    /** Two gaps in a hedge, and wires that shut them in turn. */
    portcullis: {
        deep: 1.8,
        draw(to, y, random) {
            const start = any(random, LOOP);
            for (const [i, gap] of [
                1 + any(random, 2),
                5 + any(random, 2),
            ].entries())
                to.beams.push({
                    at: { x: hedgeX(gap), y },
                    hiss: (start + (i * LOOP) / 2) % LOOP,
                });
            row(
                to,
                y,
                to.beams
                    .slice(-2)
                    .map(({ at }) => Math.round((at.x - 0.96) / 1.868)),
            );
        },
    },
    wheel: { deep: 6, draw: turning(true, 2, LOOP) },
    pinwheel: { deep: 6, draw: turning(true, 3, LOOP) },
    whirl: { deep: 6, draw: turning(true, 3, LOOP / 2) },
    ring: { deep: 6, draw: turning(false, 3, LOOP) },
    /** A ring with a parcel inside it. */
    vault: { deep: 6, draw: turning(false, 4, LOOP, true) },
};
const isRoad = (piece: string) =>
    ['car', 'scooter', 'truck', 'train', 'express'].includes(piece);
const isWheel = (piece: string) =>
    ['wheel', 'pinwheel', 'whirl', 'ring', 'vault'].includes(piece);
const TWISTS = ['oneway', 'rush', 'jam', 'wave', 'corner', 'three'];

/** What is on a street: as the tour says, and anything at all after it. */
export function recipeOf(level: number, random: Luck): Recipe {
    const known = TOUR[level - 1];
    if (known) return known;
    const pieces: string[] = [];
    let left = BOTTOM - TOP - 0.7;
    for (let i = 0; i < 16 && pieces.length < 6; i++) {
        const piece = random.pick(Object.keys(PIECES));
        const same = pieces.filter((one) => one === piece).length;
        if (PIECES[piece].deep > left || same > 1) continue;
        if (isRoad(piece) && pieces.filter(isRoad).length >= LANES) continue;
        if (isWheel(piece) && pieces.filter(isWheel).length >= WHEELS) continue;
        pieces.push(piece);
        left -= PIECES[piece].deep;
    }
    const twists = flip(random) ? [random.pick(TWISTS)] : [];
    return { name: `Street ${level}`, parts: pieces, twists };
}

/** One street, which may well be impossible. */
export function draft(level: number, random: Luck): Street {
    const { parts, twists } = recipeOf(level, random);
    const used = parts.reduce((sum, piece) => sum + PIECES[piece].deep, 0);
    // What is left over becomes pavement to wait on.
    const shares = [...parts, 0].map(() => 0.3 + random.next());
    const all = shares.reduce((sum, share) => sum + share, 0);
    const spare = BOTTOM - TOP - used;
    const made: Drawing = {
        lanes: [],
        wheels: [],
        rollers: [],
        vents: [],
        beams: [],
        hedges: [],
        parcels: [],
    };
    /** The middle of each piece. */
    const rows: number[] = [];
    let y = BOTTOM - (shares[0] / all) * spare;
    for (const [i, piece] of parts.entries()) {
        const { deep, draw } = PIECES[piece];
        rows.push(y - deep / 2);
        draw(made, y - deep / 2, random, { level, twists });
        y -= deep + (shares[i + 1] / all) * spare;
    }
    /** Somewhere in the street, off the straight way. */
    const aside = (away: number): Point => ({
        x: flip(random)
            ? between(random, 2.8, 7.5 - away)
            : between(random, 7.5 + away, WIDTH - 2.8),
        y: between(random, TOP + 1, BOTTOM - 0.5),
    });
    /** Right in the way of something that moves. */
    const among = (): Point => {
        const at = made.wheels.length > 0 && random.pick(made.wheels).at;
        if (at && flip(random)) {
            const way = random.next() * 2 * Math.PI;
            return {
                x: at.x + 2.1 * Math.cos(way),
                y: at.y + 2.1 * Math.sin(way),
            };
        }
        return {
            x: between(random, 2.8, WIDTH - 2.8),
            y: random.pick(rows) + between(random, -0.3, 0.3),
        };
    };
    const put = (draw: () => Point) => {
        let at = draw();
        for (let n = 0; n < 12 && !clear(made, at); n++) at = draw();
        return at;
    };
    const count = twists.includes('three')
        ? 3
        : twists.includes('two')
          ? 2
          : level < 2
              ? 0
              : level < 9 || parts.includes('maze')
                  ? 1
                  : random.pick([1, 2, 2]);
    while (made.parcels.length < count)
        made.parcels.push(
            put(() =>
                random.next() < level / 40
                    ? among()
                    : aside(level < 6 ? 1 : 2.5),
            ),
        );
    const middle = level < 3;
    let door = middle ? WIDTH / 2 : between(random, 2.5, WIDTH - 2.5);
    let start = middle ? WIDTH / 2 : between(random, 3.5, WIDTH - 3.5);
    if (twists.includes('corner')) {
        [door, start] = [2.5, WIDTH - 3];
        if (flip(random)) [door, start] = [WIDTH - door, WIDTH - start];
    }
    return {
        ...made,
        // Three parcels are enough to fetch in five seconds.
        heart: level % 4 === 0 && count < 3 ? put(() => aside(3)) : undefined,
        door,
        start,
        district: districtOf(level),
    };
}

/** Whether a parcel can lie there, and be told apart from everything else. */
function clear(
    {
        parcels,
        wheels,
        hedges,
        rollers,
    }: Pick<Street, 'parcels' | 'wheels' | 'hedges' | 'rollers'>,
    { x, y }: Point,
) {
    const near = (at: Point, much: number) =>
        Math.hypot(x - at.x, y - at.y) < much;
    return !(
        parcels.some((at) => near(at, 3)) ||
        wheels.some(({ at }) => near(at, 1.4)) ||
        rollers.some(({ from, to }) => near(from, 1.2) || near(to, 1.2)) ||
        hedges.some(
            (at) => Math.abs(x - at.x) < 1.7 && Math.abs(y - at.y) < 1.2,
        )
    );
}
const crowded = (street: Street) =>
    [...street.parcels, ...(street.heart ? [street.heart] : [])].some(
        (at, i, all) => !clear({ ...street, parcels: all.slice(0, i) }, at),
    );

/** How a street does when it is played, or nothing if nobody could win it. */
export function* judge(street: Street, level: number) {
    if (crowded(street)) return undefined;
    const spec = rules(street);
    const fields = yield* watch(spec);
    if (!fields) return undefined;
    const goals = goalsOf(street);
    const room = yield* ease(fields, goals);
    if (room < LEAST) return undefined;
    const faults = 2 * Math.max(0, luck(fields[0], goals) - blind(level));
    return { ease: room, faults, proof: fields };
}

/** Plays a street by the real rules, as a last word, and once more for its heart. */
function* proven(street: Street, _: number, fields: readonly Field[] = []) {
    const spec = rules(street);
    for (const heart of street.heart ? [false, true] : [false]) {
        const found = yield* wayHome(street, fields, heart);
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

export const maker = createLevelMaker({ draft, judge, proven, eases });

/** The street of a level. The same level and seed always give the same one. */
export function streetFor(level: number, seed: number): Street {
    const street = maker.make(level, seed);
    if (typeof document !== 'undefined') maker.ahead(level + 1, seed + 1);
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
    // Each district is a place to go on from, with three fresh tries.
    camps: { every: DISTRICT, carried: (level) => ({ homes: level - 1 }) },
    name: (level) => TOUR[level - 1]?.name,
    spec: ({ level, seed, carried }) =>
        rulesFor(streetFor(level, seed), carried),
};
