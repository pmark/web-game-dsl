import { describe, expect, it } from '@jest/globals';
import {
    type FlightOptions,
    type FlightView,
    type Spot,
    createCourse,
    createFlight,
} from '../gamespec/flight';

const corners = [
    { x: 0, y: 60, z: 12 },
    { x: 60, y: 0, z: 18 },
    { x: 120, y: 60, z: 12 },
    { x: 60, y: 120, z: 14 },
];
const less = (a: Spot, b: Spot) => ({
    x: a.x - b.x,
    y: a.y - b.y,
    z: a.z - b.z,
});
const dot = (a: Spot, b: Spot) => a.x * b.x + a.y * b.y + a.z * b.z;
const long = (a: Spot) => Math.sqrt(dot(a, a));

describe('course', () => {
    const course = createCourse({ corners });

    it('goes on as far as it says, around and around, and never jumps', () => {
        for (let d = -30; d < course.length * 2; d += 0.5) {
            const [a, b] = [course.at(d), course.at(d + 0.5)];
            expect(long(less(b.at, a.at))).toBeGreaterThan(0.4);
            expect(long(less(b.at, a.at))).toBeLessThan(0.56);
            expect(dot(a.forward, a.up)).toBeCloseTo(0);
            expect(dot(a.right, a.up)).toBeCloseTo(0);
            expect(long(a.up)).toBeCloseTo(1);
        }
    });

    it('needs three corners', () => {
        expect(() => createCourse({ corners: corners.slice(2) })).toThrow(
            /at least 3 corners/,
        );
    });
});

const arena = { width: 20, height: 28 };
const flightIn = (view: FlightView, more: Partial<FlightOptions> = {}) =>
    createFlight(
        {
            follows: 'jet',
            speed: 0.4,
            course: { corners },
            views: [{ from: 0, view }],
            things: { hoop: { view }, far: { view, ahead: 100 } },
            ...more,
        },
        arena,
    );
const one = (kind: string, x: number, y: number, id = 1) => ({
    id,
    kind,
    radius: 1,
    at: { x, y },
});
const shot = (tick: number, entities: ReturnType<typeof one>[] = []) => ({
    tick,
    entities,
    seconds: 1 / 30,
    status: 'running' as const,
    counters: { hoops: 0 },
    left: [],
});
type Now = Parameters<ReturnType<typeof createFlight>['ticked']>[0];

describe('flight', () => {
    const TALL = Math.tan((25 * Math.PI) / 180);
    const WIDE = TALL * (20 / 28);
    /** Where a place in the world is in the picture, from -1 to 1 both ways. */
    function onScreen(flight: ReturnType<typeof flightIn>, at: Spot) {
        const { eye, to } = flight.camera(TALL, WIDE);
        const look = less(to, eye);
        const ahead = {
            x: look.x / long(look),
            y: look.y / long(look),
            z: look.z / long(look),
        };
        const flat = Math.hypot(ahead.x, ahead.y);
        const right = { x: -ahead.y / flat, y: ahead.x / flat, z: 0 };
        const up = {
            x: (-ahead.z * ahead.x) / flat,
            y: (-ahead.z * ahead.y) / flat,
            z: flat,
        };
        const off = less(at, eye);
        const deep = dot(off, ahead);
        return {
            x: dot(off, right) / deep / WIDE,
            y: dot(off, up) / deep / TALL,
            deep,
        };
    }

    it.each(['behind', 'side', 'above'] as const)(
        'keeps the flyer in the picture, and goes where the thumb goes, from %s',
        (view) => {
            const place = (x: number, y: number) => {
                const flight = flightIn(view);
                const jet = one('jet', x, y);
                for (let i = 0; i < 90; i++) flight.move(shot(i, [jet]));
                return onScreen(flight, flight.pose(jet).at);
            };
            for (const x of [1.2, 10, 18.8])
                for (const y of [1.2, 14, 26.8]) {
                    const seen = place(x, y);
                    expect(seen.deep).toBeGreaterThan(5);
                    expect(Math.abs(seen.x)).toBeLessThan(0.97);
                    expect(Math.abs(seen.y)).toBeLessThan(0.97);
                }
            expect(place(15, 14).x).toBeGreaterThan(place(5, 14).x + 0.1);
            expect(place(10, 7).y).toBeGreaterThan(place(10, 21).y + 0.1);
        },
    );

    it.each(['behind', 'side', 'above'] as const)(
        'lets a thing come closer until it is at its place, from %s',
        (view) => {
            const flight = flightIn(view);
            const far = one('far', 12, 9, 7);
            flight.ticked(shot(4) as Now, shot(5, [far]) as Now);
            const places = [5, 55, 105].map((tick) => {
                flight.move(shot(tick, [far]));
                return flight.pose(far).at;
            });
            // It stands still in the world, and the window comes to it.
            expect(long(less(places[2], places[0]))).toBeLessThan(0.01);
            const hoop = one('hoop', 12, 9, 8);
            expect(long(less(flight.pose(hoop).at, places[2]))).toBeLessThan(
                0.01,
            );
        },
    );

    it('swings from one view to the next without a jump', () => {
        const flight = flightIn('behind', {
            views: [
                { from: 0, view: 'behind' },
                { from: 200, view: 'side' },
                { from: 400, view: 'above' },
            ],
        });
        const jet = one('jet', 16, 5);
        let was: { eye: Spot; at: Spot } | undefined;
        for (let tick = 0; tick < flight.lasts * 2; tick++) {
            flight.move(shot(tick, [jet]));
            const now = {
                eye: flight.camera(TALL, WIDE).eye,
                at: flight.pose(jet).at,
            };
            if (was && tick > 60) {
                expect(long(less(now.eye, was.eye))).toBeLessThan(2.4);
                expect(long(less(now.at, was.at))).toBeLessThan(1.4);
            }
            was = now;
        }
    });

    it('keeps the flyer in the picture while the camera swings, also when it is close', () => {
        const flight = flightIn('behind', {
            swings: 70,
            views: [
                { from: 0, view: 'behind', thumb: 0, close: 0.48 },
                {
                    from: 200,
                    view: 'side',
                    round: 50,
                    high: 12,
                    rises: 0.4,
                    looks: 1.5,
                    close: 0.9,
                },
                {
                    from: 400,
                    view: 'side',
                    round: 28,
                    high: 14,
                    rises: 0.6,
                    looks: -1.5,
                    close: 0.62,
                    lift: 9,
                },
            ],
        });
        const jet = one('jet', 7, 14);
        for (let tick = 0; tick < 600; tick++) {
            flight.move(shot(tick, [jet]));
            const seen = onScreen(flight, flight.pose(jet).at);
            expect(seen.deep).toBeGreaterThan(5);
            expect(Math.abs(seen.x)).toBeLessThan(0.7);
            expect(Math.abs(seen.y)).toBeLessThan(0.7);
        }
    });

    it('waits, takes off, and stands still again where it began', () => {
        const flight = flightIn('behind', {
            starts: 'flying',
            strip: { takeoff: 100, landing: 100 },
            wheels: { up: 120, down: 700, takes: 40 },
            views: [{ from: 0, view: 'behind', thumb: 0 }],
        });
        const jet = one('jet', 7, 14);
        const at = (tick: number) => {
            flight.move(shot(tick, [jet]));
            return flight.pose(jet);
        };
        const start = at(0).at;
        expect(long(less(at(50).at, start))).toBeCloseTo(0);
        flight.ticked(
            { ...shot(50, [jet]), state: 'ready' } as Now,
            { ...shot(51, [jet]), state: 'flying' } as Now,
        );
        let was = at(51).at;
        let speed = 0;
        for (let now = 1; now <= flight.lasts; now++) {
            const { at: is, fold } = at(51 + now);
            const step = long(less(is, was));
            // It never lurches, and is as fast as it should be in between.
            expect(Math.abs(step - speed)).toBeLessThan(0.05);
            if (now > 110 && now < flight.lasts - 110)
                expect(step).toBeGreaterThan(0.33);
            if (now < 120 || now > 740) expect(fold).toBeCloseTo(0);
            if (now > 160 && now < 700) expect(fold).toBeCloseTo(1);
            [was, speed] = [is, step];
        }
        expect(speed).toBeLessThan(0.02);
        expect(long(less(at(5000).at, start))).toBeLessThan(0.1);
    });

    it('hovers for as long as the rules say, without a jerk, and everything stays in its place', () => {
        const flight = flightIn('behind', {
            starts: 'flying',
            strip: { takeoff: 20, landing: 60 },
            hovers: { states: ['rescue'], eases: 40 },
            wheels: {
                up: 20,
                down: { state: 'landing', after: 10 },
                takes: 20,
            },
            views: [
                { from: 0, view: 'behind' },
                { from: { state: 'rescue' }, view: 'above', lift: 4 },
                { from: { state: 'onward' }, view: 'behind' },
            ],
        });
        // The same flight, once with a short stop and once with a long one.
        const run = (leaves: number) => {
            flight.reset();
            const jet = one('jet', 10, 14);
            const things = [
                { ...one('far', 6, 20, 2), born: 40 },
                { ...one('far', 6, 20, 3), born: 180 },
                { ...one('hoop', 6, 20, 4), born: 245 },
                { ...one('far', 6, 20, 5), born: leaves },
                // In the middle of the stop, when nobody knows how long it lasts.
                { ...one('far', 6, 20, 6), born: 250 },
                // Just when it stops.
                { ...one('far', 6, 20, 7), born: 200 },
            ];
            const stateAt = (tick: number) =>
                tick < 1
                    ? 'ready'
                    : tick < 200
                      ? 'flying'
                      : tick < leaves
                          ? 'rescue'
                          : tick < leaves + 200
                              ? 'onward'
                              : 'landing';
            const at = (tick: number) =>
                ({
                    ...shot(tick, [
                        jet,
                        ...things.filter(({ born }) => born <= tick),
                    ]),
                    state: stateAt(tick),
                }) as Now;
            let was: Spot | undefined;
            let speed = 0;
            const places = new Map<number, Spot>();
            const folds: number[] = [];
            const total = Math.ceil(flight.lasts) + leaves - 200 + 40;
            for (let tick = 1; tick <= total; tick++) {
                flight.ticked(at(tick - 1), at(tick));
                flight.move(shot(tick, at(tick).entities as never));
                const { at: is, fold } = flight.pose(jet);
                folds.push(fold);
                const step = was ? long(less(is, was)) : 0;
                // The camera's lift moves it too, a little.
                expect(Math.abs(step - speed)).toBeLessThan(0.12);
                if (tick > 246 && tick <= leaves)
                    expect(step).toBeLessThan(0.05);
                [was, speed] = [is, step];
                for (const thing of things) {
                    if (thing.born > tick) continue;
                    const place = flight.pose(thing).at;
                    const before = places.get(thing.id) ?? place;
                    // A `hoop` without an `ahead` goes along.
                    if (thing.kind === 'far' && tick < total - 110)
                        expect(long(less(place, before))).toBeLessThan(0.01);
                    places.set(thing.id, before);
                }
            }
            expect(speed).toBeLessThan(0.05);
            expect(folds[leaves]).toBeCloseTo(1);
            expect(folds[total - 1]).toBeCloseTo(0);
            return was as Spot;
        };
        expect(long(less(run(300), run(620)))).toBeLessThan(0.1);
    });

    it('needs time to stop in the air', () => {
        expect(() =>
            flightIn('behind', { hovers: { states: ['rescue'], eases: 0 } }),
        ).toThrow(/eases/);
    });

    it('can keep the camera behind as low as the flyer', () => {
        const over = (high?: number) => {
            const flight = flightIn('behind', {
                views: [{ from: 0, view: 'behind', high }],
            });
            flight.move(shot(1, [one('jet', 10, 14)]));
            const { eye, to } = flight.camera(0.5, 0.35);
            return less(eye, to).z / long(less(eye, to));
        };
        expect(over(0)).toBeLessThan(over() - 0.05);
        expect(over(20)).toBeGreaterThan(over() + 0.1);
    });

    it('changes the view in a state of any lap, and in the state that the run begins in', () => {
        const eyes = (more: Partial<FlightOptions>, begins: string) => {
            const flight = flightIn('behind', more);
            const jet = one('jet', 10, 14);
            const late = Math.ceil(flight.lasts) + 100;
            const at = (tick: number) =>
                ({
                    ...shot(tick, [jet]),
                    state: tick < late ? begins : 'late',
                }) as Now;
            const heights: number[] = [];
            for (let tick = 1; tick < late + 200; tick++) {
                flight.ticked(at(tick - 1), at(tick));
                flight.move(shot(tick, [jet]));
                const { eye, to } = flight.camera(0.5, 0.35);
                heights.push(less(eye, to).z / long(less(eye, to)));
            }
            return { before: heights[late - 10], after: heights[late + 150] };
        };
        // From above, the camera looks straight down.
        const lap = eyes(
            {
                views: [
                    { from: 0, view: 'behind' },
                    { from: { state: 'late' }, view: 'above' },
                ],
            },
            'early',
        );
        expect(lap.before).toBeLessThan(0.6);
        expect(lap.after).toBeGreaterThan(0.9);
        const first = eyes(
            {
                views: [
                    { from: 0, view: 'behind' },
                    { from: { state: 'early' }, view: 'above' },
                ],
            },
            'early',
        );
        expect(first.before).toBeGreaterThan(0.9);
    });

    it('rushes off faster than it flies later, without a jerk', () => {
        const flight = flightIn('behind', {
            strip: { takeoff: 24, rush: { times: 3, ticks: 90 }, landing: 70 },
        });
        const jet = one('jet', 10, 14);
        let was: Spot | undefined;
        let speed = 0;
        let top = 0;
        for (let tick = 0; tick <= flight.lasts; tick++) {
            flight.move(shot(tick, [jet]));
            const { at } = flight.pose(jet);
            const step = was ? long(less(at, was)) : 0;
            expect(Math.abs(step - speed)).toBeLessThan(0.08);
            if (tick > 130 && tick < flight.lasts - 80)
                expect(step).toBeLessThan(0.42);
            top = Math.max(top, step);
            [was, speed] = [at, step];
        }
        expect(top).toBeGreaterThan(1);
        expect(speed).toBeLessThan(0.02);
        expect(flight.rush()).toBe(0);
    });

    it('refuses views that it could not swing between, and wrong names', () => {
        const views = (...from: number[]) => ({
            views: from.map((one) => ({ from: one, view: 'side' as const })),
        });
        expect(() => flightIn('side', views(0, 100, 120))).toThrow(/45 ticks/);
        expect(() => flightIn('side', views(0, 100, 145))).not.toThrow();
        expect(() => flightIn('side', views(9))).toThrow(/first view/);
        expect(() => flightIn('side', { speed: 0 })).toThrow(/speed/);
        expect(() => flightIn('front' as FlightView)).toThrow(/front/);
    });

    it('also begins when the run starts in its state', () => {
        const flight = flightIn('side', { starts: 'flying' });
        const jet = one('jet', 10, 14);
        const now = (tick: number) =>
            ({ ...shot(tick, [jet]), state: 'flying' }) as Now;
        flight.move(shot(0, [jet]));
        const start = flight.pose(jet).at;
        flight.ticked(now(0), now(1));
        flight.move(shot(20, [jet]));
        expect(long(less(flight.pose(jet).at, start))).toBeGreaterThan(6);
    });

    it('has its sights where its nose points, near and far', () => {
        const flight = flightIn('behind', { sights: {} });
        const jet = (x: number) => one('jet', x, 14);
        flight.move(shot(0, [jet(10)]));
        const middle = flight.pose(jet(10)).at;
        const level = flight.sights([jet(10)]);
        // By default as far away as 0.43 and 1 times the arena's width.
        expect(long(less(level.at[0], middle))).toBeCloseTo(8.6, 0);
        expect(long(less(level.at[1], middle))).toBeCloseTo(20, 0);
        expect(level.much).toBe(1);
        for (let i = 1; i < 12; i++) flight.move(shot(i, [jet(10 + i * 0.4)]));
        const now = [jet(14.4)];
        const { at, forward, up } = flight.pose(now[0]);
        const right = {
            x: -forward.y,
            y: forward.x,
            z: 0,
        };
        const [near, far] = flight
            .sights(now)
            .at.map((spot) => dot(less(spot, at), right));
        expect(near).toBeGreaterThan(1);
        expect(far).toBeGreaterThan(near * 1.7);
        expect(dot(up, right)).toBeCloseTo(0);
        // The camera leans with it, but only a little.
        expect(flight.tilt()).toBeGreaterThan(0.03);
        expect(flight.tilt()).toBeLessThan(0.3);
    });

    it('says when its nose is on something that comes, and only then', () => {
        const flight = flightIn('behind', { sights: {} });
        const jet = one('jet', 10, 14);
        const locked = (x: number, tick: number) => {
            const far = one('far', x, 14, 2);
            flight.reset();
            flight.ticked(shot(0, [jet]) as Now, shot(1, [jet, far]) as Now);
            flight.move(shot(tick, [jet, far]));
            return flight.sights([jet, far]).locked;
        };
        // It arrives at tick 101, and goes 0.4 each tick.
        expect(locked(10, 40)).toBe(true);
        expect(locked(10, 10)).toBe(false);
        expect(locked(10, 110)).toBe(false);
        expect(locked(15, 40)).toBe(false);
    });

    it('has no sights where the thumb does nothing, and none for a landing', () => {
        const much = (more: object) => {
            const flight = flightIn('behind', {
                sights: {},
                views: [{ from: 0, view: 'behind', ...more }],
            });
            flight.move(shot(1, [one('jet', 10, 14)]));
            return flight.sights([]).much;
        };
        expect(much({})).toBe(1);
        expect(much({ thumb: 0 })).toBe(0);
        expect(much({ lift: 5 })).toBe(0);
        const without = flightIn('behind');
        without.move(shot(1, [one('jet', 10, 14)]));
        expect(without.sights([]).much).toBe(0);
    });

    it('goes along with only part of the way, so the flyer moves on the screen', () => {
        const moves = (rides?: number) => {
            const flight = flightIn('behind', {
                views: [
                    {
                        from: 0,
                        view: 'behind',
                        ...(rides === undefined ? {} : { rides }),
                    },
                ],
            });
            const eye = (x: number) => {
                flight.reset();
                flight.move(shot(0, [one('jet', x, 14)]));
                return flight.camera(TALL, TALL * 0.7).eye;
            };
            return long(less(eye(16), eye(10))) / 6;
        };
        expect(moves()).toBeCloseTo(0.66);
        expect(moves(0)).toBeCloseTo(0);
        expect(moves(1)).toBeCloseTo(1);
    });

    it('can keep the thumb from moving it sideways only', () => {
        const flight = flightIn('side', {
            views: [{ from: 0, view: 'side', aside: 0 }],
        });
        const at = (x: number, y: number) => {
            flight.reset();
            flight.move(shot(0, [one('jet', x, y)]));
            return flight.pose(one('jet', x, y)).at;
        };
        expect(long(less(at(4, 14), at(16, 14)))).toBeCloseTo(0);
        expect(long(less(at(10, 10), at(10, 14)))).toBeCloseTo(4);
    });

    it('follows a flyer that turns into another kind', () => {
        const flight = flightIn('behind', { follows: ['jet', 'jetDown'] });
        flight.move(shot(0, [one('jet', 6, 9)]));
        const was = flight.pose(one('jet', 6, 9)).at;
        flight.move(shot(0, [one('jetDown', 6, 9)]));
        expect(long(less(flight.pose(one('jetDown', 6, 9)).at, was))).toBe(0);
    });

    it('comes to a halt after a crash, without a jump, and stays there', () => {
        const flight = flightIn('behind', {
            stops: { state: 'crashed', ticks: 20 },
        });
        const jet = one('jet', 10, 14);
        const at = (tick: number) => {
            flight.move(shot(tick, [jet]));
            return flight.pose(jet).at;
        };
        const before = at(50);
        flight.ticked(
            shot(50, [jet]) as Now,
            { ...shot(51, [jet]), state: 'crashed' } as Now,
        );
        const steps = Array.from({ length: 30 }, (_, i) => at(51 + i));
        const long1 = long(less(steps[0], before));
        expect(long1).toBeGreaterThan(0.3);
        expect(long1).toBeLessThan(0.41);
        for (let i = 1; i < steps.length; i++)
            expect(long(less(steps[i], steps[i - 1]))).toBeLessThan(0.4);
        expect(long(less(steps[29], before))).toBeCloseTo(4, 1);
        expect(long(less(steps[29], steps[20]))).toBeCloseTo(0);
        flight.reset();
        expect(long(less(at(60), at(50)))).toBeGreaterThan(3);
    });

    it('takes the view, the sights and all that comes along into its halt', () => {
        const flight = flightIn('behind', {
            stops: { state: 'crashed', ticks: 20 },
            sights: {},
            views: [
                { from: 0, view: 'behind' },
                { from: 80, view: 'side' },
            ],
        });
        const [jet, far] = [one('jet', 10, 14), one('far', 10, 14, 2)];
        flight.ticked(shot(0, [jet]) as Now, shot(1, [jet, far]) as Now);
        flight.move(shot(50, [jet, far]));
        const coming = flight.pose(far).at;
        expect(flight.sights([jet, far]).much).toBe(1);
        flight.ticked(
            shot(50, [jet, far]) as Now,
            { ...shot(51, [jet, far]), state: 'crashed' } as Now,
        );
        flight.move(shot(75, [jet, far]));
        const wreck = flight.pose(jet).at;
        for (const tick of [75, 100, 130, 400]) {
            flight.move(shot(tick, [jet, far]));
            expect(long(less(flight.pose(jet).at, wreck))).toBeCloseTo(0);
            // It still stands where it stood in the world.
            expect(long(less(flight.pose(far).at, coming))).toBeLessThan(0.05);
            expect(flight.sights([jet, far]).much).toBe(0);
        }
    });

    it('stays at the start when it is stopped before it has begun', () => {
        const flight = flightIn('behind', {
            starts: 'flying',
            stops: { state: 'crashed', ticks: 20 },
        });
        const jet = one('jet', 10, 14);
        flight.move(shot(0, [jet]));
        const start = flight.pose(jet).at;
        flight.ticked(
            { ...shot(5, [jet]), state: 'ready' } as Now,
            { ...shot(6, [jet]), state: 'crashed' } as Now,
        );
        flight.move(shot(30, [jet]));
        expect(long(less(flight.pose(jet).at, start))).toBeCloseTo(0);
        expect(Number.isFinite(flight.camera(TALL, TALL).eye.x)).toBe(true);
    });

    it('rolls once around when its counter goes up', () => {
        const flight = flightIn('side', { rolls: 'hoops' });
        const jet = one('jet', 10, 14);
        flight.move(shot(1, [jet]));
        flight.move(shot(2, [jet]));
        expect(flight.pose(jet).turn.lean).toBeCloseTo(0);
        flight.ticked(
            shot(2, [jet]) as Now,
            { ...shot(3, [jet]), counters: { hoops: 1 } } as Now,
        );
        let most = 0;
        for (let i = 3; i < 60; i++) {
            flight.move(shot(i, [jet]));
            most = Math.max(most, Math.abs(flight.pose(jet).turn.lean));
        }
        expect(most).toBeGreaterThan(6);
        expect(flight.pose(jet).turn.lean).toBeCloseTo(0);
    });
});
