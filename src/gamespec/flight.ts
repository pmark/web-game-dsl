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
 * @ideas flight around an island; roller coaster; airstrip to start and land on; race track in the air
 * @example { corners: [{ x: 0, y: 50, z: 12 }, { x: 50, y: 0, z: 16 }, { x: 100, y: 50, z: 12 }, { x: 50, y: 100, z: 14 }] }
 */
export type CoursePlan = Readonly<{
    /** Where it goes through, at least 3. */
    corners: readonly Spot[];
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
 * @ideas flight game for small children; rail shooter; take off from an airstrip and land; landing gear; camera that changes from behind to the side to above; 2D game in a 3D world; stunt plane; endless runner in 3D; space tunnel; three-quarter camera; aiming dots; speed boost with afterburners; landing on a runway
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
        /** How much of the thumb's way the flyer goes, from 0, where it keeps to the course, to 1. Defaults to 1. */
        thumb?: number;
        /** How far away the camera is, as a part of its usual distance. Defaults to 1. */
        close?: number;
        /** Only for `side`: how far the camera is around from straight behind, in degrees. Defaults to 78. From 40 to 60 is a three-quarter view, which shows more of the world. */
        round?: number;
        /** Only for `side`: how far ahead of the window's middle the camera looks. For a flyer that keeps to the back of the window. Defaults to 0. */
        looks?: number;
        /** Only for `side`: how far above the flyer the camera is, in degrees. Defaults to 5. */
        high?: number;
        /** Only for `side`: how much of the flyer's way up and down the camera goes along, from 0 to 1. Defaults to 0. */
        rises?: number;
        /** How much higher everything is than the course, in arena units. For a landing, where the course is on the ground and the flyer comes down to it. Defaults to 0. */
        lift?: number;
    }>[];
    /** Dots ahead of the flyer that show where it is going, while the view is `side`. What they go through, it will reach. */
    aims?: Readonly<{
        /** A CSS color. */
        color: string;
        /** How many dots. */
        count: number;
        /** From one dot to the next. The first is this far ahead, too. */
        gap: number;
        /** How wide a dot is. */
        size: number;
    }>;
    /** The flight begins when the run enters this state. Before that it waits at the start. Ticks in `views` and `wheels` count from there. Without it, it begins at once. */
    starts?: string;
    /** Flies once around only, and starts and ends standing still. Things only stand still in the world while it goes at full speed. */
    strip?: Readonly<{
        /** Ticks until it is at full speed. */
        takeoff: number;
        /** Ticks from full speed until it stands still. */
        landing: number;
        /** Goes this many times faster at the end of the takeoff, and is back at full speed so many ticks later. The camera falls behind meanwhile, and sees wider. */
        rush?: Readonly<{
            /** How many times faster, such as 3. */
            times: number;
            /** Ticks from there until it is at full speed again. */
            ticks: number;
        }>;
    }>;
    /** When parts of the flyer with `folds` fold in and come out again, such as wheels. It leaves no smoke while they are out. */
    wheels?: Readonly<{
        /** The tick when they begin to fold in. */
        up: number;
        /** The tick when they begin to come out. */
        down: number;
        /** Ticks that it takes. Defaults to 40. */
        takes?: number;
    }>;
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
    /** How far its wheels and other parts with `folds` are folded in, from 0 to 1. */
    fold: number;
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
export function createCourse({ corners }: CoursePlan) {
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
    return {
        /** Arena units once around. */
        length: round,
        /** Where it is after this distance, and which way it goes there. */
        at: (distance: number) => frame(distance),
    };
}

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
    const {
        follows,
        speed,
        views,
        things,
        swings = SWINGS,
        rolls,
        starts,
        strip,
        wheels,
    } = options;
    const course = createCourse(options.course);
    const rushes = strip?.rush ?? { times: 1, ticks: 1 };
    /** How far it is once it is back at full speed, compared with one that had it all along. */
    const gains = strip
        ? speed *
          ((rushes.times * strip.takeoff) / 2 -
              strip.takeoff +
              ((rushes.times - 1) * rushes.ticks) / 2)
        : 0;
    /** Ticks for all of it. */
    const lasts =
        (course.length - gains) / speed + (strip ? strip.landing / 2 : 0);
    const invalid = (what: string): never => {
        throw new TypeError(`Invalid flight: expected ${what}`);
    };
    if (!(speed > 0)) invalid('a speed over 0');
    if (views[0]?.from !== 0) invalid('a first view from 0');
    views.forEach(({ view, from }, i) => {
        if (!['behind', 'side', 'above'].includes(view))
            invalid(`a view of behind, side or above, not "${view}"`);
        // Only two views can be mixed at a time.
        if (i > 0 && from < views[i - 1].from + (i > 1 ? swings : 0))
            invalid(`views at least ${swings} ticks apart, as \`swings\` says`);
    });
    let born = new Map<number, number>();
    let tick = 0;
    /** The tick when it began. */
    let began = starts === undefined ? 0 : Number.POSITIVE_INFINITY;
    let own: Lie = { ahead: 0, right: 0, up: 0 };
    let lean = { right: 0, up: 0 };
    let eased = { ...own };
    let fresh = true;
    let rolling = 0;
    let side = 1;

    /** Ticks since it began. */
    const flown = () => Math.max(0, tick - began);
    /** How far along the course the window is. */
    function gone(): number {
        const now = flown();
        if (!strip) return now * speed;
        const { takeoff, landing } = strip;
        const left = Math.max(0, lasts - now);
        if (now < takeoff)
            return (speed * rushes.times * now * now) / (2 * takeoff);
        // Just short of the end, which is also the start.
        if (left < landing)
            return course.length - (speed * left * left) / (2 * landing);
        // What is left of the rush sinks as `smooth` rises, and this is all of it until now.
        const part = Math.min(1, (now - takeoff) / rushes.ticks);
        const more = part - part ** 3 + part ** 4 / 2;
        return (
            speed *
            ((rushes.times * takeoff) / 2 +
                now -
                takeoff +
                (rushes.times - 1) * rushes.ticks * more)
        );
    }
    /** How much of the rush there is now, from 0 to 1. */
    function rush(): number {
        if (!strip?.rush) return 0;
        const now = flown() - strip.takeoff;
        return now < 0
            ? smooth(1 + now / strip.takeoff)
            : 1 - smooth(now / rushes.ticks);
    }
    /** How far the wheels are folded in. */
    function fold(): number {
        if (!wheels) return 0;
        const { up, down, takes = 40 } = wheels;
        return (
            smooth((flown() - up) / takes) - smooth((flown() - down) / takes)
        );
    }

    /** The views that count now, and how much. */
    function weights() {
        const now = strip ? flown() : flown() % lasts;
        let i = views.length - 1;
        while (views[i].from > now) i--;
        const part = smooth((now - views[i].from) / swings);
        // The very first view has nothing to come from.
        if (part >= 1 || (i === 0 && flown() < swings))
            return [[views[i], 1] as const];
        return [
            [views[(i + views.length - 1) % views.length], 1 - part] as const,
            [views[i], part] as const,
        ];
    }
    /** What a place in the window means in a view. */
    function lie({ x, y }: Point, view: FlightView, thumb = 1): Lie {
        const across = (x - arena.width / 2) * thumb;
        const high = (arena.height / 2 - y) * thumb;
        if (view === 'side') return { ahead: across, right: 0, up: high };
        if (view === 'above') return { ahead: high, right: across, up: 0 };
        return { ahead: 0, right: across, up: high };
    }
    const blended = (at: Point) =>
        mix(
            weights().map(([{ view, thumb, lift = 0 }, much]) => {
                const { ahead, right, up } = lie(at, view, thumb);
                return [{ ahead, right, up: up + lift }, much] as const;
            }),
        );
    function spot({ ahead, right, up }: Lie) {
        const here = course.at(gone() + ahead);
        return {
            ...here,
            at: add(add(here.at, here.right, right), here.up, up),
        };
    }

    return {
        /** Ticks for the whole flight, or once around a course without a `strip`. */
        lasts,
        /** Goes back to the start of the course. */
        reset() {
            born = new Map();
            tick = 0;
            began = starts === undefined ? 0 : Number.POSITIVE_INFINITY;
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
            if (starts && after.state === starts && began > after.tick)
                // A run can also begin in that state.
                began = before.state === starts ? before.tick : after.tick;
            if (rolls && after.counters[rolls] > before.counters[rolls]) {
                // One at a time, or it would snap back.
                if (rolling <= 0) {
                    side = -side;
                    rolling = 1;
                }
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
                    fold: fold(),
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
            return {
                ...spot(place),
                fold: 0,
                turn: { right: 0, up: 0, lean: 0 },
            };
        },
        /** Where in the world a place in the window is now, such as for a burst. */
        spot: (at: Point): Spot => spot(blended(at)).at,
        /** Where the dots are that show the way, and how large they are now, from 0 to 1. */
        aims(): { at: Spot; much: number }[] {
            const much = weights().reduce(
                (sum, [{ view }, part]) => sum + (view === 'side' ? part : 0),
                0,
            );
            const { count = 0, gap = 1 } = options.aims ?? {};
            return Array.from({ length: much > 0.5 ? count : 0 }, (_, i) => ({
                at: spot({ ...own, ahead: own.ahead + (i + 1) * gap }).at,
                much: (2 * much - 1) * (1 - (0.6 * i) / count),
            }));
        },
        /** How much of the takeoff's rush there is now, from 0 to 1. */
        rush,
        /**
         * Where the camera is and what it looks at. `tall` and `wide` are how far the picture
         * reaches from its middle, one unit away. The whole window always fits.
         */
        camera(tall: number, wide: number): Readonly<{ eye: Spot; to: Spot }> {
            const usual = Math.max(
                (arena.height / 2 + 2) / tall,
                (arena.width / 2 + 1.5) / wide,
            );
            const { right, up } = eased;
            const eyes = (
                far: number,
                {
                    round = 78,
                    high = 5,
                    rises = 0,
                    looks = 0,
                }: FlightOptions['views'][number],
            ): Record<FlightView, readonly [Lie, Lie]> => {
                const [around, over] = [round, high].map(
                    (one) => (one * Math.PI) / 180,
                );
                return {
                    // It goes only part of the way with the flyer, so that what comes on the other side stays in sight.
                    behind: [
                        {
                            ahead: -0.7 * far,
                            right: right * 0.42,
                            up: up * 0.66 + 0.14 * far,
                        },
                        {
                            ahead: 0.6 * far,
                            right: right * 0.42,
                            up: up * 0.62,
                        },
                    ],
                    // A little from behind and above, so that a hoop looks round.
                    side: [
                        {
                            ahead:
                                looks - far * Math.cos(around) * Math.cos(over),
                            right: far * Math.sin(around) * Math.cos(over),
                            up: up * rises + far * Math.sin(over),
                        },
                        { ahead: looks, right: 0, up: up * rises },
                    ],
                    above: [
                        { ahead: -0.2 * far, right: 0, up: 0.98 * far },
                        { ahead: -0.5, right: 0, up: 0 },
                    ],
                };
            };
            const now = weights();
            const here = course.at(gone());
            const looking = (which: 0 | 1) =>
                mix(
                    now.map(([one, much]) => [
                        eyes(usual * (one.close ?? 1), one)[one.view][which],
                        much,
                    ]),
                );
            // Halfway from one view to the next, it watches the flyer from farther off, or the flyer would leave the picture.
            const half = 4 * now[0][1] * (1 - now[0][1]);
            const to = mix([
                [looking(1), 1 - half],
                [own, half],
            ]);
            // In a rush the flyer pulls away.
            const more = half * 0.35 + rush() * 0.6;
            const eye = mix([
                [looking(0), 1 + more],
                [to, -more],
            ]);
            const put = ({ ahead, right, up }: Lie) =>
                add(
                    add(add(here.at, here.forward, ahead), here.right, right),
                    here.up,
                    up,
                );
            return { eye: put(eye), to: put(to) };
        },
    };
}
