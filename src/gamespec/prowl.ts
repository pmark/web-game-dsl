/** How something that keeps to the lanes of a maze goes on, for the simulation. */
import type { Point } from './spec.js';

/**
 * Where a prowler is headed. It decides a cell early, as in the arcade.
 *
 * @plain
 */
export type Prowl = {
    /** Which way it goes, one cell long. */
    way: Point;
    /** Which way it goes from the next cell. */
    next: Point;
    /** Whether it turns back in the middle of the next cell. */
    back?: boolean;
    /** How far it could have gone while it waited for room. */
    waited?: number;
};

/** The ways to go, in the order that wins when two are as good. */
const WAYS: readonly Point[] = [
    { x: 0, y: -1 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 0 },
];
const NEAR = 1e-6;
/** After it could have gone this many cells, it no longer waits for one that is leaving. */
const PATIENCE = 2;
/** More cells than this in one tick is no longer a walk. */
const MOST_CELLS = 16;

/** The cell that a place is in. */
export function cellAt({ x, y }: Point, cell: number): Point {
    return { x: Math.floor(x / cell), y: Math.floor(y / cell) };
}

/** The place that something going `way` is `cells` ahead of. Facing up, it is as far to the left too, as the arcade machine worked it out. */
export function aheadOf(from: Point, heading: number, cells: number): Point {
    const way = {
        x: Math.round(Math.cos(heading)),
        y: Math.round(Math.sin(heading)),
    };
    const up = way.y < 0 && way.x === 0;
    return {
        x: from.x + cells * (up ? -1 : way.x),
        y: from.y + cells * way.y,
    };
}

/**
 * The way on from a cell that it enters going `way`: the open one that ends
 * nearest to `goal` as the crow flies, or by `luck` from 0 to 1 without one. It
 * never turns back, except where nothing else is open.
 */
export function wayOn(
    from: Point,
    way: Point | undefined,
    isOpen: (cell: Point) => boolean,
    goal: Point | undefined,
    luck: () => number,
): Point | undefined {
    const open = WAYS.map(
        ({ x, y }) =>
            !(way && x === -way.x && y === -way.y) &&
            isOpen({ x: from.x + x, y: from.y + y }),
    );
    if (!open.includes(true)) {
        const back = way && { x: 0 - way.x, y: 0 - way.y };
        return back && isOpen({ x: from.x + back.x, y: from.y + back.y })
            ? back
            : undefined;
    }
    if (!goal) {
        let turn = Math.floor(luck() * WAYS.length);
        while (!open[turn]) turn = (turn + 1) % WAYS.length;
        return WAYS[turn];
    }
    let best: Point | undefined;
    let least = Number.POSITIVE_INFINITY;
    WAYS.forEach((one, i) => {
        if (!open[i]) return;
        const x = from.x + one.x - goal.x;
        const y = from.y + one.y - goal.y;
        const far = x * x + y * y;
        if (far >= least) return;
        least = far;
        best = one;
    });
    return best;
}

/**
 * Whether it can enter a cell: `free`, `wait` for one that is on its way out, or
 * `turn` from one that comes the other way or stands there.
 *
 * @plain
 */
export type Room = 'free' | 'wait' | 'turn';

/** The most that a place is off a cell's middle, along either axis. One this near fills the cell, and on its way between two it fills both. */
const offMiddle = (at: Point, to: Point, cell: number) =>
    Math.max(
        Math.abs(at.x - (to.x + 0.5) * cell),
        Math.abs(at.y - (to.y + 0.5) * cell),
    );

/**
 * Whether there is room in the cell `to` for one that stands in the middle of
 * `here`. With `tells`, those that come the other way turn back too.
 */
export function roomIn(
    here: Point,
    to: Point,
    cell: number,
    others: Iterable<Readonly<{ at: Point; prowl?: Prowl }>>,
    tells = false,
): Room {
    const way = { x: to.x - here.x, y: to.y - here.y };
    const isBack = (one: Point) => one.x === -way.x && one.y === -way.y;
    let room: Room = 'free';
    for (const { at, prowl } of others) {
        const off = offMiddle(at, to, cell);
        if (off >= cell - NEAR) continue;
        const moves = prowl && (prowl.way.x !== 0 || prowl.way.y !== 0);
        // One in the middle of the cell may be waiting to come this way.
        const comes =
            moves && (off <= NEAR ? isBack(prowl.next) : isBack(prowl.way));
        if (comes && tells) prowl.back = true;
        if (comes || !moves) room = 'turn';
        else if (room === 'free') room = 'wait';
    }
    return room;
}

/**
 * Where it is after going `pace` along its lane. It changes `prowl`. `choose`
 * says which way it goes on from a cell. With `room`, it never enters a cell
 * that isn't free: it waits for a while, turns back, or takes another way if it
 * can't. One that has nowhere to go sends back whoever is behind it.
 */
export function prowled(
    from: Point,
    prowl: Prowl,
    pace: number,
    cell: number,
    isOpen: (cell: Point) => boolean,
    choose: (
        from: Point,
        way: Point | undefined,
        isOpen: (cell: Point) => boolean,
    ) => Point | undefined,
    room?: (here: Point, to: Point, tells?: boolean) => Room,
): Point {
    let { x, y } = from;
    let left = pace;
    for (let i = 0; left > NEAR && i < MOST_CELLS; i++) {
        const here = cellAt({ x, y }, cell);
        const middle = { x: (here.x + 0.5) * cell, y: (here.y + 0.5) * cell };
        const gap = { x: middle.x - x, y: middle.y - y };
        const far = Math.sqrt(gap.x * gap.x + gap.y * gap.y);
        const { way } = prowl;
        const still = way.x === 0 && way.y === 0;
        const beside = Math.abs(gap.x * way.y) + Math.abs(gap.y * way.x);
        const ahead = gap.x * way.x + gap.y * way.y;
        if (far > NEAR && (still || beside > NEAR || ahead > 0)) {
            // To the middle, which is also the way back after a knock.
            if (far > left)
                return {
                    x: x + (gap.x / far) * left,
                    y: y + (gap.y / far) * left,
                };
            ({ x, y } = middle);
            left -= far;
            continue;
        }
        let long = cell - far;
        if (far <= NEAR) {
            const turned = prowl.back
                ? { x: 0 - way.x, y: 0 - way.y }
                : prowl.next;
            prowl.back = false;
            const next = { x: here.x + turned.x, y: here.y + turned.y };
            let goes =
                (turned.x === 0 && turned.y === 0) || !isOpen(next)
                    ? choose(here, still ? undefined : way, isOpen)
                    : turned;
            if (!goes) {
                prowl.way = prowl.next = { x: 0, y: 0 };
                return middle;
            }
            const to = { x: here.x + goes.x, y: here.y + goes.y };
            const found = room?.(here, to) ?? 'free';
            if (room && found !== 'free') {
                const waited = (prowl.waited ?? 0) + left;
                prowl.waited = waited;
                let other: Point | undefined;
                if (found === 'turn' || waited > PATIENCE * cell) {
                    const hasRoom = (one: Point) =>
                        isOpen(one) && room(here, one) === 'free';
                    const back = { x: 0 - way.x, y: 0 - way.y };
                    const behind = { x: here.x + back.x, y: here.y + back.y };
                    other =
                        !still && hasRoom(behind)
                            ? back
                            : choose(here, still ? undefined : way, hasRoom);
                    // Both turn back, or if it can't, the one behind has to.
                    room(here, other || still ? to : behind, true);
                }
                if (!other) {
                    prowl.next = goes;
                    return middle;
                }
                goes = other;
            }
            prowl.waited = 0;
            prowl.way = goes;
            prowl.next =
                choose(
                    { x: here.x + goes.x, y: here.y + goes.y },
                    goes,
                    isOpen,
                ) ?? goes;
            ({ x, y } = middle);
            long = cell;
        }
        const by = Math.min(left, long);
        x += prowl.way.x * by;
        y += prowl.way.y * by;
        left -= by;
    }
    return { x, y };
}
