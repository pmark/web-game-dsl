/** The way from the airstrip around the island and back, and when everything on it happens. */
import {
    type CoursePlan,
    type FlightOptions,
    type Spot,
    createCourse,
} from '../../src/gamespec/flight';

/** The world is this wide and long, with the island in the middle. */
export const WORLD = 260;
/** How far the jet flies on in each tick, once it is up. */
export const SPEED = 0.42;
/** Ticks for the camera to swing around. Nothing is in the way meanwhile. */
export const SWINGS = 70;

/** The airstrip lies along `y`. It starts and ends at the same place on it. */
export const STRIP = { x: 212, from: 70, to: 192, high: 1.5 };
const START = 118;
/** The middle of the window is this high over the sea, so there is more to do under it than over it. */
export const SEA_WAY = -5;
/** The jet's middle, when it stands on its wheels. */
const STANDS = STRIP.high + 0.1 + 1.97;

const at = (x: number, y: number, z: number): Spot => ({ x, y, z });
/** Around the west of the island, with the sea on the right, where the side camera is. */
const around = Array.from({ length: 8 }, (_, i) => {
    const way = ((-92 - i * 25) * Math.PI) / 180;
    return at(
        WORLD / 2 + Math.cos(way) * 122,
        WORLD / 2 + Math.sin(way) * 122,
        SEA_WAY,
    );
});
export const course: CoursePlan = {
    corners: [
        at(STRIP.x, START, STANDS),
        at(STRIP.x, 104, STANDS),
        at(STRIP.x, 88, STANDS + 0.3),
        at(STRIP.x, 74, STANDS + 4),
        at(208, 56, 12),
        at(196, 37, 16),
        at(175, 21, 9),
        at(151, 11, 0),
        ...around,
        at(152, 250, SEA_WAY),
        at(181, 239, 1),
        at(202, 217, 10),
        at(211, 201, 6.8),
        at(STRIP.x, 188, STANDS + 0.6),
        at(STRIP.x, 172, STANDS),
        at(STRIP.x, 152, STANDS),
        at(STRIP.x, 134, STANDS),
    ],
};

const { length } = createCourse(course);
/** Off it goes, more than twice as fast as it flies later. */
const strip = {
    takeoff: 24,
    rush: { times: 2.6, ticks: 80 },
    landing: 70,
};
/** How far ahead of a jet at full speed the rush gets it, in ticks. */
const gains =
    (strip.rush.times * strip.takeoff) / 2 -
    strip.takeoff +
    ((strip.rush.times - 1) * strip.rush.ticks) / 2;
/** Ticks from the start until it stands still again. */
export const LASTS = Math.ceil(length / SPEED - gains + strip.landing / 2);
/** The tick when it is this far from the start, at full speed. */
const passes = (far: number) => Math.round(far / SPEED - gains);
/** The wheels leave the ground. */
export const LEAVES = 40;

/** When the player brings it down, and how high over the ground it is before that. */
export const LANDING = {
    /** The camera comes closer, and the jet goes down until it is over the airstrip. */
    from: passes(length - (183 - START)) - 150,
    /** From now on it can touch down. */
    over: passes(length - (183 - START)),
    /** This is the end of the airstrip, for whoever is still up. */
    ends: passes(length - 17),
    high: 9,
};

/** When the wheels fold in and out. The camera swings around meanwhile, so that they are seen from more than one side. */
export const wheels = { up: LEAVES + 8, down: LANDING.from + 30, takes: 60 };
/** From here to there, things to fly through and to pick up come by. */
export const PLAY = { from: 290, to: LANDING.from - 12 };

/** What a flight in 3D has to know. */
export const flight: Pick<
    FlightOptions,
    'speed' | 'course' | 'strip' | 'views' | 'wheels' | 'swings' | 'starts'
> = {
    speed: SPEED,
    course,
    starts: 'flying',
    strip,
    swings: SWINGS,
    wheels,
    views: [
        { from: 0, view: 'behind', thumb: 0, close: 0.34 },
        // As in Star Fox: the camera goes only part of the way, so the jet goes over the screen too.
        { from: LEAVES + 14, view: 'behind', close: 0.8, rides: 0.82 },
        {
            from: LANDING.from,
            view: 'side',
            // It comes down in the middle of the airstrip, wherever it was before.
            aside: 0,
            round: 24,
            high: 14,
            rises: 0.6,
            close: 0.46,
            lift: LANDING.high,
        },
    ],
};
