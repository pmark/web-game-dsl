/** The way around the island, and when the camera changes. The rules and the pictures both read it. */
import {
    type CoursePlan,
    type FlightView,
    createCourse,
} from '../../src/gamespec/flight';

/** The world is this wide and long, with the island in the middle. */
export const WORLD = 260;
/** How far the jet flies on in each tick. It never stops. */
export const SPEED = 0.34;
/** Ticks for the camera to swing around. Nothing is in the way meanwhile. */
export const SWINGS = 50;

/** How far out the course is and how high, at each of its corners. */
const CORNERS = [
    [88, 19],
    [80, 21],
    [86, 18],
    [92, 18],
    [92, 18],
    [92, 18],
    [92, 18],
    [92, 18],
    [84, 20],
    [80, 22],
    [84, 22],
    [90, 20],
] as const;

/** Counterclockwise on the map, so that the side camera looks from the sea at the island. */
export const course: CoursePlan = {
    corners: CORNERS.map(([out, z], i) => {
        const way = (-i / CORNERS.length) * Math.PI * 2;
        return {
            x: WORLD / 2 + Math.cos(way) * out,
            y: WORLD / 2 + Math.sin(way) * out,
            z,
        };
    }),
    loops: [{ at: 0.48, radius: 10 }],
};

const measured = createCourse(course);
const LOOP_AT = Math.round(measured.after(0.48) / SPEED);
/** When the jet goes over its own head, in ticks of a lap. */
export const LOOP = {
    from: LOOP_AT,
    to: LOOP_AT + Math.round((Math.PI * 2 * 10) / SPEED),
};
/** Ticks for one lap. */
export const LAP = measured.length / SPEED;

/** Which camera begins when, in ticks of a lap. */
export const views: readonly { from: number; view: FlightView }[] = [
    { from: 0, view: 'behind' },
    { from: LOOP.from - 245, view: 'side' },
    { from: LOOP.to + 185, view: 'above' },
];
