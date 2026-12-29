/**
 * The rules, which are flat. The arena is a window that flies along, seen from behind, and the jet
 * goes anywhere in it. Things wait at their place in the window until the jet is there,
 * can be touched for a moment, and then go past.
 */
import type { FlightOptions } from '../../src/gamespec/flight';
import { createRail } from '../../src/gamespec/rail';
import { randomFrom } from '../../src/gamespec/random';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { LANDING, LASTS, LEAVES, PLAY, SEA_WAY, SPEED, wheels } from './course';

export const WIDTH = 30;
export const HEIGHT = 42;
export const TICKS = 30;
/** Where the jet begins in the window. */
export const HOME = { x: WIDTH / 2, y: HEIGHT / 2 };
/** How far up and down it can go from there. */
export const RANGE = 12;
/** Ticks that something is in the world before it gets to the window. */
export const AHEAD = 170;
/** Ticks until the jet takes off by itself, for whoever only watches. */
const WAITS = 240;
/** The jet's height in the window when it stands on the ground. */
export const GROUND = HEIGHT / 2 + LANDING.high;
/** Coming down faster than this is a crash. It takes nearly all of the stick, which gives 0.42. */
export const GENTLE = 0.36;
/** Ticks at the end of the airstrip in which a jet that is still up is set down. */
const SETS = 90;
/** Ticks for the floor to lift a low jet to where the landing starts. */
const LIFTS = 28;
/** Ticks from the start of the landing until the airstrip is under the jet, and until it ends. */
const OVER = LANDING.over - LANDING.from;
const ENDS = LANDING.ends - LANDING.from;
export const LEVELS = 3;
/** Hoops to fly through in each level. About 16 come by. */
/** Where the sea begins in the window. */
export const SURFACE = HOME.y + SEA_WAY;
export const goalOf = (level: number) => 7 + level;

const THINGS = {
    /** As wide as its hole. */
    hoop: { radius: 2.5 },
    star: { radius: 1.6 },
    balloon: { radius: 1.8 },
} as const;
type Thing = keyof typeof THINGS;

const rail = createRail({ things: THINGS, ahead: AHEAD });

/** What the flight has to know about each kind. */
export const things: FlightOptions['things'] = {
    ...rail.things,
    lever: { view: 'behind' },
    hoopWon: rail.here,
};

function spawnsOf(level: number): Spawn[] {
    const random = randomFrom(level, 'flight');
    const spawns: Spawn[] = [];
    /** Puts one where the jet meets it at this tick. */
    const put = (thing: Thing, tick: number, at: Point) =>
        spawns.push(rail.put(thing, tick, at, 'flying'));
    const between = (a: Point, b: Point, part: number): Point => ({
        x: a.x + (b.x - a.x) * part,
        y: a.y + (b.y - a.y) * part,
    });
    /** Anywhere that a hoop fits, this far from another place. Each level asks for longer ways. */
    const away = (
        from: Point,
        least: number,
        most: number,
        wet?: boolean,
    ): Point => {
        for (;;) {
            const at = {
                x: 5 + random.next() * (WIDTH - 10),
                y: HOME.y + (random.next() * 2 - 1) * (RANGE - 2),
            };
            const far = Math.hypot(at.x - from.x, at.y - from.y);
            // Clear of the waves, on the side that was asked for.
            const deep = at.y - SURFACE;
            if (wet !== undefined && (wet ? deep < 5 : deep > -2.4)) continue;
            if (far >= least && far <= most) return at;
        }
    };
    let hoop: Point = HOME;
    let before: number | undefined;
    let count = 0;
    /** Under and over in turn at first. Later it stays under for longer. */
    const wetAt = (n: number) => (level === 1 ? n % 2 === 1 : n % 3 !== 0);
    for (let tick = PLAY.from; tick < PLAY.to - 70; tick += 60) {
        const last = hoop;
        if (before !== undefined) {
            count++;
            hoop = away(last, 4, 22, wetAt(count));
            const middle = between(last, hoop, 0.5);
            // Stars lead from one hoop to the next. Later they are off the way, for whoever is quick enough to get both.
            const over = level === 1 ? middle : away(middle, 6, 9);
            for (const part of [0.35, 0.5, 0.65])
                put(
                    'star',
                    before + (tick - before) * part,
                    level === 1
                        ? between(last, hoop, part)
                        : between(over, middle, Math.abs(part - 0.5) * 1.5),
                );
        }
        put('hoop', tick, hoop);
        // A balloon is off the way, for whoever wants one.
        if (random.next() < 0.5) put('balloon', tick + 12, away(hoop, 7, 10));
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

/** Half the width of the waves, where the jet is neither here nor there and stays what it was. */
const WAVES = 1.6;
const SEA_DEEP = HEIGHT - SURFACE - WAVES;
const SKY_HIGH = SURFACE - WAVES;
const WET = PLAY.to - PLAY.from + 40;
/** Unseen, and as wide as the window. */
const ACROSS = { radius: 0.5, box: { width: 29, height: 1 } } as const;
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
        dives: 0,
        leaps: 0,
        go: 0,
        gear: 0,
        burn: 0,
        approach: 0,
        touch: 0,
        set: 0,
        hurry: 0,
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
        ...rail.kinds,
        { id: 'hoopWon', ...THINGS.hoop, lifetime: 90 },
        // An arrow over the waiting jet. Pushing the jet up to it takes off.
        {
            id: 'lever',
            radius: 0.5,
            // All the way up, for a jet that is already there.
            box: { width: 29, height: 17 },
            lifetime: WAITS,
            drops: [{ on: 'expire', counter: 'go', amount: 1 }],
        },
        { id: 'edge', ...ACROSS },
        // The water, from the waves down.
        {
            id: 'sea',
            radius: 0.5,
            box: { width: 29, height: SEA_DEEP },
            lifetime: WET,
            drops: [{ on: 'expire', kind: 'open' }],
        },
        // The air over it, and then all of the window, for a jet that is still wet when the course goes up.
        {
            id: 'sky',
            radius: 0.5,
            box: { width: 29, height: SKY_HIGH },
            lifetime: WET,
        },
        { id: 'open', radius: 0.5, box: { width: 29, height: 40 } },
        // The jet under water: fins for wings. The sea makes it so, and no button.
        {
            id: 'jetWet',
            tags: ['flyer'],
            radius: 1.2,
            movement: [{ type: 'pointer', speed: 0.6 }],
        },
        // Keeps the jet up until the airstrip is under it.
        {
            id: 'floorUp',
            ...ACROSS,
            lifetime: LIFTS,
            drops: [{ on: 'expire', kind: 'floor' }],
        },
        { id: 'floor', ...ACROSS, lifetime: OVER - LIFTS },
        // Brings a jet that flew high down to the middle, or it would run out of airstrip.
        { id: 'lidDown', ...ACROSS, lifetime: LIFTS },
        { id: 'ground', ...ACROSS },
        // Keeps it down once it is there.
        { id: 'lid', ...ACROSS },
        // Sets down gently whoever is still up at the end of the airstrip.
        {
            id: 'settler',
            ...ACROSS,
            lifetime: SETS,
            drops: [{ on: 'expire', counter: 'set', amount: 1 }],
        },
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
            tags: ['flyer'],
            radius: 1.2,
            movement: [{ type: 'pointer', speed: 0.6 }],
        },
        // Its pieces, which lie where they fall.
        { id: 'wreck', tags: ['flyer'], radius: 1.2 },
        // To land, it only goes up and down, so that a thumb that slips sideways changes nothing.
        {
            id: 'jetDown',
            tags: ['flyer'],
            radius: 1.2,
            movement: [{ type: 'pointer', speed: 0.42, axis: 'y' }],
        },
    ],
    spawns: [
        { kind: 'jet', tick: 0, at: HOME },
        // A second later, so that it is seen to come.
        { kind: 'lever', tick: 30, at: { x: WIDTH / 2, y: 8.6 } },
        // Unseen, and they keep the jet over the land and in the picture.
        ...[-1, 1].map((side) => ({
            kind: 'edge',
            tick: 0,
            at: { x: WIDTH / 2, y: HOME.y + side * (RANGE + TOUCHING) },
        })),
        {
            kind: 'sea',
            state: 'flying',
            tick: PLAY.from - 60,
            at: { x: WIDTH / 2, y: HEIGHT - SEA_DEEP / 2 },
        },
        {
            kind: 'sky',
            state: 'flying',
            tick: PLAY.from - 60,
            at: { x: WIDTH / 2, y: SKY_HIGH / 2 },
        },
        ...spawnsOf(level),
        { kind: 'clock', state: 'flying', tick: 0, at: { x: 0.5, y: 0.5 } },
        {
            kind: 'floorUp',
            state: 'landing',
            tick: 0,
            at: { x: WIDTH / 2, y: HOME.y + RANGE + 3.3 },
            velocity: { x: 0, y: -(RANGE - 1.6) / LIFTS },
        },
        {
            kind: 'lidDown',
            state: 'landing',
            tick: 0,
            at: { x: WIDTH / 2, y: HOME.y - RANGE - TOUCHING },
            velocity: { x: 0, y: RANGE / LIFTS },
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
            at: HOME,
        },
        {
            kind: 'lid',
            state: 'rolling',
            tick: 0,
            at: { x: WIDTH / 2, y: GROUND - TOUCHING - 0.1 },
        },
        {
            kind: 'settler',
            state: 'landing',
            tick: ENDS - SETS,
            // From as high as the jet can be, or it would slip over it.
            at: { x: WIDTH / 2, y: HOME.y - RANGE - TOUCHING },
            velocity: { x: 0, y: (RANGE + LANDING.high) / SETS },
        },
    ],
    contacts: [
        {
            first: 'jet',
            second: 'sea',
            effects: [
                { type: 'become', side: 'first', kind: 'jetWet' },
                { type: 'add', counter: 'dives', amount: 1 },
            ],
        },
        ...['sky', 'open'].map((second) => ({
            first: 'jetWet',
            second,
            effects: [
                { type: 'become', side: 'first', kind: 'jet' } as const,
                { type: 'add', counter: 'leaps', amount: 1 } as const,
            ],
        })),
        ...[
            'edge',
            'floorUp',
            'lidDown',
            'floor',
            'ground',
            'lid',
            'settler',
        ].map((first) => ({
            first,
            second: 'flyer',
            effects: [{ type: 'push', side: 'second' } as const],
        })),
        {
            first: 'flyer',
            second: 'ground',
            state: 'landing',
            speed: { atMost: GENTLE },
            effects: [{ type: 'add', counter: 'touch', amount: 1 }],
        },
        {
            first: 'flyer',
            second: 'ground',
            state: 'landing',
            speed: { above: GENTLE },
            effects: [
                { type: 'add', counter: 'crash', amount: 1 },
                { type: 'become', side: 'first', kind: 'wreck' },
            ],
        },
        {
            first: 'flyer',
            second: 'lever',
            effects: [
                { type: 'add', counter: 'go', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'flyer',
            second: 'hoop',
            effects: [
                { type: 'add', counter: 'hoops', amount: 1 },
                { type: 'become', side: 'second', kind: 'hoopWon' },
            ],
        },
        {
            first: 'flyer',
            second: 'star',
            effects: [
                { type: 'add', counter: 'stars', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'flyer',
            second: 'balloon',
            effects: [
                { type: 'add', counter: 'balloons', amount: 1 },
                { type: 'add', counter: 'stars', amount: 3 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    timers: [
        {
            state: 'landing',
            at: 1,
            target: 'jet',
            effects: [{ type: 'become', side: 'first', kind: 'jetDown' }],
        },
        // It is down, one way or the other.
        ...['rolling', 'crashed'].map((state) => ({
            state,
            at: 1,
            target: 'sink',
            effects: [{ type: 'remove', side: 'first' } as const],
        })),
        counts('flying', wheels.up, 'gear'),
        counts('landing', wheels.down - LANDING.from, 'gear'),
        // Smoke from the afterburners, all the way until it is up.
        ...Array.from({ length: LEAVES / 4 }, (_, i) =>
            counts('flying', 1 + i * 4, 'burn'),
        ),
        counts('flying', LANDING.from, 'approach'),
        counts('landing', ENDS - SETS, 'hurry'),
        ...[6, 13, 20, 28, 36, 45, 54, 64, 74, 84, 94].map((at) =>
            counts('crashed', at, 'fire'),
        ),
        counts('crashed', 100, 'short'),
        // The engine winds down first.
        counts('landed', 28, 'short'),
    ],
    transitions: [
        { from: 'ready', to: 'flying', when: reaches('go', 1) },
        { from: 'flying', to: 'landing', when: reaches('approach', 1) },
        { from: 'landing', to: 'crashed', when: reaches('crash', 1) },
        { from: 'landing', to: 'rolling', when: reaches('touch', 1) },
        { from: 'landing', to: 'rolling', when: reaches('set', 1) },
        { from: 'rolling', to: 'landed', when: reaches('home', 1) },
        { from: 'landed', to: 'proud', when: reaches('hoops', goalOf(level)) },
    ],
    outcomes: [
        { result: 'won', when: { type: 'state', state: 'proud' } },
        { result: 'lost', when: reaches('short', 1) },
    ],
});
