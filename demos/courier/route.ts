/**
 * Proves that a street can be crossed, and says how hard it is.
 *
 * It plays the street once with nobody moving, and notes where the danger is in
 * every tick of the loop. Then it lets a courier spread out from the doorstep in
 * all directions at once, a row of cells in each number and one bit for each cell,
 * and sees when any of them has every parcel and is at the letterbox.
 */
import { randomFrom } from '../../src/gamespec/random';
import { coreOf } from '../../src/gamespec/shape';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import {
    COURIER,
    DOOR_Y,
    HEIGHT,
    LOOP,
    SECONDS,
    START_Y,
    type Street,
    TICKS_PER_SECOND,
    WIDTH,
    rules,
} from './spec';

const CELL = 0.5;
const ACROSS = WIDTH / CELL;
const DOWN = HEIGHT / CELL;
/** Ticks to cross into the next cell, and into one at a corner. The courier is a little faster. */
const BESIDE = 2;
const CORNER = 3;
/** Someone has to be able to do it with this much time to spare. */
const SPARE = 0.6;
const TICKS = Math.round((SECONDS - SPARE) * TICKS_PER_SECOND);
/**
 * How much farther than a touch a route can stay from danger, in arena units. Every
 * street has a route with the least. The more that also work with more room, the
 * easier it is, because someone can then be late or stray a little.
 */
export const ROOMS = [0.3, 0.6, 0.9, 1.2] as const;

type Rows = Uint32Array;
const middle = (cell: number) => (cell + 0.5) * CELL;
const cellOf = (at: number) => Math.floor(at / CELL);

type Shape = Pick<GameSnapshot['entities'][number], 'at' | 'radius' | 'box'>;
/**
 * Marks every cell where the courier's middle would be nearer than a room to touching
 * it, in the rows of that room. The rooms go from the least to the most.
 */
function mark(
    all: readonly Rows[],
    { at, radius, box }: Shape,
    rooms: readonly number[],
) {
    const touch = radius + COURIER.radius;
    const most = touch + rooms[rooms.length - 1];
    const core = coreOf(box, radius) ?? { x: 0, y: 0 };
    const left = Math.max(0, cellOf(at.x - core.x - most));
    const right = Math.min(ACROSS - 1, cellOf(at.x + core.x + most));
    const bottom = Math.min(DOWN - 1, cellOf(at.y + core.y + most));
    for (let y = Math.max(0, cellOf(at.y - core.y - most)); y <= bottom; y++) {
        const down = Math.max(0, Math.abs(middle(y) - at.y) - core.y);
        for (let x = left; x <= right; x++) {
            const over = Math.max(0, Math.abs(middle(x) - at.x) - core.x);
            const gap = Math.sqrt(over * over + down * down) - touch;
            for (let i = rooms.length - 1; i >= 0 && gap < rooms[i]; i--)
                all[i][y] |= 1 << x;
        }
    }
}
function around(at: Point, reach: number): Rows {
    const rows = new Uint32Array(DOWN);
    mark([rows], { at, radius: 0 }, [reach - COURIER.radius]);
    return rows;
}

/** Where nobody can walk, and where the danger is in each tick of the loop. */
type Field = Readonly<{ walls: Rows; hot: readonly Rows[] }>;

/** Work that pauses now and then, so that a page can do it a little at a time. */
export type Slowly<T> = Generator<void, T, void>;
/** Does all of it at once. */
export function atOnce<T>(work: Slowly<T>): T {
    for (;;) {
        const { done, value } = work.next();
        if (done) return value as T;
    }
}

/**
 * Watches a street for a loop, and gives a field for each of `ROOMS`. Gives nothing
 * if it doesn't come round the same.
 */
export function* watch(spec: GameSpec): Slowly<Field[] | undefined> {
    const tagged = (tag: string) =>
        new Set(
            spec.kinds
                .filter(({ tags }) => tags?.includes(tag))
                .map(({ id }) => id),
        );
    const hotKinds = tagged('hot');
    const solid = tagged('solid');
    const sim = createSimulation(spec);
    // Bits past the last cell count as walls, so that nobody leaves on that side.
    const walls = new Uint32Array(DOWN).fill(~0 << ACROSS);
    for (let y = 0; y < DOWN; y++)
        for (let x = 0; x < ACROSS; x++)
            if (
                Math.min(middle(x), WIDTH - middle(x)) < COURIER.radius ||
                Math.min(middle(y), HEIGHT - middle(y)) < COURIER.radius
            )
                walls[y] |= 1 << x;
    for (const entity of sim.snapshot().entities)
        if (solid.has(entity.kind)) mark([walls], entity, [0.02]);
    const early: string[][] = [];
    const hot = ROOMS.map((): Rows[] => []);
    for (let tick = 0; tick < 2 * LOOP; tick++) {
        if (tick % 16 === 0) yield;
        const danger = sim
            .snapshot()
            .entities.filter(({ kind }) => hotKinds.has(kind));
        const here = danger
            // Not in the arches, where a ride may start or leave a little apart.
            .filter(({ at }) => at.x > 2 && at.x < WIDTH - 2)
            .map(({ kind, at }) =>
                [kind, Math.round(at.x * 10), Math.round(at.y * 10)].join(),
            );
        if (tick < LOOP) early.push(here);
        else {
            // Whatever is there in the first loop comes back in each one after it.
            const again = new Set(here);
            if (!early[tick - LOOP].every((one) => again.has(one)))
                return undefined;
            const rows = ROOMS.map(() => new Uint32Array(DOWN));
            for (const entity of danger) mark(rows, entity, ROOMS);
            rows.forEach((one, i) => hot[i].push(one));
        }
        sim.step();
    }
    return hot.map((rows) => ({ walls, hot: rows }));
}

/** What a dash has to touch before the letterbox. */
type Goals = Readonly<{ start: Point; door: Point; stops: readonly Point[] }>;
export const goalsOf = (street: Street, heart = false): Goals => ({
    start: { x: street.start, y: START_Y },
    door: { x: street.door, y: DOOR_Y },
    stops: [
        ...street.parcels,
        ...(heart && street.heart ? [street.heart] : []),
    ],
});

/**
 * Spreads out from the doorstep for `TICKS`, leaving at tick `leaves` of the loop.
 * Gives every cell that could be reached by then in each tick, for each set of stops
 * made so far, or nothing if the letterbox was never reached.
 */
function spread({ walls, hot }: Field, goals: Goals, leaves: number) {
    const sets = 1 << goals.stops.length;
    const stops = goals.stops.map((at) => around(at, 0.8));
    const door = around(goals.door, 1);
    const [startX, startY] = [cellOf(goals.start.x), cellOf(goals.start.y)];
    const none = new Uint32Array(DOWN);
    const made = [true];
    const seen: Rows[][] = [];
    for (let tick = 0; tick <= TICKS; tick++) {
        const danger = hot[(leaves + tick) % LOOP];
        const now: Rows[] = [];
        for (let set = 0; set < sets; set++) {
            const rows = new Uint32Array(DOWN);
            if (tick === 0 && set === 0) rows[startY] = 1 << startX;
            // Nobody has made this many stops yet.
            if (tick > 0 && !made[set]) {
                now.push(rows);
                continue;
            }
            const stay = tick < 1 ? none : seen[tick - 1][set];
            const near = tick < BESIDE ? none : seen[tick - BESIDE][set];
            const far = tick < CORNER ? none : seen[tick - CORNER][set];
            // The first and the last row are walls, so there is always one to each side.
            for (let y = 1; y < DOWN - 1; y++) {
                const beside = near[y];
                const up = far[y - 1] | far[y + 1];
                const all =
                    rows[y] |
                    stay[y] |
                    (beside << 1) |
                    (beside >>> 1) |
                    near[y - 1] |
                    near[y + 1] |
                    (up << 1) |
                    (up >>> 1);
                if (all) rows[y] = all & ~(walls[y] | danger[y]);
            }
            now.push(rows);
        }
        // Whoever is at a stop has made it.
        for (let set = 0; set < sets; set++)
            for (const [i, stop] of stops.entries())
                if (made[set] && !(set & (1 << i)))
                    for (let y = 0; y < DOWN; y++) {
                        const there = now[set][y] & stop[y];
                        if (!there) continue;
                        now[set | (1 << i)][y] |= there;
                        made[set | (1 << i)] = true;
                    }
        seen.push(now);
        if (now[sets - 1].some((row, y) => (row & door[y]) !== 0)) return seen;
    }
    return undefined;
}

/** Ticks of the loop between two moments to leave that are tried. */
const EVERY = 8;
/** When in the loop someone who leaves can get home, a yes or a no for each moment tried. */
export function* moments(field: Field, goals: Goals): Slowly<boolean[]> {
    const works: boolean[] = [];
    for (let leaves = 0; leaves < LOOP; leaves += EVERY) {
        works.push(spread(field, goals, leaves) !== undefined);
        yield;
    }
    return works;
}

/** How much room there is to get home, from 0 for never to 1 for the most whenever one leaves. */
export function* ease(fields: readonly Field[], goals: Goals): Slowly<number> {
    let sum = 0;
    for (let leaves = 0; leaves < LOOP; leaves += EVERY) {
        // What works with much room also works with less, so halve what is left.
        let [works, fails] = [-1, fields.length];
        while (fails - works > 1) {
            const room = (works + fails) >> 1;
            if (spread(fields[room], goals, leaves)) works = room;
            else fails = room;
            yield;
        }
        sum += (works + 1) / fields.length;
    }
    return (sum * EVERY) / LOOP;
}

/** Whether walking the shortest way without looking gets home, for each moment to leave. */
export function luck(field: Field, goals: Goals): number {
    const calm = { ...field, hot: field.hot.map(() => new Uint32Array(DOWN)) };
    const way = trace(calm, goals, 0);
    if (!way) return 0;
    let safe = 0;
    for (let leaves = 0; leaves < LOOP; leaves += EVERY)
        if (
            way.every(({ x, y }, tick) => {
                const rows = field.hot[(leaves + tick) % LOOP];
                return !(rows[cellOf(y)] & (1 << cellOf(x)));
            })
        )
            safe++;
    return (safe * EVERY) / LOOP;
}

/** The way home for someone who leaves then: where to be in each tick. */
export function trace(
    field: Field,
    goals: Goals,
    leaves: number,
): Point[] | undefined {
    const seen = spread(field, goals, leaves);
    if (!seen) return undefined;
    const door = around(goals.door, 1);
    const stops = goals.stops.map((at) => around(at, 0.8));
    let tick = seen.length - 1;
    let set = (1 << stops.length) - 1;
    const has = (t: number, s: number, x: number, y: number) =>
        x >= 0 &&
        x < ACROSS &&
        y >= 0 &&
        y < DOWN &&
        ((seen[t]?.[s][y] ?? 0) & (1 << x)) !== 0;
    let y = seen[tick][set].findIndex((row, i) => (row & door[i]) !== 0);
    let x = 31 - Math.clz32(seen[tick][set][y] & door[y]);
    const way: Point[] = [];
    const put = (t: number, px: number, py: number) => {
        way[t] = { x: px, y: py };
    };
    put(tick, middle(x), middle(y));
    while (tick > 0) {
        // Back to before a stop as soon as could be.
        const made = stops.findIndex(
            (stop, i) =>
                set & (1 << i) &&
                stop[y] & (1 << x) &&
                has(tick, set & ~(1 << i), x, y),
        );
        if (made >= 0) {
            set &= ~(1 << made);
            continue;
        }
        const from = [
            ...[-1, 0, 1].flatMap((dy) =>
                [-1, 0, 1].map((dx) => ({
                    dx,
                    dy,
                    ticks: dx && dy ? CORNER : dx || dy ? BESIDE : 1,
                })),
            ),
        ]
            // Moving late is as good as waiting late, and it looks livelier to move first.
            .sort((a, b) => a.ticks - b.ticks)
            .find(({ dx, dy, ticks }) =>
                has(tick - ticks, set, x + dx, y + dy),
            );
        if (!from) return undefined;
        for (let i = 1; i <= from.ticks; i++)
            put(
                tick - i,
                middle(x) + (from.dx * CELL * i) / from.ticks,
                middle(y) + (from.dy * CELL * i) / from.ticks,
            );
        x += from.dx;
        y += from.dy;
        tick -= from.ticks;
    }
    return way;
}

/** A way home, and the tick of the loop at which to leave the doorstep for it. */
type Plan = Readonly<{ way: readonly Point[]; leaves: number }>;

/** Works out the way with the widest berth that still gets home, as a careful person would. */
export function* plan(
    street: Street,
    fields: readonly Field[],
    heart = false,
): Slowly<Plan | undefined> {
    const goals = goalsOf(street, heart);
    for (const field of [...fields].reverse()) {
        const open = yield* moments(field, goals);
        if (!open.includes(true)) continue;
        // The middle of the longest time in which leaving works.
        let best = { at: 0, long: -1 };
        for (let i = 0; i < open.length; i++) {
            let long = 0;
            while (long < open.length && open[(i + long) % open.length]) long++;
            if (long > best.long) best = { at: i + (long - 1) / 2, long };
        }
        const leaves = (Math.floor(best.at) * EVERY) % LOOP;
        const way = trace(field, goals, leaves);
        if (!way) return undefined;
        // The doorstep is a better place to wait than the way.
        const [{ x, y }] = way;
        const moves = way.findIndex((at) => at.x !== x || at.y !== y);
        const still = Math.max(0, moves - 1);
        return { way: way.slice(still), leaves: leaves + still };
    }
    return undefined;
}

/**
 * Looks first, then dashes along its plan. `late` is how many ticks off its start is,
 * `sloppy` how far its steps stray, and with `greedy` it goes for the heart.
 */
export function runner(
    street: Street,
    {
        late = () => 0,
        sloppy = 0,
        greedy = false,
        seed = 1,
    }: Readonly<{
        late?: () => number;
        sloppy?: number;
        greedy?: boolean;
        seed?: number;
    }> = {},
    known?: Plan,
): Player {
    const random = randomFrom(seed, 'steps');
    const work = () => {
        const fields = atOnce(watch(rules(street))) ?? [];
        const best = greedy ? atOnce(plan(street, fields, true)) : undefined;
        return best ?? atOnce(plan(street, fields));
    };
    const { way = [], leaves = 0 } = known ?? work() ?? {};
    /** The tick of the next dash, once it is settled. */
    let next: number | undefined;
    let stray = { x: 0, y: 0 };
    return ({ tick, state, entities }) => {
        const me = entities.find(({ kind }) => kind === 'courier')?.at;
        if (!me || way.length === 0 || state === 'oops') {
            next = undefined;
            return undefined;
        }
        if (next === undefined) {
            // A look of a second, and then the next good moment.
            const from = tick + TICKS_PER_SECOND;
            next = from + ((((leaves - from) % LOOP) + LOOP) % LOOP);
            next = Math.max(tick, next + Math.round(late()));
        }
        if (tick < next) return me;
        const step = tick - next;
        if (step % 6 === 0)
            stray = {
                x: (random.next() - 0.5) * 2 * sloppy,
                y: (random.next() - 0.5) * 2 * sloppy,
            };
        const to = way[Math.min(way.length - 1, step + 1)];
        const last = step >= way.length - 6;
        return last ? to : { x: to.x + stray.x, y: to.y + stray.y };
    };
}
