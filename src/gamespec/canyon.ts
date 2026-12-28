/** A winding canyon, river or tunnel seen from above: one line, for the rules and the page. */
import type { Point } from './spec.js';

/**
 * A round room beside a canyon, such as a bay with something worth fetching.
 *
 * @ideas side cave; bay with treasure; harbor; clearing
 * @example { at: { x: 40, y: 12 }, radius: 6 }
 */
export type Cove = Readonly<{
    /** Its middle. Close enough to the course that the two overlap. */
    at: Point;
    /** How wide it is, from its middle. */
    radius: number;
}>;

/**
 * What `createCanyon` cuts through the rock.
 *
 * @ideas winding river; canyon; curvy road; escort through a pass; cave tunnel; race track with walls
 * @example { route: [{ x: 6, y: 20 }, { x: 24, y: 8 }, { x: 44, y: 24 }], half: 5 }
 */
export type CanyonOptions = Readonly<{
    /** A few places that it goes through, in order. The bends between them are rounded. */
    route: readonly Point[];
    /** Half its width. Keep bends wider than this, or the inside of one closes up. */
    half: number;
    /** Rooms beside it. */
    coves?: readonly Cove[];
}>;

/** How far apart the points of the course are, about. */
const STEP = 1.2;
/** The same place in every browser, and short enough to read. */
const tidy = (value: number) => Math.round(value * 1000) / 1000;
const far = (a: Point, b: Point) =>
    Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** Rounds the bends of a line that goes through every point of `route`. */
function bend(route: readonly Point[]): Point[] {
    const line: Point[] = [];
    for (let i = 0; i + 1 < route.length; i++) {
        const [b, c] = [route[i], route[i + 1]];
        const a = route[i - 1] ?? { x: 2 * b.x - c.x, y: 2 * b.y - c.y };
        const d = route[i + 2] ?? { x: 2 * c.x - b.x, y: 2 * c.y - b.y };
        const count = Math.max(1, Math.round(far(b, c) / STEP));
        for (let n = 0; n < count; n++) {
            const t = n / count;
            const along = (axis: 'x' | 'y') =>
                tidy(
                    0.5 *
                        (2 * b[axis] +
                            (c[axis] - a[axis]) * t +
                            (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) *
                                t ** 2 +
                            (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) *
                                t ** 3),
                );
            line.push({ x: along('x'), y: along('y') });
        }
    }
    line.push({ ...route[route.length - 1] });
    return line;
}

/**
 * Cuts a winding canyon. Give its `course` to a [path](#path) for whatever
 * travels it, put a solid kind on its `banks`, and draw it with `paint`, so that
 * the rules and the picture always agree.
 */
export function createCanyon({ route, half, coves = [] }: CanyonOptions) {
    if (route.length < 2 || !(half > 0))
        throw new TypeError(
            'Invalid canyon: expected a route of 2 places or more, and a half above 0',
        );
    const course = bend(route);
    /** How far along the course each of its points is. */
    const miles = [0];
    for (let i = 1; i < course.length; i++)
        miles.push(miles[i - 1] + far(course[i - 1], course[i]));
    const length = miles[miles.length - 1];

    /** The point at a part of the way, and which way the canyon goes there, one long. */
    function on(part: number) {
        const mile = Math.min(1, Math.max(0, part)) * length;
        const next = Math.max(
            1,
            miles.findIndex((other) => other >= mile),
        );
        const [a, b] = [course[next - 1], course[next]];
        const long = miles[next] - miles[next - 1] || 1;
        const share = (mile - miles[next - 1]) / long;
        const way = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
        return {
            at: {
                x: tidy(a.x + (b.x - a.x) * share),
                y: tidy(a.y + (b.y - a.y) * share),
            },
            way,
        };
    }

    /** How far a place is from the nearest rock, below 0 inside it. */
    function room({ x, y }: Point): number {
        let nearest = Number.POSITIVE_INFINITY;
        for (let i = 1; i < course.length; i++) {
            const [a, b] = [course[i - 1], course[i]];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const long = dx * dx + dy * dy || 1;
            const t = ((x - a.x) * dx + (y - a.y) * dy) / long;
            const share = Math.min(1, Math.max(0, t));
            const gap = far({ x, y }, { x: a.x + dx * share, y: a.y + dy * share });
            nearest = Math.min(nearest, gap);
        }
        return Math.max(
            half - nearest,
            ...coves.map(({ at, radius }) => radius - far({ x, y }, at)),
        );
    }

    return {
        /** The middle of the canyon from its start to its end, for a path in the rules. */
        course: course as readonly Point[],
        /** How long the course is. Divided by a speed, it is how many ticks a trip takes. */
        length: miles[miles.length - 1],
        /**
         * A place in the canyon: `part` of the way along, from 0 to 1, and `beside`
         * the middle by this much, to the right of someone who travels it. Below 0 is left.
         */
        at(part: number, beside = 0): Point {
            const { at, way } = on(part);
            return {
                x: tidy(at.x - way.y * beside),
                y: tidy(at.y + way.x * beside),
            };
        },
        /** How far along the course a place is, from 0 to 1: the part that is nearest to it. */
        part({ x, y }: Point): number {
            let best = 0;
            let nearest = Number.POSITIVE_INFINITY;
            course.forEach((point, i) => {
                const gap = far(point, { x, y });
                if (gap < nearest) [best, nearest] = [i, gap];
            });
            return miles[best] / length;
        },
        room,
        /**
         * Middles for a row of still circles of this `radius` along both sides and both
         * ends, about `gap` apart. They end where the open part begins, and
         * a `push` makes them solid.
         */
        banks(radius: number, gap = radius * 1.3): Point[] {
            const all: Point[] = [];
            const add = (x: number, y: number) => {
                const at = { x: tidy(x), y: tidy(y) };
                // Not where a cove or another bend opens the rock.
                if (room(at) > 0.05 - radius) return;
                if (all.every((other) => far(other, at) > gap * 0.7))
                    all.push(at);
            };
            const count = Math.ceil(length / (gap * 0.75));
            const out = half + radius;
            for (const side of [-out, out])
                for (let i = 0; i <= count; i++) {
                    const { at, way } = on(i / count);
                    add(at.x - way.y * side, at.y + way.x * side);
                }
            for (const { at, radius: wide } of [
                { at: course[0], radius: half },
                { at: course[course.length - 1], radius: half },
                ...coves,
            ]) {
                const round = Math.ceil(
                    (Math.PI * 2 * (wide + radius)) / (gap * 0.75),
                );
                for (let i = 0; i < round; i++) {
                    const angle = (i / round) * Math.PI * 2;
                    add(
                        at.x + Math.cos(angle) * (wide + radius),
                        at.y + Math.sin(angle) * (wide + radius),
                    );
                }
            }
            return all;
        },
        /**
         * Paints the canyon in one flat color, in arena units. `wider` moves its
         * edge into the rock, or away from it below 0, so a few of these on top of each
         * other make cliffs, a shore and deep water.
         */
        paint(
            g: Pick<
                CanvasRenderingContext2D,
                | 'beginPath'
                | 'moveTo'
                | 'lineTo'
                | 'arc'
                | 'fill'
                | 'stroke'
                | 'fillStyle'
                | 'strokeStyle'
                | 'lineWidth'
                | 'lineCap'
                | 'lineJoin'
            >,
            color: string,
            wider = 0,
        ) {
            const wide = half + wider;
            g.strokeStyle = g.fillStyle = color;
            g.lineCap = g.lineJoin = 'round';
            if (wide > 0) {
                g.lineWidth = 2 * wide;
                g.beginPath();
                for (const { x, y } of course) g.lineTo(x, y);
                g.stroke();
            }
            for (const { at, radius } of coves) {
                if (radius + wider <= 0) continue;
                g.beginPath();
                g.arc(at.x, at.y, radius + wider, 0, Math.PI * 2);
                g.fill();
            }
        },
    };
}

/**
 * What `createCanyon` returns.
 *
 * @plain
 */
export type Canyon = ReturnType<typeof createCanyon>;
