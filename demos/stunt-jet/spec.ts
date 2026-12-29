/**
 * The rules, which are flat. The arena is a window that flies along. The jet keeps to the back
 * of it, so that there is time to see what comes. It waits at the window's front edge
 * until the jet is there.
 */
import type { FlightOptions } from '../../src/gamespec/flight';
import { randomFrom } from '../../src/gamespec/random';
import type {
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';
import { LANDING, LASTS, LEAVES, PLAY, SPEED, wheels } from './course';

export const WIDTH = 20;
export const HEIGHT = 28;
export const TICKS = 30;
/** Where the jet begins in the window. */
export const HOME = { x: 7, y: HEIGHT / 2 };
/** Ticks that something is in the world before it gets to the window. */
export const AHEAD = 100;
/** Ticks until the jet takes off by itself, for whoever only watches. */
const WAITS = 240;
/** The jet's height in the window when it stands on the ground. */
export const GROUND = HEIGHT / 2 + LANDING.high;
/** Coming down faster than this is a crash. The jet can do 0.42. */
export const GENTLE = 0.27;
/** Ticks for the floor to lift a low jet to where the landing starts. */
const LIFTS = 28;
/** Ticks from the start of the landing until the airstrip is under the jet, and until it ends. */
const OVER = LANDING.over - LANDING.from;
const ENDS = LANDING.ends - LANDING.from;
export const LEVELS = 3;
/** Hoops to fly through in each level. About 16 come by. */
export const goalOf = (level: number) => 6 + level;

const THINGS = {
    /** Seen from its edge. */
    hoop: { radius: 0.3, box: { width: 0.7, height: 4.2 } },
    star: { radius: 1.1 },
    balloon: { radius: 1.3 },
} as const;
type Thing = keyof typeof THINGS;

const passing = { x: -SPEED, y: 0 };
const kinds = (Object.keys(THINGS) as Thing[]).flatMap((id): EntityKind[] => [
    {
        id: `${id}Far`,
        ...THINGS[id],
        lifetime: AHEAD,
        drops: [{ on: 'expire', kind: id, velocity: passing }],
    },
    { id, ...THINGS[id], lifetime: 100 },
]);

/** What the flight has to know about each kind. */
export const things: FlightOptions['things'] = {
    lever: { view: 'behind' },
    hoopWon: { view: 'side' },
    ...Object.fromEntries(
        Object.keys(THINGS).flatMap((id) => [
            [`${id}Far`, { view: 'side', ahead: AHEAD }] as const,
            [id, { view: 'side' }] as const,
        ]),
    ),
};

/** Hoops come in three lanes. They are so far apart that no place catches two. */
const LANE = 7;

function spawnsOf(level: number): Spawn[] {
    const random = randomFrom(level, 'flight');
    const spawns: Spawn[] = [];
    /** Puts one where the jet meets it at this tick, this high over the middle. */
    const put = (thing: Thing, tick: number, up: number) => {
        const shape = THINGS[thing];
        const half = 'box' in shape ? shape.box.width / 2 : shape.radius;
        const at: Point = { x: WIDTH - half, y: HEIGHT / 2 - up };
        spawns.push({
            kind: `${thing}Far`,
            state: 'flying',
            tick: Math.round(tick - AHEAD - (at.x - HOME.x) / SPEED),
            at,
        });
    };
    /** The last hoop's. The first hoop is in the middle, and the next one is always in another lane. */
    let lane = 0;
    let before: number | undefined;
    for (let tick = PLAY.from; tick < PLAY.to; tick += 72) {
        const last = lane;
        if (before !== undefined) {
            const others = [-1, 0, 1].filter((one) => one !== last);
            lane = others[random.next() < 0.5 ? 0 : 1];
            if (level > 1) {
                // They are in the lane without a hoop, for whoever is quick enough to get both.
                const free = -last - lane;
                for (const part of [0.38, 0.48, 0.58])
                    put('star', before + (tick - before) * part, free * LANE);
            }
            // Stars lead from one hoop to the next.
            else
                for (const part of [0.3, 0.5, 0.7])
                    put(
                        'star',
                        before + (tick - before) * part,
                        (last + (lane - last) * part) * LANE,
                    );
        }
        put('hoop', tick, lane * LANE);
        // A balloon is off the way, for whoever wants one.
        if (random.next() < 0.5)
            put(
                'balloon',
                tick + 26,
                lane === 0 ? 9 * (random.next() < 0.5 ? 1 : -1) : -lane * 6,
            );
        before = tick;
    }
    return spawns.sort((a, b) => a.tick - b.tick);
}

const reaches = (counter: string, value: number) =>
    ({ type: 'counter', counter, comparison: 'at-least', value }) as const;
const counts = (state: string, at: number, counter: string) => ({
    state,
    at,
    effects: [{ type: 'add', counter, amount: 1 } as const],
});

/** Unseen, and as wide as the window. */
const ACROSS = { radius: 0.5, box: { width: 19, height: 1 } } as const;
/** From the middle of the jet to the middle of something that it lies on, or that lies on it. */
const TOUCHING = 1.2 + 0.5;

export const specFor = (level: number): GameSpec => ({
    version: 1,
    seed: level,
    arena: { width: WIDTH, height: HEIGHT },
    counters: {
        hoops: 0,
        stars: 0,
        balloons: 0,
        goal: goalOf(level),
        /** What happens on the way, for sounds and dust. */
        go: 0,
        gear: 0,
        burn: 0,
        approach: 0,
        touch: 0,
        hurry: 0,
        late: 0,
        crash: 0,
        fire: 0,
        home: 0,
        short: 0,
    },
    states: [
        'ready',
        'flying',
        'landing',
        'rolling',
        'landed',
        'proud',
        'crashed',
    ],
    kinds: [
        ...kinds,
        { id: 'hoopWon', ...THINGS.hoop, lifetime: 90 },
        // An arrow over the waiting jet. Pushing the jet up to it takes off.
        {
            id: 'lever',
            radius: 0.5,
            // All the way up, for a jet that is already there.
            box: { width: 19, height: 9.6 },
            lifetime: WAITS,
            drops: [{ on: 'expire', counter: 'go', amount: 1 }],
        },
        // Unseen, and it keeps the jet to the back of the window.
        { id: 'wall', radius: 0.3, box: { width: 1, height: 27.8 } },
        // Keeps the jet up until the airstrip is under it.
        {
            id: 'floorUp',
            ...ACROSS,
            lifetime: LIFTS,
            drops: [{ on: 'expire', kind: 'floor' }],
        },
        { id: 'floor', ...ACROSS, lifetime: OVER - LIFTS },
        { id: 'ground', ...ACROSS },
        // Keeps it down once it is there, and brings it down when it crashes.
        { id: 'lid', ...ACROSS },
        { id: 'press', ...ACROSS, lifetime: 25 },
        // Points down to the airstrip.
        { id: 'sink', radius: 1.5, lifetime: 80 },
        // Knows when the flight is over, whenever the jet touched down.
        {
            id: 'clock',
            radius: 0.1,
            lifetime: LASTS + 10,
            drops: [{ on: 'expire', counter: 'home', amount: 1 }],
        },
        // Last, so that nothing in a flat picture covers it.
        {
            id: 'jet',
            radius: 1.2,
            movement: [{ type: 'pointer', speed: 0.42 }],
        },
    ],
    spawns: [
        { kind: 'jet', tick: 0, at: HOME },
        // A second later, so that it is seen to come.
        { kind: 'lever', tick: 30, at: { x: WIDTH / 2, y: 5.2 } },
        { kind: 'wall', tick: 0, at: { x: 1.8, y: HEIGHT / 2 } },
        { kind: 'wall', tick: 0, at: { x: 13.2, y: HEIGHT / 2 } },
        ...spawnsOf(level),
        { kind: 'clock', state: 'flying', tick: 0, at: { x: 0.5, y: 0.5 } },
        {
            kind: 'floorUp',
            state: 'landing',
            tick: 0,
            at: { x: WIDTH / 2, y: 27.3 },
            velocity: { x: 0, y: -0.3 },
        },
        {
            // Not before the floor has lifted a jet that flew low.
            kind: 'ground',
            state: 'landing',
            tick: OVER - 3,
            at: { x: WIDTH / 2, y: GROUND + TOUCHING },
        },
        {
            kind: 'sink',
            state: 'landing',
            tick: OVER - 10,
            at: { x: 13, y: HEIGHT / 2 },
        },
        {
            kind: 'lid',
            state: 'rolling',
            tick: 0,
            at: { x: WIDTH / 2, y: GROUND - TOUCHING - 0.1 },
        },
        {
            kind: 'press',
            state: 'crashed',
            tick: 0,
            at: { x: WIDTH / 2, y: 1 },
            velocity: { x: 0, y: (GROUND - TOUCHING - 1.1) / 25 },
        },
        {
            kind: 'lid',
            state: 'crashed',
            tick: 25,
            at: { x: WIDTH / 2, y: GROUND - TOUCHING - 0.1 },
        },
    ],
    contacts: [
        ...['wall', 'floorUp', 'floor', 'ground', 'lid', 'press'].map(
            (first) => ({
                first,
                second: 'jet',
                effects: [{ type: 'push', side: 'second' } as const],
            }),
        ),
        {
            first: 'jet',
            second: 'ground',
            state: 'landing',
            speed: { atMost: GENTLE },
            effects: [{ type: 'add', counter: 'touch', amount: 1 }],
        },
        {
            first: 'jet',
            second: 'ground',
            state: 'landing',
            speed: { above: GENTLE },
            effects: [{ type: 'add', counter: 'crash', amount: 1 }],
        },
        {
            first: 'jet',
            second: 'lever',
            effects: [
                { type: 'add', counter: 'go', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'jet',
            second: 'hoop',
            effects: [
                { type: 'add', counter: 'hoops', amount: 1 },
                { type: 'become', side: 'second', kind: 'hoopWon' },
            ],
        },
        {
            first: 'jet',
            second: 'star',
            effects: [
                { type: 'add', counter: 'stars', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'jet',
            second: 'balloon',
            effects: [
                { type: 'add', counter: 'balloons', amount: 1 },
                { type: 'add', counter: 'stars', amount: 3 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    timers: [
        counts('flying', wheels.up, 'gear'),
        counts('flying', wheels.down, 'gear'),
        // Smoke from the afterburners, all the way until it is up.
        ...Array.from({ length: LEAVES / 4 }, (_, i) =>
            counts('flying', 1 + i * 4, 'burn'),
        ),
        counts('flying', LANDING.from, 'approach'),
        counts('landing', ENDS - 75, 'hurry'),
        counts('landing', ENDS, 'late'),
        ...[4, 9, 15, 22, 30, 39, 49].map((at) =>
            counts('crashed', at, 'fire'),
        ),
        counts('crashed', 85, 'short'),
        // The engine winds down first.
        counts('landed', 50, 'short'),
    ],
    transitions: [
        { from: 'ready', to: 'flying', when: reaches('go', 1) },
        { from: 'flying', to: 'landing', when: reaches('approach', 1) },
        { from: 'landing', to: 'crashed', when: reaches('crash', 1) },
        { from: 'landing', to: 'rolling', when: reaches('touch', 1) },
        { from: 'landing', to: 'crashed', when: reaches('late', 1) },
        { from: 'rolling', to: 'landed', when: reaches('home', 1) },
        { from: 'landed', to: 'proud', when: reaches('hoops', goalOf(level)) },
    ],
    outcomes: [
        { result: 'won', when: { type: 'state', state: 'proud' } },
        { result: 'lost', when: reaches('short', 1) },
    ],
});
