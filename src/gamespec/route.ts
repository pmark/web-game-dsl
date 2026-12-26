import { type Core, castTo, gapTo } from './shape.js';
import type { Point } from './spec.js';

/** Something solid that stands still. */
type Wall = Readonly<{ at: Point; radius: number; core?: Core }>;

/** Where a thing of one size may stand, given what is solid to it. */
type Ground = {
    radius: number;
    /** The walls as they were then, because one can move or grow. */
    then: readonly Wall[];
    /** 1 where its middle can't go, for each point of the grid. */
    blocked: Uint8Array;
    /** Ways to each point that something has headed for. */
    fields: Map<number, Field>;
};

/** Ways from everywhere to one point. It grows only as far as someone asks. */
type Field = {
    cost: Float32Array;
    /** The next point on the way, or -1 at the end. */
    next: Int32Array;
    done: Uint8Array;
    /** A heap of points to go on from, the nearest first. */
    open: { point: number; cost: number }[];
};

/** Points in the grid at most. More would cost a phone too much. */
const MOST_POINTS = 5000;
/** How many points ahead to look for a straight line. */
const LOOK_AHEAD = 14;
/** How much of its size counts when it asks whether it fits. */
const SNUG = 0.999;
/** Forget the oldest beyond this many, so that memory stays small. */
const MOST_FIELDS = 128;
const MOST_GROUNDS = 8;

const NEIGHBORS = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
] as const;

// Not `Math.hypot`: it is slower, and browsers may round it differently.
const distance = (a: Point, b: Point) =>
    Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

/** Whether something this big can go straight there without meeting a wall. */
function isOpen(
    from: Point,
    to: Point,
    radius: number,
    walls: readonly Wall[],
): boolean {
    const x = to.x - from.x;
    const y = to.y - from.y;
    const long = x * x + y * y;
    if (long === 0) return true;
    for (const { at, radius: its, core } of walls) {
        // What it is heading for may be solid too.
        if (at.x === to.x && at.y === to.y) continue;
        if (core) {
            const wall = { x: at.x - from.x, y: at.y - from.y };
            const facing = gapTo(wall, core);
            if (facing.x * x + facing.y * y <= 0) continue;
            const far = Math.sqrt(long);
            const way = { x: x / far, y: y / far };
            const reach = (radius + its) * SNUG;
            if ((castTo(wall, way, core, reach) ?? far) < far) return false;
            continue;
        }
        const ahead = (at.x - from.x) * x + (at.y - from.y) * y;
        // One that it is leaving can't be in its way.
        if (ahead <= 0) continue;
        const part = Math.min(1, ahead / long);
        const near = distance(at, {
            x: from.x + x * part,
            y: from.y + y * part,
        });
        if (near < (radius + its) * SNUG) return false;
    }
    return true;
}

function push(heap: Field['open'], entry: Field['open'][number]) {
    let i = heap.push(entry) - 1;
    while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent].cost <= heap[i].cost) return;
        [heap[parent], heap[i]] = [heap[i], heap[parent]];
        i = parent;
    }
}

function pop(heap: Field['open']) {
    const first = heap[0];
    const last = heap.pop();
    if (heap.length === 0 || !last) return first;
    heap[0] = last;
    for (let i = 0; ; ) {
        const left = 2 * i + 1;
        const right = left + 1;
        let least = i;
        if (left < heap.length && heap[left].cost < heap[least].cost)
            least = left;
        if (right < heap.length && heap[right].cost < heap[least].cost)
            least = right;
        if (least === i) return first;
        [heap[least], heap[i]] = [heap[i], heap[least]];
        i = least;
    }
}

/**
 * Finds ways around walls for movement rules with `route`. `createSimulation`
 * uses it, so a game never has to. What it answers depends only on the walls
 * and the two places, never on what was asked before, so runs still repeat.
 */
export function createRoutes({
    width,
    height,
}: Readonly<{ width: number; height: number }>) {
    // Halves and doubles of 1, so the middles of a drawn map's cells are on it.
    // Points that are a cell or more apart start half a cell in.
    let step = 1;
    const startAt = (size: number) => (size < 1 ? 0 : size / 2);
    const along = (length: number, size: number) =>
        Math.max(0, Math.floor((length - startAt(size)) / size)) + 1;
    const pointsAt = (size: number) => along(width, size) * along(height, size);
    while (pointsAt(step) > MOST_POINTS) step *= 2;
    while (pointsAt(step / 2) <= MOST_POINTS) step /= 2;
    const start = startAt(step);
    const columns = along(width, step);
    const rows = along(height, step);
    let grounds: Ground[] = [];
    /** The ground for each list of walls that was asked about. */
    const known = new WeakMap<readonly Wall[], Ground>();

    const placeOf = (point: number): Point => ({
        x: start + (point % columns) * step,
        y: start + Math.floor(point / columns) * step,
    });
    const clamp = (value: number, most: number) =>
        Math.max(0, Math.min(most, value));
    const nearest = ({ x, y }: Point) =>
        clamp(Math.round((y - start) / step), rows - 1) * columns +
        clamp(Math.round((x - start) / step), columns - 1);

    function survey(walls: readonly Wall[], radius: number): Ground {
        const blocked = new Uint8Array(columns * rows);
        for (let point = 0; point < blocked.length; point++) {
            const { x, y } = placeOf(point);
            if (
                x < radius * SNUG ||
                y < radius * SNUG ||
                x > width - radius * SNUG ||
                y > height - radius * SNUG
            )
                blocked[point] = 1;
        }
        for (const { at, radius: its, core } of walls) {
            const reach = (radius + its) * SNUG;
            const low = (value: number, by = 0) =>
                Math.max(0, Math.ceil((value - by - reach - start) / step));
            const high = (value: number, most: number, by = 0) =>
                Math.min(most, Math.floor((value + by + reach - start) / step));
            const last = high(at.y, rows - 1, core?.y);
            for (let row = low(at.y, core?.y); row <= last; row++)
                for (
                    let column = low(at.x, core?.x);
                    column <= high(at.x, columns - 1, core?.x);
                    column++
                ) {
                    const point = row * columns + column;
                    const { x, y } = placeOf(point);
                    const gap = core
                        ? gapTo({ x: at.x - x, y: at.y - y }, core).gap
                        : distance({ x, y }, at);
                    if (gap < reach) blocked[point] = 1;
                }
        }
        const then = walls.map(({ at, radius, core }) => ({
            at,
            radius,
            core,
        }));
        return { radius, then, blocked, fields: new Map() };
    }

    /** Things of one size that the same walls stop share their ground. */
    function groundFor(radius: number, walls: readonly Wall[]) {
        const asked = known.get(walls);
        if (asked) return asked;
        const same = ({ radius: its, then }: Ground) =>
            its === radius &&
            then.length === walls.length &&
            walls.every(
                (wall, i) =>
                    wall.at.x === then[i].at.x &&
                    wall.at.y === then[i].at.y &&
                    wall.radius === then[i].radius &&
                    wall.core?.x === then[i].core?.x &&
                    wall.core?.y === then[i].core?.y,
            );
        let ground = grounds.find(same);
        if (!ground) {
            ground = survey(walls, radius);
            grounds = [...grounds.slice(1 - MOST_GROUNDS), ground];
        }
        known.set(walls, ground);
        return ground;
    }

    /** The free points nearest to a place, which may itself be in a wall. */
    function freeAround(blocked: Uint8Array, center: number): number[] {
        if (!blocked[center]) return [center];
        const column = center % columns;
        const row = Math.floor(center / columns);
        const most = Math.max(columns, rows);
        for (let ring = 1; ring < most; ring++) {
            const found: number[] = [];
            for (let y = row - ring; y <= row + ring; y++) {
                if (y < 0 || y >= rows) continue;
                const edge = y === row - ring || y === row + ring;
                for (
                    let x = column - ring;
                    x <= column + ring;
                    x += edge ? 1 : 2 * ring
                )
                    if (x >= 0 && x < columns && !blocked[y * columns + x])
                        found.push(y * columns + x);
            }
            if (found.length > 0) {
                const gaps = found.map((point) =>
                    distance(placeOf(point), placeOf(center)),
                );
                const least = Math.min(...gaps);
                return found.filter((_, i) => gaps[i] <= least + step * 0.1);
            }
        }
        return [];
    }

    function fieldTo(ground: Ground, goal: number): Field {
        const old = ground.fields.get(goal);
        if (old) return old;
        const field: Field = {
            cost: new Float32Array(columns * rows).fill(
                Number.POSITIVE_INFINITY,
            ),
            next: new Int32Array(columns * rows).fill(-1),
            done: new Uint8Array(columns * rows),
            open: [],
        };
        for (const point of freeAround(ground.blocked, goal)) {
            field.cost[point] = 0;
            push(field.open, { point, cost: 0 });
        }
        if (ground.fields.size >= MOST_FIELDS)
            for (const [oldest] of ground.fields) {
                ground.fields.delete(oldest);
                break;
            }
        ground.fields.set(goal, field);
        return field;
    }

    /** Works outwards from the goal until it reaches `wanted`. */
    function explore(field: Field, blocked: Uint8Array, wanted: number) {
        const { cost, next, done, open } = field;
        while (!done[wanted] && open.length > 0) {
            const { point, cost: far } = pop(open);
            if (done[point]) continue;
            done[point] = 1;
            const column = point % columns;
            const row = (point - column) / columns;
            for (const [x, y] of NEIGHBORS) {
                const toColumn = column + x;
                const toRow = row + y;
                if (
                    toColumn < 0 ||
                    toRow < 0 ||
                    toColumn >= columns ||
                    toRow >= rows
                )
                    continue;
                const to = toRow * columns + toColumn;
                if (blocked[to] || done[to]) continue;
                // Not diagonally past a corner that would stop it.
                if (
                    x !== 0 &&
                    y !== 0 &&
                    (blocked[row * columns + toColumn] ||
                        blocked[toRow * columns + column])
                )
                    continue;
                const total = Math.fround(
                    far + (x !== 0 && y !== 0 ? Math.SQRT2 : 1),
                );
                if (total >= cost[to]) continue;
                cost[to] = total;
                next[to] = point;
                push(open, { point: to, cost: total });
            }
        }
        return done[wanted] === 1;
    }

    /**
     * Where to head now to get from one place to another: the place itself
     * when nothing is in the way or there is no way at all. Pass the same
     * list of walls again only while none of them has changed.
     */
    function toward(
        from: Point,
        to: Point,
        radius: number,
        walls: readonly Wall[],
    ): Point {
        if (isOpen(from, to, radius, walls)) return to;
        const ground = groundFor(radius, walls);
        const { blocked } = ground;
        const field = fieldTo(ground, nearest(to));
        // The best of the free points around it, as it is rarely on one.
        let best = -1;
        let least = Number.POSITIVE_INFINITY;
        const column = Math.floor((from.x - start) / step);
        const row = Math.floor((from.y - start) / step);
        for (let y = row - 1; y <= row + 2; y++)
            for (let x = column - 1; x <= column + 2; x++) {
                if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
                const point = y * columns + x;
                if (blocked[point] || !explore(field, blocked, point)) continue;
                const place = placeOf(point);
                const total =
                    field.cost[point] * step +
                    distance(from, place) +
                    (isOpen(from, place, radius, walls) ? 0 : 4 * step);
                if (total >= least) continue;
                least = total;
                best = point;
            }
        if (best < 0) return to;
        // As far along the way as it can go in a straight line.
        let way = placeOf(best);
        // Two free points can have a bulge of wall between them. Leaning on it
        // slides around it, but waiting on the first point would last forever.
        if (distance(from, way) < step / 2 && field.next[best] >= 0)
            way = placeOf(field.next[best]);
        for (let i = 0, point = best; i < LOOK_AHEAD; i++) {
            point = field.next[point];
            if (point < 0) break;
            const place = placeOf(point);
            if (isOpen(from, place, radius, walls)) way = place;
        }
        return way;
    }

    return { toward };
}
