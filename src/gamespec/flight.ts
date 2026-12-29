/** Bends a flat game along a course through a 3D world, and swings the camera around it. No drawing. */
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point } from './spec.js';

/**
 * Where the camera is, and so what the two directions of the arena mean. The
 * thumb moves the flyer the same way on the screen in all three.
 *
 * - `behind`: left and right, and up and down.
 * - `side`: ahead and back, and up and down.
 * - `above`: left and right, and ahead and back.
 */
export type FlightView = 'behind' | 'side' | 'above';

/**
 * A place in the world, or a way in it, in arena units.
 *
 * @plain
 */
export type Spot = Readonly<{
    /** Across the world. */
    x: number;
    /** Down the world, as on a map. */
    y: number;
    /** Up from the water. */
    z: number;
}>;

/**
 * A course around the world that never ends. It goes smoothly through its corners and
 * back to the first.
 *
 * @ideas flight around an island; roller coaster; loop-the-loop; race track in the air
 * @example { corners: [{ x: 0, y: 50, z: 12 }, { x: 50, y: 0, z: 16 }, { x: 100, y: 50, z: 12 }, { x: 50, y: 100, z: 14 }], loops: [{ at: 0.4, radius: 10 }] }
 */
export type CoursePlan = Readonly<{
    /** Where it goes through, at least 3. */
    corners: readonly Spot[];
    /** Where it goes over its own head and on: `at` is the part of the way around, from 0 to 1. */
    loops?: readonly Readonly<{
        /** The part of the way around, from 0 to 1. */
        at: number;
        /** How large the circle is, in arena units. */
        radius: number;
    }>[];
}>;

/**
 * Flies a flat game through a 3D world. The rules stay flat: the arena is a window
 * that moves along the `course`, and `views` says how it lies there. So one game can be seen
 * from behind, from the side and from above, and the rules never know.
 *
 * What comes from far away can't start inside the window. Give it a kind that waits at
 * the window's edge, or anywhere in it for `behind`, with a `lifetime`, and name it in `things`
 * with the same number as `ahead`. It is then drawn that far ahead, and comes closer.
 *
 * @ideas flight game for small children; rail shooter; camera that changes from behind to the side to above; 2D game in a 3D world; stunt plane; endless runner in 3D; space tunnel
 * @example { follows: 'jet', speed: 0.4, course: { corners: [{ x: 0, y: 50, z: 12 }, { x: 50, y: 0, z: 16 }, { x: 100, y: 50, z: 12 }] }, views: [{ from: 0, view: 'behind' }, { from: 400, view: 'side' }], things: { hoop: { view: 'side' }, farHoop: { view: 'side', ahead: 90 } } }
 */
export type FlightOptions = Readonly<{
    /** The kind that flies. */
    follows: string;
    /** How far the window goes along the course in each tick. */
    speed: number;
    /** The way through the world. */
    course: CoursePlan;
    /** Which view begins how many ticks into each lap. The first begins at 0. */
    views: readonly Readonly<{
        /** Ticks after the lap began. */
        from: number;
        /** The view from then on. */
        view: FlightView;
    }>[];
    /** Ticks that the camera takes from one view to the next. Defaults to 45. Leave the window empty for as long. */
    swings?: number;
    /** How each other kind lies in the world. One that isn't listed goes with the camera's view. */
    things: Readonly<
        Record<
            string,
            Readonly<{
                /** The view that it is made for. */
                view: FlightView;
                /** Ticks until it reaches its place in the window, counted from its birth. It goes on past it. Leave it out for one that moves by the rules. */
                ahead?: number;
            }>
        >
    >;
    /** The flyer rolls once around when this counter goes up. */
    rolls?: string;
    /** Smoke that the flyer leaves behind. */
    smoke?: Readonly<{
        /** Where it comes out: forward, left and up from the flyer's middle. */
        from: readonly (readonly [number, number, number])[];
        /** CSS colors. */
        colors: readonly string[];
        /** Takes the next color when this counter goes up. */
        counter?: string;
        /** Seconds until it is gone. Defaults to 3. */
        seconds?: number;
        /** How wide a puff is. Defaults to 0.7. */
        size?: number;
    }>;
}>;

/**
 * How something lies in the world.
 *
 * @plain
 */
export type Pose = Readonly<{
    /** Its middle. */
    at: Spot;
    /** Which way it faces, one long. */
    forward: Spot;
    /** Which way its top is, one long. */
    up: Spot;
    /** How it lies in the air, in radians. */
    turn: Readonly<{
        /** How far its nose points to the right. */
        right: number;
        /** How far its nose points up. */
        up: number;
        /** How far it leans to the right. */
        lean: number;
    }>;
}>;

const add = (a: Spot, b: Spot, much = 1): Spot => ({
    x: a.x + b.x * much,
    y: a.y + b.y * much,
    z: a.z + b.z * much,
});
const NOWHERE: Spot = { x: 0, y: 0, z: 0 };
/** To the right of a way along the ground, as y goes down the map. */
const rightOf = ({ x, y }: Spot): Spot => {
    const long = Math.hypot(x, y) || 1;
    return { x: -y / long, y: x / long, z: 0 };
};
const smooth = (part: number) => {
    const p = Math.min(1, Math.max(0, part));
    return p * p * (3 - 2 * p);
};
/** Steps in which each stretch between two corners is measured. */
const STEPS = 24;

/** Measures a course, and says where it is after any distance. */
export function createCourse({ corners, loops = [] }: CoursePlan) {
    if (corners.length < 3)
        throw new TypeError('Invalid course: expected at least 3 corners');
    const corner = (i: number) =>
        corners[((i % corners.length) + corners.length) % corners.length];
    /** A curve through four values, from the second to the third. */
    const curve = (a: number, b: number, c: number, d: number, t: number) =>
        0.5 *
        (2 * b +
            (c - a) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (3 * b - a - 3 * c + d) * t * t * t);
    const marks: (Spot & { far: number })[] = [];
    let far = 0;
    for (let i = 0; i <= corners.length * STEPS; i++) {
        const first = Math.floor(i / STEPS);
        const part = (i % STEPS) / STEPS;
        const [a, b, c, d] = [-1, 0, 1, 2].map((n) => corner(first + n));
        const at = {
            x: curve(a.x, b.x, c.x, d.x, part),
            y: curve(a.y, b.y, c.y, d.y, part),
            z: curve(a.z, b.z, c.z, d.z, part),
        };
        const was = marks[marks.length - 1];
        if (was) far += Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z);
        marks.push({ ...at, far });
    }
    const round = far;
    const circles = [...loops]
        .sort((a, b) => a.at - b.at)
        .map(({ at, radius }) => ({ at: at * round, radius, starts: 0 }));
    let added = 0;
    for (const circle of circles) {
        circle.starts = circle.at + added;
        added += Math.PI * 2 * circle.radius;
    }
    const whole = round + added;

    /** The course without its circles. */
    function ground(distance: number): Spot {
        const d = ((distance % round) + round) % round;
        let [low, high] = [0, marks.length - 1];
        while (high - low > 1) {
            const middle = (low + high) >> 1;
            if (marks[middle].far <= d) low = middle;
            else high = middle;
        }
        const [a, b] = [marks[low], marks[high]];
        const part = (d - a.far) / (b.far - a.far || 1);
        return add(a, add(b, a, -1), part);
    }
    function frame(distance: number) {
        const at = ground(distance);
        const way = add(ground(distance + 1), ground(distance - 1), -1);
        const long = Math.hypot(way.x, way.y, way.z) || 1;
        const forward = add(NOWHERE, way, 1 / long);
        const flat = Math.hypot(forward.x, forward.y) || 1;
        const up = {
            x: (-forward.z * forward.x) / flat,
            y: (-forward.z * forward.y) / flat,
            z: flat,
        };
        return { at, forward, up, right: rightOf(forward) };
    }
    /** The distance without circles, and how far around a circle it is. */
    function split(distance: number) {
        const laps = Math.floor(distance / whole);
        const d = distance - laps * whole;
        let before = 0;
        for (const { starts, radius } of circles) {
            const long = Math.PI * 2 * radius;
            if (d < starts) break;
            if (d < starts + long)
                return {
                    base: laps * round + starts - before,
                    turn: (d - starts) / radius,
                    radius,
                };
            before += long;
        }
        return { base: laps * round + d - before, turn: 0, radius: 0 };
    }

    return {
        /** Arena units once around, with its circles. */
        length: whole,
        /** Arena units from the start to where a view of the part `at` begins, with the circles before it. */
        after: (at: number) =>
            circles.reduce(
                (sum, circle) =>
                    circle.at < at * round
                        ? sum + Math.PI * 2 * circle.radius
                        : sum,
                at * round,
            ),
        /** Where it is after this distance, and which way it goes there. */
        at(distance: number) {
            const { base, turn, radius } = split(distance);
            const { at, forward, up, right } = frame(base);
            if (!radius) return { at, forward, up, right };
            const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
            return {
                at: add(add(at, forward, sin * radius), up, (1 - cos) * radius),
                forward: add(add(NOWHERE, forward, cos), up, sin),
                up: add(add(NOWHERE, up, cos), forward, -sin),
                right,
            };
        },
        /** The same for a camera, which doesn't go over its own head, and doesn't jerk. */
        calm(distance: number) {
            let base = 0;
            let lift = 0;
            const all = [-10, -7.5, -5, -2.5, 0, 2.5, 5, 7.5, 10];
            for (const off of all) {
                const { base: one, turn, radius } = split(distance + off);
                base += one / all.length;
                lift += ((1 - Math.cos(turn)) * radius * 0.6) / all.length;
            }
            const made = frame(base);
            return { ...made, at: add(made.at, UP, lift) };
        },
    };
}
const UP: Spot = { x: 0, y: 0, z: 1 };

/** Ahead, to the right and up, along the course. */
type Lie = { ahead: number; right: number; up: number };
const mix = (parts: readonly (readonly [Lie, number])[]): Lie => {
    const sum = { ahead: 0, right: 0, up: 0 };
    for (const [lie, much] of parts) {
        sum.ahead += lie.ahead * much;
        sum.right += lie.right * much;
        sum.up += lie.up * much;
    }
    return sum;
};

const SWINGS = 45;
/** How quickly the flyer leans into a turn, each second. */
const LEANS = 9;
/** Seconds that a roll takes. */
const ROLL = 0.75;

/**
 * Keeps track of one flight: where everything in a flat game is in the world, and where the
 * camera is. `createScene3D` makes one when its options have a `flight`.
 */
export function createFlight(options: FlightOptions, arena: GameSpec['arena']) {
    const { follows, speed, views, things, swings = SWINGS, rolls } = options;
    const course = createCourse(options.course);
    const around = course.length / speed;
    if (views[0]?.from !== 0)
        throw new TypeError('Invalid flight: expected a first view from 0');
    let born = new Map<number, number>();
    let tick = 0;
    let own: Lie = { ahead: 0, right: 0, up: 0 };
    let lean = { right: 0, up: 0 };
    let eased = { ...own };
    let fresh = true;
    let rolling = 0;
    let side = 1;

    /** How much each view counts now. */
    function weights(): [FlightView, number][] {
        const now = ((tick % around) + around) % around;
        let i = views.length - 1;
        while (views[i].from > now) i--;
        const { view, from } = views[i];
        const part = smooth((now - from) / swings);
        // The very first view has nothing to come from.
        if (part >= 1 || tick < swings) return [[view, 1]];
        const { view: was } = views[(i + views.length - 1) % views.length];
        return [
            [was, 1 - part],
            [view, part],
        ];
    }
    /** What a place in the window means in a view. */
    function lie({ x, y }: Point, view: FlightView): Lie {
        const across = x - arena.width / 2;
        const high = arena.height / 2 - y;
        if (view === 'side') return { ahead: across, right: 0, up: high };
        if (view === 'above') return { ahead: high, right: across, up: 0 };
        return { ahead: 0, right: across, up: high };
    }
    const blended = (at: Point) =>
        mix(weights().map(([view, much]) => [lie(at, view), much] as const));
    function spot({ ahead, right, up }: Lie) {
        const here = course.at(tick * speed + ahead);
        return {
            ...here,
            at: add(add(here.at, here.right, right), here.up, up),
        };
    }

    return {
        /** Ticks once around the course. */
        lap: around,
        /** Goes back to the start of the course. */
        reset() {
            born = new Map();
            tick = 0;
            fresh = true;
            rolling = 0;
        },
        /** Call after each tick, to know when everything was born. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            const known = new Map<number, number>();
            for (const { id } of before.entities)
                known.set(id, born.get(id) ?? 0);
            for (const { id } of after.entities)
                known.set(id, known.get(id) ?? after.tick);
            born = known;
            if (rolls && after.counters[rolls] > before.counters[rolls]) {
                if (rolling <= 0) side = -side;
                rolling = 1;
            }
        },
        /** Moves on to this frame. Call it before `pose` and `camera`. */
        move(frame: Pick<Frame, 'entities' | 'tick' | 'seconds'>) {
            const ticks = frame.tick - tick;
            tick = frame.tick;
            const flyer = frame.entities.find(({ kind }) => kind === follows);
            if (flyer) {
                const next = blended(flyer.at);
                if (fresh) {
                    eased = { ...next };
                    lean = { right: 0, up: 0 };
                } else if (ticks > 0) {
                    const part = 1 - Math.exp(-LEANS * frame.seconds);
                    const rate = (to: number, from: number) =>
                        (to - from) / ticks / speed;
                    lean = {
                        right:
                            lean.right +
                            (rate(next.right, own.right) - lean.right) * part,
                        up: lean.up + (rate(next.up, own.up) - lean.up) * part,
                    };
                }
                own = next;
                const part = 1 - Math.exp(-4 * frame.seconds);
                eased = mix([
                    [eased, 1 - part],
                    [own, part],
                ]);
                fresh = false;
            }
            if (ticks > 0)
                rolling = Math.max(0, rolling - frame.seconds / ROLL);
        },
        /** Where an entity is in the world now. */
        pose({ id, kind, at }: GameSnapshot['entities'][number]): Pose {
            if (kind === follows)
                return {
                    ...spot(own),
                    turn: {
                        right: Math.atan(lean.right) * 0.4,
                        up: Math.atan(lean.up) * 0.6,
                        lean:
                            Math.atan(lean.right) * 1.1 +
                            side *
                                smooth(1 - rolling) *
                                (rolling ? 1 : 0) *
                                Math.PI *
                                2,
                    },
                };
            const thing = things[kind];
            const place = thing ? lie(at, thing.view) : blended(at);
            if (thing?.ahead !== undefined)
                place.ahead +=
                    (thing.ahead - (tick - (born.get(id) ?? 0))) * speed;
            return { ...spot(place), turn: { right: 0, up: 0, lean: 0 } };
        },
        /** Where in the world a place in the window is now, such as for a burst. */
        spot: (at: Point): Spot => spot(blended(at)).at,
        /**
         * Where the camera is and what it looks at. `tall` and `wide` are how far the picture
         * reaches from its middle, one unit away. The whole window always fits.
         */
        camera(tall: number, wide: number): Readonly<{ eye: Spot; to: Spot }> {
            const far = Math.max(
                (arena.height / 2 + 2) / tall,
                (arena.width / 2 + 1.5) / wide,
            );
            const { right, up } = eased;
            const eyes: Record<FlightView, readonly [Lie, Lie]> = {
                // It goes only part of the way with the flyer, so that what comes on the other side stays in sight.
                behind: [
                    {
                        ahead: -0.7 * far,
                        right: right * 0.42,
                        up: up * 0.66 + 0.14 * far,
                    },
                    { ahead: 0.6 * far, right: right * 0.42, up: up * 0.62 },
                ],
                // A little from behind, to see farther ahead.
                side: [
                    { ahead: -0.4 * far, right: 0.9 * far, up: 0.12 * far },
                    { ahead: -0.5, right: 0, up: 0 },
                ],
                above: [
                    { ahead: -0.2 * far, right: 0, up: 0.98 * far },
                    { ahead: -0.5, right: 0, up: 0 },
                ],
            };
            const now = weights();
            const here = course.calm(tick * speed);
            const put = (which: 0 | 1) => {
                const at = mix(
                    now.map(([view, much]) => [eyes[view][which], much]),
                );
                return add(
                    add(
                        add(here.at, here.forward, at.ahead),
                        here.right,
                        at.right,
                    ),
                    here.up,
                    at.up,
                );
            };
            return { eye: put(0), to: put(1) };
        },
    };
}
