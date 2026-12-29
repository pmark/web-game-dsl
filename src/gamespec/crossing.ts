/**
 * Proves that something can be crossed in time, and says how easy that is. For a game
 * where everything that moves comes round again after a while, so that a player can
 * watch first and then make a dash for it.
 *
 * It plays the rules once with nobody moving, and notes where the danger is in every tick
 * of the loop. Then it lets a runner spread out from the start in all directions at once,
 * a row of cells in each number and one bit for each cell, and sees when any of them has
 * made every stop and is at the end. That takes milliseconds.
 */
import type { Slowly } from './levelMaker.js';
import { coreOf } from './shape.js';
import { type GameSnapshot, createSimulation } from './simulation.js';
import type { GameSpec, Point } from './spec.js';

type Rows = Uint32Array;
type Shape = Pick<GameSnapshot['entities'][number], 'at' | 'radius' | 'box'>;

/**
 * A place that counts as reached from a little way off.
 *
 * @plain
 */
export type Goal = Readonly<{
    /** Arena units from the left. */
    x: number;
    /** Arena units from the top. */
    y: number;
    /** How near the runner's middle has to come. */
    within: number;
}>;

/**
 * Where a crossing goes.
 *
 * @plain
 */
export type Crossing = Readonly<{
    /** Where the runner waits for the right moment. */
    start: Point;
    /** Places to touch on the way, in any order. Each one more doubles the work, so four are plenty. */
    stops?: readonly Goal[];
    /** Where it has to be after all the stops. */
    end: Goal;
}>;

/**
 * Where nobody can walk, and where the danger is. Each number is a row of cells, with one bit for each cell.
 *
 * @plain
 */
export type Field = Readonly<{
    /** What stands still. */
    walls: Uint32Array;
    /** The danger in each tick of the loop. */
    hot: readonly Uint32Array[];
}>;

/**
 * A way across, and when to take it.
 *
 * @plain
 */
export type Dash = Readonly<{
    /** Where to be in each tick after leaving. */
    way: readonly Point[];
    /** The tick of the loop at which to leave. */
    leaves: number;
}>;

/**
 * What a crossing is like in one game.
 *
 * @plain
 */
export type CrossingOptions = Readonly<{
    /** As in the rules. */
    arena: Readonly<{
        /** Arena units across. */
        width: number;
        /** Arena units down. */
        height: number;
    }>;
    /** Whoever crosses. */
    runner: Readonly<{
        /** Its radius in the rules. */
        radius: number;
        /** Arena units per tick. */
        speed: number;
    }>;
    /** Ticks after which everything comes round again. */
    loop: number;
    /** The most ticks that a crossing may take. Leave out what a person needs to spare. */
    ticks: number;
    /** The tag of whatever ends a crossing. */
    hot: string;
    /** The tag of whatever stands still and is in the way. */
    solid: string;
    /**
     * How much farther than a touch a way can stay from danger, in arena units, from the
     * least that is fair to the most that matters. The more of these work, the easier it is,
     * because someone can then be late or stray a little.
     */
    rooms: readonly number[];
    /** Whether an entity counts as danger where it is now. Leave out those that hide, such as in a tunnel. */
    seen?: (at: Point) => boolean;
}>;

/** One bit is left for the wall at the side. */
const MOST_ACROSS = 30;
/** Ticks of the loop between two moments to leave that are tried, as a part of it. */
const TRIED = 15;

/**
 * Finds out whether and how easily a runner can get from one place to another past
 * things that move, for the `judge` of a [createLevelMaker](#createlevelmaker). It needs
 * rules in which everything that is `hot` repeats every `loop` ticks, whatever the runner does.
 *
 * The arena becomes at most 30 cells across, and only the middle of each is looked at. In a wide arena
 * with small things in it, let a bot play the plan as well, as `proven`.
 *
 * `watch` the rules first. Its fields, one for each of `rooms`, go into everything else.
 *
 * @ideas prove that a level can be won; crossing a road; plan a dash; a bot that finds the way past moving things
 */
export function createCrossing({
    arena,
    runner,
    loop: LOOP,
    ticks: TICKS,
    hot: hotTag,
    solid: solidTag,
    rooms: ROOMS,
    seen: inSight = () => true,
}: CrossingOptions) {
    const { width: WIDTH, height: HEIGHT } = arena;
    const CELL = Math.max(WIDTH / MOST_ACROSS, runner.radius);
    const ACROSS = Math.ceil(WIDTH / CELL);
    const DOWN = Math.ceil(HEIGHT / CELL);
    /** Ticks to cross into the next cell, and into one at a corner. The runner is a little faster. */
    const BESIDE = Math.ceil(CELL / runner.speed);
    const CORNER = Math.ceil((CELL * Math.SQRT2) / runner.speed);
    const EVERY = Math.max(1, Math.round(LOOP / TRIED));
    const tried = Math.ceil(LOOP / EVERY);
    const middle = (cell: number) => (cell + 0.5) * CELL;
    const cellOf = (at: number) => Math.floor(at / CELL);

    /**
     * Marks every cell where the runner's middle would be nearer than a room to touching
     * it, in the rows of that room. The rooms go from the least to the most.
     */
    function mark(
        all: readonly Rows[],
        { at, radius, box }: Shape,
        rooms: readonly number[],
    ) {
        const touch = radius + runner.radius;
        const most = touch + rooms[rooms.length - 1];
        const core = coreOf(box, radius) ?? { x: 0, y: 0 };
        const left = Math.max(0, cellOf(at.x - core.x - most));
        const right = Math.min(ACROSS - 1, cellOf(at.x + core.x + most));
        const bottom = Math.min(DOWN - 1, cellOf(at.y + core.y + most));
        for (
            let y = Math.max(0, cellOf(at.y - core.y - most));
            y <= bottom;
            y++
        ) {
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
        mark([rows], { at, radius: 0 }, [reach - runner.radius]);
        return rows;
    }

    /**
     * Watches the rules for a loop, and gives a field for each of `ROOMS`. Gives nothing
     * if it doesn't come round the same.
     */
    function* watch(spec: GameSpec): Slowly<Field[] | undefined> {
        const tagged = (tag: string) =>
            new Set(
                spec.kinds
                    .filter(({ tags }) => tags?.includes(tag))
                    .map(({ id }) => id),
            );
        const hotKinds = tagged(hotTag);
        const solid = tagged(solidTag);
        const sim = createSimulation(spec);
        // Bits past the last cell count as walls, so that nobody leaves on that side.
        const walls = new Uint32Array(DOWN).fill(~0 << ACROSS);
        for (let y = 0; y < DOWN; y++)
            for (let x = 0; x < ACROSS; x++)
                if (
                    Math.min(middle(x), WIDTH - middle(x)) < runner.radius ||
                    Math.min(middle(y), HEIGHT - middle(y)) < runner.radius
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
                // Not where they hide, because they may start or leave a little apart there.
                .filter(({ at }) => inSight(at))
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

    const stopsOf = ({ stops = [] }: Crossing) =>
        stops.map((at) => around(at, at.within));

    /**
     * Spreads out from the start for `TICKS`, leaving at tick `leaves` of the loop.
     * Gives every cell that could be reached by then in each tick, for each set of stops
     * made so far, or nothing if the end was never reached.
     */
    function spread({ walls, hot }: Field, goals: Crossing, leaves: number) {
        const sets = 1 << stopsOf(goals).length;
        const stops = stopsOf(goals);
        const door = around(goals.end, goals.end.within);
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
            if (now[sets - 1].some((row, y) => (row & door[y]) !== 0))
                return seen;
        }
        return undefined;
    }

    /** What `measure` found, because a plan asks the same as the ease before it. */
    const known = new WeakMap<Field, Map<string, readonly number[]>>();
    /** How many of the fields let someone across, for each moment to leave that is tried. */
    function* measure(
        fields: readonly Field[],
        goals: Crossing,
    ): Slowly<readonly number[]> {
        const kept = known.get(fields[0]) ?? new Map();
        known.set(fields[0], kept);
        const key = JSON.stringify(goals);
        const before = kept.get(key);
        if (before) return before;
        const rooms: number[] = [];
        for (let leaves = 0; leaves < LOOP; leaves += EVERY) {
            // What works with much room also works with less, so halve what is left.
            let [works, fails] = [-1, fields.length];
            while (fails - works > 1) {
                const room = (works + fails) >> 1;
                if (spread(fields[room], goals, leaves)) works = room;
                else fails = room;
                yield;
            }
            rooms.push(works + 1);
        }
        kept.set(key, rooms);
        return rooms;
    }

    /** How much room there is to get across, from 0 for never to 1 for the most whenever one leaves. */
    function* ease(fields: readonly Field[], goals: Crossing): Slowly<number> {
        const rooms = yield* measure(fields, goals);
        const sum = rooms.reduce((all, room) => all + room / fields.length, 0);
        return sum / tried;
    }

    /** Whether walking the shortest way without looking gets across, for each moment to leave. */
    function luck(field: Field, goals: Crossing): number {
        const calm = {
            ...field,
            hot: field.hot.map(() => new Uint32Array(DOWN)),
        };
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
        return safe / tried;
    }

    /** The way across for someone who leaves then: where to be in each tick. */
    function trace(
        field: Field,
        goals: Crossing,
        leaves: number,
    ): Point[] | undefined {
        const seen = spread(field, goals, leaves);
        if (!seen) return undefined;
        const door = around(goals.end, goals.end.within);
        const stops = stopsOf(goals);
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

    /** Works out the way with the widest berth that still gets across, as a careful person would. */
    function* plan(
        fields: readonly Field[],
        goals: Crossing,
    ): Slowly<Dash | undefined> {
        const rooms = yield* measure(fields, goals);
        const most = Math.max(...rooms);
        if (most === 0) return undefined;
        const field = fields[most - 1];
        const open = rooms.map((room) => room === most);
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
        // The start is a better place to wait than the way.
        const [{ x, y }] = way;
        const moves = way.findIndex((at) => at.x !== x || at.y !== y);
        const still = Math.max(0, moves - 1);
        return { way: way.slice(still), leaves: leaves + still };
    }

    return { watch, ease, luck, trace, plan };
}
