/**
 * Boxes for the simulation, which uses this by itself. A box with round corners
 * is a circle whose center is stretched into a flat `core`. So all that is asked
 * of two circles, asked from the nearest part of the core, is also right for boxes.
 */
import type { Point } from './spec.js';

/** Half of how far a center is stretched, along each axis. */
export type Core = Point;

/** The core of a kind's box, or nothing for a plain circle. */
export function coreOf(
    box: Readonly<{ width: number; height: number }> | undefined,
    radius: number,
): Core | undefined {
    return box && { x: box.width / 2 - radius, y: box.height / 2 - radius };
}

/** The core that one point sees when two shapes are asked about as one. */
export function joined(
    first: Core | undefined,
    second: Core | undefined,
): Core | undefined {
    if (!first) return second;
    return second ? { x: first.x + second.x, y: first.y + second.y } : first;
}

/**
 * A way and a distance, as from the first shape to the second.
 *
 * @plain
 */
export type Gap = Readonly<{
    /** How far, below 0 from inside a core. */
    gap: number;
    /** The way there. With `y`, 1 long. */
    x: number;
    /** The way there. With `x`, 1 long. */
    y: number;
}>;

/**
 * How far it is from a center to a core whose middle is `to` away, and which way.
 * From inside the core the gap is below 0, and the way is to its nearest side.
 */
export function gapTo(to: Point, core: Core): Gap {
    const x = Math.sign(to.x) * Math.max(0, Math.abs(to.x) - core.x);
    const y = Math.sign(to.y) * Math.max(0, Math.abs(to.y) - core.y);
    const gap = Math.sqrt(x * x + y * y);
    if (gap > 0) return { gap, x: x / gap, y: y / gap };
    const inX = core.x - Math.abs(to.x);
    const inY = core.y - Math.abs(to.y);
    return inX <= inY
        ? { gap: -inX, x: to.x < 0 ? -1 : 1, y: 0 }
        : { gap: -inY, x: 0, y: to.y < 0 ? -1 : 1 };
}

/** How far along `way`, which is 1 long, a point enters a rectangle, if ahead. */
function intoRectangle(to: Point, way: Point, halfX: number, halfY: number) {
    let enters = Number.NEGATIVE_INFINITY;
    let leaves = Number.POSITIVE_INFINITY;
    for (const [far, speed, half] of [
        [to.x, way.x, halfX],
        [to.y, way.y, halfY],
    ]) {
        if (speed === 0) {
            if (Math.abs(far) >= half) return undefined;
            continue;
        }
        const one = (far - half) / speed;
        const two = (far + half) / speed;
        enters = Math.max(enters, Math.min(one, two));
        leaves = Math.min(leaves, Math.max(one, two));
    }
    return enters < leaves && leaves > 0 ? enters : undefined;
}

function intoCircle(to: Point, way: Point, reach: number) {
    const ahead = to.x * way.x + to.y * way.y;
    const aside = to.x * to.x + to.y * to.y - ahead * ahead;
    if (aside >= reach * reach) return undefined;
    const half = Math.sqrt(reach * reach - aside);
    return ahead + half > 0 ? ahead - half : undefined;
}

/**
 * How far a point goes along `way`, which is 1 long, until it is `reach` from
 * a core whose middle is `to` away. Below 0 if it starts nearer than that, and
 * nothing if it never comes that near.
 */
export function castTo(
    to: Point,
    way: Point,
    core: Core,
    reach: number,
): number | undefined {
    // A box with round corners is two boxes and four circles.
    const parts = [
        intoRectangle(to, way, core.x + reach, core.y),
        intoRectangle(to, way, core.x, core.y + reach),
        ...[
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
        ].map(([x, y]) =>
            intoCircle(
                { x: to.x + x * core.x, y: to.y + y * core.y },
                way,
                reach,
            ),
        ),
    ].filter((part): part is number => part !== undefined);
    return parts.length > 0 ? Math.min(...parts) : undefined;
}

/** How far to turn from `heading` to look at something `to` away, in radians, the short way round. */
export function turnTo(to: Point, heading: number): number {
    const turn = Math.atan2(to.y, to.x) - heading;
    return Math.atan2(Math.sin(turn), Math.cos(turn));
}

/**
 * Whether any part of something `to` away, with a `radius`, is at most `within`
 * degrees to either side of `heading`.
 */
export function inCone(
    to: Point,
    heading: number,
    radius: number,
    within: number,
): boolean {
    const gap = Math.sqrt(to.x * to.x + to.y * to.y);
    if (gap <= radius) return true;
    const seen = Math.asin(radius / gap);
    return Math.abs(turnTo(to, heading)) - seen <= (within * Math.PI) / 180;
}
