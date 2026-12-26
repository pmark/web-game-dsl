/** How far things that march go in a tick, for the simulation. */
import { type Core, castTo, joined } from './shape.js';
import type { Point } from './spec.js';

/**
 * Where a march is. Things that march together share one.
 *
 * @plain
 */
export type March = {
    /** Which way it goes along `x`. */
    way: 1 | -1;
    /** Which way it goes to its next row, down first. */
    down: 1 | -1;
    /** How far it still has to go to that row. */
    sinks: number;
    /** The most that ever marched together. */
    most: number;
};

/**
 * Something that marches, or that turns it back.
 *
 * @plain
 */
export type Body = Readonly<{
    /** Its center. */
    at: Point;
    /** Its size, or how round its corners are. */
    radius: number;
    /** Only for a box. */
    core?: Core;
}>;

/** More turns than this in one tick means it is stuck between two walls. */
const TURNS = 8;
const NONE: Core = { x: 0, y: 0 };

/**
 * How far `bodies` go in a tick, all by the same way. It uses up the whole of
 * `pace`, also round a corner, so that a line of them keeps its spacing.
 */
export function marched(
    bodies: readonly Body[],
    walls: readonly Body[],
    march: March,
    pace: number,
    drops: number,
    arena: Readonly<{ width: number; height: number }>,
): Point {
    const sides = bodies.map(({ radius, core = NONE }) => ({
        x: core.x + radius,
        y: core.y + radius,
    }));
    /** How far all of them can go along an axis before the first meets the edge. */
    const room = (axis: 'x' | 'y', way: number, gone: number) => {
        const end = axis === 'x' ? arena.width : arena.height;
        return bodies.reduce((least, { at }, i) => {
            const here = at[axis] + gone;
            const half = sides[i][axis];
            return Math.min(least, way > 0 ? end - half - here : here - half);
        }, Number.POSITIVE_INFINITY);
    };
    /** How far all of them can go sideways before the first meets a wall. */
    const free = (gone: Point) => {
        let least = Number.POSITIVE_INFINITY;
        for (const { at, radius, core } of bodies)
            for (const wall of walls) {
                const to = {
                    x: wall.at.x - at.x - gone.x,
                    y: wall.at.y - at.y - gone.y,
                };
                if (to.x * march.way <= 0) continue;
                const far = castTo(
                    to,
                    { x: march.way, y: 0 },
                    joined(core, wall.core) ?? NONE,
                    radius + wall.radius,
                );
                if (far !== undefined) least = Math.min(least, far);
            }
        return least;
    };
    const gone = { x: 0, y: 0 };
    let left = pace;
    for (let turns = 0; left > 0 && turns < TURNS; ) {
        if (march.sinks > 0) {
            const by = Math.min(left, march.sinks);
            gone.y += march.down * by;
            march.sinks -= by;
            left -= by;
            continue;
        }
        const most = Math.max(
            0,
            Math.min(room('x', march.way, gone.x), free(gone)),
        );
        const by = Math.min(left, most);
        gone.x += march.way * by;
        left -= by;
        if (by < most) continue;
        turns++;
        march.way = march.way > 0 ? -1 : 1;
        // With no row left below it goes back up, and the other way round.
        if (room('y', march.down, gone.y) < drops - 1e-9)
            march.down = march.down > 0 ? -1 : 1;
        march.sinks = Math.min(
            drops,
            Math.max(0, room('y', march.down, gone.y)),
        );
    }
    return gone;
}
