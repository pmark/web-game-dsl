/** Hills to fly over, land on and drive along: one line, for the rules and the page. */
import { randomFrom } from './random.js';
import type { Point } from './spec.js';

/**
 * A part of the ground that is level, for a pad, a house or a town.
 *
 * @ideas landing pad; home base; town on a hill
 * @example { x: 20, half: 3 }
 */
export type Flat = Readonly<{
    /** Its middle. */
    x: number;
    /** Half its width. */
    half: number;
}>;

/**
 * What `hills` makes a line from. Heights are places in the arena, so a low
 * number is a high hill.
 *
 * @ideas random hills for each level; mountains; rolling fields; valley
 * @example { seed: 7, width: 100, high: 24, low: 36, flats: [{ x: 10, half: 4 }] }
 */
export type HillOptions = Readonly<{
    /** The same seed always makes the same hills. */
    seed: number;
    /** How wide the arena is. */
    width: number;
    /** The top of the highest hill, as a `y`. */
    high: number;
    /** The bottom of the lowest valley, as a `y`. */
    low: number;
    /** How far it is from one bend to the next. Defaults to 5. */
    step?: number;
    /** Parts that have to be level. */
    flats?: readonly Flat[];
    /** Ends at the height it starts from, for an arena that `loops`. */
    loops?: true;
}>;

/** Bends of a line of random hills, for `createTerrain`. */
export function hills({
    seed,
    width,
    high,
    low,
    step = 5,
    flats = [],
    loops,
}: HillOptions): Point[] {
    const random = randomFrom(seed, 'hills');
    const points: Point[] = [];
    let up = random.next() < 0.5;
    const count = Math.max(1, Math.round(width / step));
    for (let i = 0; i <= count; i++) {
        // Up, then down, so that no stretch is dull.
        const part = up ? random.next() * 0.45 : 0.55 + random.next() * 0.45;
        up = random.next() < 0.75 ? !up : up;
        const shift = (random.next() - 0.5) * 0.6;
        points.push({
            x: ((i + (i > 0 && i < count ? shift : 0)) * width) / count,
            y: high + (low - high) * part,
        });
    }
    if (loops) points[count] = { x: width, y: points[0].y };
    // The ends stay, and so do the flats that are made.
    const fixed = new Set([points[0], points[count]]);
    for (const [i, { x, half }] of flats.entries()) {
        const next = flats
            .slice(i + 1)
            .find((other) => Math.abs(other.x - x) < half + other.half);
        if (next)
            throw new TypeError(
                `The flats at ${x} and ${next.x} are on top of each other`,
            );
        if (loops && (x - half < 1 || x + half > width - 1))
            throw new TypeError(
                `The flat at ${x} has to keep 1 away from both ends of a land that loops`,
            );
        const line = createTerrain(points);
        const y = line.at(x);
        // A bend right beside a flat would make a cliff.
        const kept = points.filter((point) => {
            const room = fixed.has(point)
                ? loops
                    ? 0.5
                    : 1
                : Math.max(1, step * 0.4);
            return Math.abs(point.x - x) > half + room;
        });
        const flat = [
            { x: x - half, y },
            { x: x + half, y },
        ];
        for (const end of flat) fixed.add(end);
        points.length = 0;
        points.push(...kept, ...flat);
        points.sort((a, b) => a.x - b.x);
    }
    return points;
}

/**
 * Rounds the bends of a line of points, so that hills flow into each other. It
 * goes through every point and never above or below the two beside it, so flats
 * stay level and jumps can be judged. `gap` is how far its new points are apart.
 *
 * @ideas smooth hills; rolling dunes; ski slope; race track with jumps
 */
export function smooth(points: readonly Point[], gap = 0.5): Point[] {
    const last = points.length - 1;
    const steep = points
        .slice(1)
        .map(({ x, y }, i) => (y - points[i].y) / (x - points[i].x));
    /** How steep the line is at each point: level at the top of a hill and at both ends. */
    const lean = points.map(({ x }, i) => {
        const before = steep[i - 1] ?? 0;
        const after = steep[i] ?? 0;
        if (before * after <= 0) return 0;
        const left = x - points[i - 1].x;
        const right = points[i + 1].x - x;
        return (
            (3 * (left + right)) /
            ((2 * right + left) / before + (right + 2 * left) / after)
        );
    });
    const line: Point[] = [];
    for (let i = 0; i < last; i++) {
        const from = points[i];
        const to = points[i + 1];
        const across = to.x - from.x;
        const count = Math.max(1, Math.round(across / gap));
        for (let j = 0; j < count; j++) {
            const t = j / count;
            const back = 1 - t;
            line.push({
                x: from.x + across * t,
                y:
                    from.y * back * back * (1 + 2 * t) +
                    to.y * t * t * (3 - 2 * t) +
                    across * t * back * (back * lean[i] - t * lean[i + 1]),
            });
        }
    }
    return [...line, points[last]];
}

/**
 * Ground from a line of points, from left to right. The rules need it as
 * circles, which `crust` lays just under the line so that they feel like one.
 * The page draws it with `trace`. With `loops`, it repeats for an arena that
 * goes round, so its first and last points need the same height.
 *
 * @ideas flying over hills; landing; driving on bumpy ground; cave floor
 */
export function createTerrain(
    points: readonly Point[],
    { loops = false }: Readonly<{ loops?: boolean }> = {},
) {
    if (points.length < 2)
        throw new TypeError('A terrain needs at least two points');
    points.forEach(({ x }, i) => {
        if (i > 0 && !(x > points[i - 1].x))
            throw new TypeError(
                `Terrain points go from left to right, but point ${i} is not right of the one before`,
            );
    });
    const last = points.length - 1;
    const start = points[0].x;
    const width = points[last].x - start;
    if (loops && points[last].y !== points[0].y)
        throw new TypeError(
            'Terrain that loops needs the same height at both ends',
        );
    /** How many worlds to the right of the first `x` is. */
    const lap = (x: number) =>
        loops ? Math.floor((x - start) / width) * width : 0;
    /** The point that the stretch at `x` starts from. */
    function stretch(x: number) {
        let low = 0;
        let high = last - 1;
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (points[middle].x <= x) low = middle;
            else high = middle - 1;
        }
        return low;
    }
    const slopeOf = (i: number) =>
        (points[i + 1].y - points[i].y) / (points[i + 1].x - points[i].x);
    function at(x: number) {
        const within = Math.min(points[last].x, Math.max(start, x - lap(x)));
        const i = stretch(within);
        return points[i].y + slopeOf(i) * (within - points[i].x);
    }
    return {
        /** The points it was made from. */
        points: points,
        /** The height of the ground at `x`, as a `y`. Past an end, it stays level. */
        at: (x: number) => at(x),
        /** How steep it is at `x`. Above 0 goes down to the right. Past an end, it is 0. */
        slope(x: number) {
            const within = x - lap(x);
            const past = within < start || within > points[last].x;
            return past ? 0 : slopeOf(stretch(within));
        },
        /**
         * Places for circles of `radius` just under the line, `gap` apart. A
         * gap below the radius of whatever lands feels smooth.
         */
        crust(radius: number, gap: number): Point[] {
            const places: Point[] = [];
            let since = gap / 2;
            for (let i = 0; i < last; i++) {
                const from = points[i];
                const across = points[i + 1].x - from.x;
                const down = points[i + 1].y - from.y;
                const long = Math.sqrt(across * across + down * down);
                for (; since <= long; since += gap) {
                    const x = from.x + (across * since - down * radius) / long;
                    const y = from.y + (down * since + across * radius) / long;
                    // A birth has to fit in the arena.
                    if (loops) places.push({ x: x - lap(x), y });
                    else if (
                        x >= start + radius &&
                        x <= points[last].x - radius
                    )
                        places.push({ x, y });
                }
                since -= long;
            }
            return places;
        },
        /** Adds the ground from `left` to `right` to a canvas path, closed at `bottom`. */
        trace(
            g: CanvasRenderingContext2D,
            left: number,
            right: number,
            bottom: number,
        ) {
            g.moveTo(left, bottom);
            g.lineTo(left, at(left));
            for (let by = lap(left); by <= lap(right); by += width)
                // Only what is in view, as smooth land has many points.
                for (
                    let i = left - by > start ? stretch(left - by) : 0;
                    i <= last && points[i].x + by < right;
                    i++
                )
                    if (points[i].x + by > left)
                        g.lineTo(points[i].x + by, points[i].y);
            g.lineTo(right, at(right));
            g.lineTo(right, bottom);
        },
    };
}

/**
 * What `createTerrain` returns.
 *
 * @plain
 */
export type Terrain = ReturnType<typeof createTerrain>;
