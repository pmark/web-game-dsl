/**
 * The diver's AI. It sees the whole floor and works out the quickest way
 * through every pearl to the hatch, counting what each jet, patch of weed and
 * wall of coral is worth. Then it practices: it dives from a random moment of
 * its best run again and again, with other ideas, and keeps what is quicker.
 */
import { randomFrom } from '../../src/gamespec/random.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { JET, SPEED, WEED_SPEED, game } from './game.js';
import { type Floor, HEIGHT, WIDTH } from './levels.js';

/** The cell the diver steers for on each tick, from the first. */
export type Dive = readonly number[];

/** What makes one attempt different from another. */
type Ideas = Readonly<{
    /** How much worse each cell looks than it is, by its index. */
    dislike: (cell: number) => number;
    /** How close to rock it cuts a corner, in arena units. */
    margin: number;
    /** Ticks it would go around for, to stay away from a jelly or an eel. */
    fear: number;
}>;

const DIAGONAL = Math.SQRT2;
const MOVES = [-1, 0, 1].flatMap((y) =>
    [-1, 0, 1].flatMap((x) => (x || y ? [{ x, y }] : [])),
);
/** The point in the middle of a cell, which is where a dive steers. */
export const middle = (cell: number): Point => ({
    x: (cell % WIDTH) + 0.5,
    y: Math.floor(cell / WIDTH) + 0.5,
});
const cellAt = ({ x, y }: Point) => Math.floor(y) * WIDTH + Math.floor(x);
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** A queue that always gives its smallest cost first. */
function createQueue() {
    const costs: number[] = [];
    const items: number[] = [];
    function swap(a: number, b: number) {
        [costs[a], costs[b]] = [costs[b], costs[a]];
        [items[a], items[b]] = [items[b], items[a]];
    }
    return {
        push(cost: number, item: number) {
            let at = costs.push(cost) - 1;
            items.push(item);
            while (at > 0) {
                const parent = (at - 1) >> 1;
                if (costs[parent] <= costs[at]) break;
                swap(at, parent);
                at = parent;
            }
        },
        pop(): [cost: number, item: number] | undefined {
            if (costs.length === 0) return undefined;
            swap(0, costs.length - 1);
            const cost = costs.pop() as number;
            const item = items.pop() as number;
            for (let at = 0; ; ) {
                let least = at;
                for (const child of [at * 2 + 1, at * 2 + 2])
                    if (child < costs.length && costs[child] < costs[least])
                        least = child;
                if (least === at) return [cost, item];
                swap(at, least);
                at = least;
            }
        },
    };
}

/** What stands in each cell now, and which cells are close to a stinger. */
function chart(snapshot: GameSnapshot) {
    const ground = Array<string>(WIDTH * HEIGHT).fill('');
    const pearls: number[] = [];
    const jets: number[] = [];
    const stingers = new Set<number>();
    let hatch = 0;
    for (const { kind, at } of snapshot.entities) {
        const cell = cellAt(at);
        if (kind === 'pearl') pearls.push(cell);
        else if (kind === 'jet') jets.push(cell);
        else if (kind === 'hatch') hatch = cell;
        else if (kind === 'jelly' || kind === 'eel')
            for (const { x, y } of [...MOVES, { x: 0, y: 0 }])
                stingers.add(cell + y * WIDTH + x);
        else if (['rock', 'coral', 'urchin', 'weed'].includes(kind))
            ground[cell] = kind;
    }
    return { ground, pearls, jets, hatch, stingers };
}
type Chart = ReturnType<typeof chart>;

/**
 * The quickest way from here, as cells. A place in the search is a cell, which
 * pearls and jets are taken, and how many ticks of jet are left.
 */
function plan(
    { ground, pearls, jets, hatch, stingers }: Chart,
    from: number,
    jetLeft: number,
    ideas: Ideas,
): number[] {
    const cells = WIDTH * HEIGHT;
    const levels = JET.ticks + 1;
    const taken = 2 ** (pearls.length + jets.length);
    const all = 2 ** pearls.length - 1;
    const best = new Float64Array(cells * levels * taken).fill(
        Number.POSITIVE_INFINITY,
    );
    const came = new Int32Array(best.length).fill(-1);
    const bit = new Map([...pearls, ...jets].map((cell, i) => [cell, 2 ** i]));
    const refills = new Set(jets);
    const queue = createQueue();
    const first = from + cells * Math.max(0, Math.floor(jetLeft));
    best[first] = 0;
    queue.push(0, first);
    for (let next = queue.pop(); next; next = queue.pop()) {
        const [cost, place] = next;
        if (cost > best[place]) continue;
        const cell = place % cells;
        const left = Math.floor(place / cells) % levels;
        const have = Math.floor(place / cells / levels);
        if (cell === hatch && (have & all) === all) {
            const way: number[] = [];
            for (let at = place; at >= 0; at = came[at]) way.push(at % cells);
            return way.reverse();
        }
        for (const { x, y } of MOVES) {
            const to = cell + y * WIDTH + x;
            const inWay = ground[to];
            if (inWay === 'rock') continue;
            // A diagonal needs both of its corners clear.
            if (x && y && (blocks(ground[cell + x]) || blocks(ground[to - x])))
                continue;
            const speed =
                SPEED *
                (left > 0 ? JET.speed : 1) *
                (ground[cell] === 'weed' || inWay === 'weed' ? WEED_SPEED : 1);
            const ticks = (x && y ? DIAGONAL : 1) / speed;
            // Only a jet that lasts until it gets there breaks through.
            if (blocks(inWay) && left <= ticks) continue;
            const mark = bit.get(to) ?? 0;
            const fresh = mark > 0 && !(have & mark);
            const after =
                fresh && refills.has(to)
                    ? JET.ticks
                    : Math.max(0, Math.floor(left - ticks));
            const then =
                to + cells * (after + levels * (fresh ? have | mark : have));
            const total =
                cost +
                ticks * (1 + ideas.dislike(to)) +
                (stingers.has(to) && left <= ticks ? ideas.fear : 0);
            if (total >= best[then]) continue;
            best[then] = total;
            came[then] = place;
            queue.push(total, then);
        }
    }
    return [];
}
const blocks = (kind: string) =>
    kind === 'rock' || kind === 'coral' || kind === 'urchin';

/** Whether a straight swim stays clear of everything the way itself avoids. */
function clear(
    ground: readonly string[],
    a: Point,
    b: Point,
    way: ReadonlySet<number>,
    margin: number,
): boolean {
    const length = gap(a, b);
    for (let along = 0; along <= length; along += 0.2) {
        const part = length ? along / length : 0;
        const at = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
        for (const { x, y } of [...MOVES, { x: 0, y: 0 }]) {
            const cell = cellAt(at) + y * WIDTH + x;
            const kind = ground[cell];
            if (!kind || (kind !== 'rock' && way.has(cell))) continue;
            if (gap(at, middle(cell)) < 0.5 + margin) return false;
        }
    }
    return true;
}

type Attempt = {
    steering: number[];
    ticks: number;
    /** Hearts lost, or infinite if it never got out. */
    hurt: number;
};

/** One dive that replays `known` first and then follows its own ideas. */
function attempt(
    floor: Floor,
    known: Dive,
    ideas: Ideas,
    limit: number,
): Attempt {
    const sim = createSimulation(game(floor));
    let now = sim.snapshot();
    const { hearts } = now.counters;
    const steering: number[] = [];
    let map: Chart | undefined;
    let way: number[] = [];
    let reached = 0;
    let jetUntil = 0;
    let things = 0;
    while (now.status === 'running' && now.tick < limit) {
        let aim: number | undefined = known[now.tick];
        const jets = now.entities.filter(({ kind }) => kind === 'jet').length;
        const diver = now.entities.find(({ kind }) => kind === 'diver');
        if (!diver) break;
        if (aim === undefined) {
            const jetting = diver.statuses?.includes('jetting') ?? false;
            const count = now.entities.length;
            // Plans again whenever something is taken, broken or lost.
            if (!map || count !== things) {
                map = chart(now);
                way = plan(
                    map,
                    cellAt(diver.at),
                    jetting ? jetUntil - now.tick : 0,
                    ideas,
                );
                reached = 0;
                things = count;
            }
            const cells = new Set(way);
            const goals = new Set([...map.pearls, ...map.jets, map.hatch]);
            // Heads for the farthest point it can swim straight to.
            while (
                reached < way.length - 1 &&
                gap(diver.at, middle(way[reached])) < 0.3
            )
                reached++;
            let ahead = reached;
            for (let i = reached; i < way.length; i++) {
                if (
                    clear(
                        map.ground,
                        diver.at,
                        middle(way[i]),
                        cells,
                        ideas.margin,
                    )
                )
                    ahead = i;
                else if (i > reached + 2) break;
                if (goals.has(way[i])) break;
            }
            reached = ahead;
            aim = way[ahead] ?? cellAt(diver.at);
        }
        steering.push(aim);
        now = sim.step(middle(aim));
        const left = now.entities.filter(({ kind }) => kind === 'jet').length;
        const mine = now.entities.find(({ kind }) => kind === 'diver');
        if (left < jets && mine?.statuses?.includes('jetting'))
            jetUntil = now.tick + JET.ticks;
    }
    return {
        steering,
        ticks: now.tick,
        hurt:
            now.status === 'won'
                ? hearts - now.counters.hearts
                : Number.POSITIVE_INFINITY,
    };
}

export type Practice = Readonly<{
    /** Ticks the plain plan took, before any practice. */
    first: number;
    /** Hearts the plain plan lost. */
    firstHurt: number;
    ticks: number;
    /** Hearts the best dive lost, or infinite if none got out. */
    hurt: number;
    steering: Dive;
    /** How many dives it took to find the best one. */
    found: number;
}>;

/**
 * Practices one floor and returns the quickest dive that loses no heart.
 * The same floor and number of dives always give the same answer.
 */
export function practice(floor: Floor, dives: number): Practice {
    const plain = attempt(
        floor,
        [],
        { dislike: () => 0, margin: 0.3, fear: 3 },
        1200,
    );
    let best = plain;
    let found = 1;
    for (let dive = 2; dive <= dives; dive++) {
        const random = randomFrom(dive, 'practice', ...floor.rows);
        const scale = random.pick([0, 0.2, 0.6, 1.5]);
        const dislikes = Array.from(
            { length: WIDTH * HEIGHT },
            () => random.next() * scale,
        );
        // A dive that never got out isn't worth building on.
        const keep = Number.isFinite(best.hurt)
            ? random.pick([0, 1, 1, 1]) * random.next()
            : 0;
        const tried = attempt(
            floor,
            best.steering.slice(0, Math.floor(best.ticks * keep)),
            {
                dislike: (cell) => dislikes[cell],
                margin: 0.18 + random.next() * 0.24,
                fear: random.pick([0, 1, 3, 10]),
            },
            best.hurt ? 1200 : best.ticks + 1,
        );
        if (
            tried.hurt < best.hurt ||
            (tried.hurt === best.hurt && tried.ticks < best.ticks)
        ) {
            best = tried;
            found = dive;
        }
    }
    return {
        first: plain.ticks,
        firstHurt: plain.hurt,
        ticks: best.ticks,
        hurt: best.hurt,
        steering: best.steering,
        found,
    };
}
