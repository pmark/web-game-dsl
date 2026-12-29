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
    const course = createCourse({ corners, loops: [{ at: 0.5, radius: 9 }] });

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

    it('goes over its own head once in a loop, and on from where it was', () => {
        const starts = course.after(0.5);
        const half = course.at(starts + Math.PI * 9);
        expect(half.up.z).toBeLessThan(-0.9);
        expect(half.at.z - course.at(starts).at.z).toBeGreaterThan(16);
        const [before, after] = [
            course.at(starts - 0.01),
            course.at(starts + Math.PI * 18 + 0.01),
        ];
        expect(long(less(after.at, before.at))).toBeLessThan(0.1);
    });

    it('never turns its camera over or jerks it', () => {
        let was: number | undefined;
        for (let d = 0; d < course.length; d += 0.5) {
            const step = long(less(course.calm(d + 0.5).at, course.calm(d).at));
            expect(course.calm(d).up.z).toBeGreaterThan(0.7);
            if (was !== undefined)
                expect(Math.abs(step - was)).toBeLessThan(0.08);
            was = step;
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
        for (let tick = 0; tick < flight.lap * 2; tick++) {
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
