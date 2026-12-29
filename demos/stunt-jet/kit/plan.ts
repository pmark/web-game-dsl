/**
 * The timetable of a flight that takes off from the village's airstrip, stops wherever
 * someone needs help, and lands where it began. A game only says which way it goes and where it stops.
 */
import {
    type FlightOptions,
    type Spot,
    createCourse,
} from '../../../src/gamespec/flight';

/** The world is this wide and long, with the island in the middle. */
export const WORLD = 260;
/** How far the jet flies on in each tick, once it is up. */
export const SPEED = 0.42;
/** Ticks for the camera to swing around, and to stop in the air. Nothing is in the way meanwhile. */
export const SWINGS = 70;
/** Ticks that something is in the world before it gets to the window. */
export const AHEAD = 170;

/** The airstrip lies along `y`. A flight starts and ends at the same place on it. */
export const STRIP = { x: 212, from: 70, to: 192, high: 1.5 };
const START = 118;
/** The jet's middle, when it stands on its wheels. */
const STANDS = STRIP.high + 0.1 + 1.97;
/** How high over the airstrip the jet is before the player brings it down. */
export const LANDS = 9;
/** The wheels leave the ground. */
export const LEAVES = 40;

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

export const spot = (x: number, y: number, z: number): Spot => ({ x, y, z });
/** Around the west of the island, this far from its middle. */
export const around = (far: number, high: (i: number) => number): Spot[] =>
    Array.from({ length: 8 }, (_, i) => {
        const way = ((-92 - i * 25) * Math.PI) / 180;
        return spot(
            WORLD / 2 + Math.cos(way) * far,
            WORLD / 2 + Math.sin(way) * far,
            high(i),
        );
    });

/** A part of the flight between two stops, which is a state of the rules. */
export type Leg = Readonly<{
    state: string;
    /** Ticks until the next stop, or the landing, begins. */
    lasts: number;
    /** From here to there, in ticks of this state, things to fly through and to pick up come by. */
    from: number;
    to: number;
}>;

export type FlightPlan = ReturnType<typeof planFlight>;

export function planFlight({
    way,
    stops = [],
    rides,
    above = {},
}: Readonly<{
    /** From the end of the airstrip to where it comes back. */
    way: readonly Spot[];
    /** Where it hovers: how many ticks a jet that never stops would take to get there. */
    stops?: readonly number[];
    /** How much of the jet's way the camera goes along, if not as in Stunt Jet. */
    rides?: number;
    /** The camera at a stop. */
    above?: Partial<FlightOptions['views'][number]>;
}>) {
    const course = {
        corners: [
            spot(STRIP.x, START, STANDS),
            spot(STRIP.x, 104, STANDS),
            spot(STRIP.x, 88, STANDS + 0.3),
            spot(STRIP.x, 74, STANDS + 4),
            ...way,
            spot(211, 201, 6.8),
            spot(STRIP.x, 188, STANDS + 0.6),
            spot(STRIP.x, 172, STANDS),
            spot(STRIP.x, 152, STANDS),
            spot(STRIP.x, 134, STANDS),
        ],
    };
    const { length } = createCourse(course);
    /** The tick when it is this far from the start, if it never stops. */
    const passes = (far: number) => Math.round(far / SPEED - gains);
    /** When the player brings it down. */
    const landing = {
        /** The camera comes closer, and the jet goes down until it is over the airstrip. */
        from: passes(length - (183 - START)) - 150,
        /** From now on it can touch down. */
        over: passes(length - (183 - START)),
        /** This is the end of the airstrip, for whoever is still up. */
        ends: passes(length - 17),
        high: LANDS,
    };
    /** Ticks from the start until it stands still again, without its stops. */
    const lasts = Math.ceil(length / SPEED - gains + strip.landing / 2);
    /** It is halfway through slowing down when it would have been there, and the same for speeding up. */
    const half = SWINGS / 2;
    const legs = [0, ...stops].map((begins, i): Leg => {
        const next = i < stops.length ? stops[i] - half : landing.from;
        const lasts = next - begins + (i ? half : 0);
        // What comes is seen from far away, so nothing can come sooner after a stop.
        const from = i ? AHEAD + 5 : 290;
        if (lasts < from + SWINGS)
            throw new RangeError(
                `Stop ${i + 1} is too close to the one before`,
            );
        return {
            state: i ? `onward${i}` : 'flying',
            lasts,
            from,
            to: lasts - 12,
        };
    });
    const rescues = stops.map((_, i) => `rescue${i + 1}`);
    /** When the wheels fold in and out. The camera swings around meanwhile, so that they are seen from more than one side. */
    const wheels = {
        up: LEAVES + 8,
        down: { state: 'landing', after: 30 },
        takes: 60,
    };
    const flies = {
        view: 'behind',
        close: 0.8,
        ...(rides === undefined ? {} : { rides }),
    } as const;
    /** What a flight in 3D has to know. */
    const flight = {
        speed: SPEED,
        course,
        starts: 'flying',
        strip,
        swings: SWINGS,
        wheels,
        ...(rescues.length
            ? { hovers: { states: rescues, eases: SWINGS } }
            : {}),
        views: [
            { from: 0, view: 'behind', thumb: 0, close: 0.34 },
            // As in Star Fox: the camera goes only part of the way, so the jet goes over the screen too.
            { from: LEAVES + 14, ...flies },
            ...rescues.flatMap((state, i) => [
                // From above, where the thumb moves it in every direction.
                { from: { state }, view: 'above', ...above } as const,
                { from: { state: legs[i + 1].state }, ...flies } as const,
            ]),
            {
                from: { state: 'landing' },
                view: 'side',
                // It comes down in the middle of the airstrip, wherever it was before.
                aside: 0,
                round: 24,
                high: 14,
                rises: 0.6,
                close: 0.46,
                lift: landing.high,
            },
        ],
    } satisfies Partial<FlightOptions>;
    return { course, flight, landing, lasts, legs, rescues, wheels };
}
