/**
 * The rules that every flight shares, from the arrow that takes off to the landing. The arena is a
 * window that flies along, seen from behind, and the jet goes anywhere in it. Things wait at their place in
 * the window until the jet is there, can be touched for a moment, and then go past.
 *
 * What makes a flight its own comes in `extras`, such as `sea` and `rescues` of Stunt Jet Rescue.
 */
import type { FlightOptions } from '../../../src/gamespec/flight';
import { createRail } from '../../../src/gamespec/rail';
import type { GameSpec } from '../../../src/gamespec/spec';
import { AHEAD, type FlightPlan, LANDS, LEAVES } from './plan';

export const WIDTH = 30;
export const HEIGHT = 42;
export const TICKS = 30;
/** Where the jet begins in the window. */
export const HOME = { x: WIDTH / 2, y: HEIGHT / 2 };
/** Ticks until the jet takes off by itself, for whoever only watches. */
const WAITS = 240;
/** The jet's height in the window when it stands on the ground. */
export const GROUND = HEIGHT / 2 + LANDS;
/** Coming down faster than this is a crash. It takes nearly all of the stick, which gives 0.42. */
export const GENTLE = 0.36;
/** How hard an arrow key pushes the stick to land, which is safely less than `GENTLE` takes. */
export const SOFT_KEYS = 0.6;
/** Ticks at the end of the airstrip in which a jet that is still up is set down. */
const SETS = 90;
/** Ticks for the floor to lift a low jet to where the landing starts. */
const LIFTS = 28;

const THINGS = {
    /** As wide as its hole. */
    hoop: { radius: 2.5 },
    star: { radius: 1.6 },
    balloon: { radius: 1.8 },
} as const;
export type Thing = keyof typeof THINGS;

export const rail = createRail({ things: THINGS, ahead: AHEAD });

/** Rules that go on top of those of every flight. */
export type Extra = Readonly<{
    counters?: GameSpec['counters'];
    statuses?: NonNullable<GameSpec['statuses']>;
    kinds?: GameSpec['kinds'];
    spawns?: GameSpec['spawns'];
    contacts?: GameSpec['contacts'];
    proximity?: NonNullable<GameSpec['proximity']>;
    timers?: NonNullable<GameSpec['timers']>;
    transitions?: NonNullable<GameSpec['transitions']>;
    /** How its kinds lie in the world. */
    things?: FlightOptions['things'];
}>;

/** What the flight has to know about each kind. */
export const thingsOf = (
    extras: readonly Extra[] = [],
): FlightOptions['things'] =>
    Object.assign(
        {
            ...rail.things,
            lever: { view: 'behind' },
            hoopWon: rail.here,
        },
        ...extras.map(({ things }) => things),
    );

export const reaches = (counter: string, value: number) =>
    ({ type: 'counter', counter, comparison: 'at-least', value }) as const;
export const counts = (state: string, at: number, counter: string) => ({
    state,
    at,
    effects: [{ type: 'add', counter, amount: 1 } as const],
});
export const becomes = (kind: string) =>
    ({ type: 'become', side: 'first', kind }) as const;

/** Unseen, and as wide as the window. */
const ACROSS = { radius: 0.5, box: { width: 29, height: 1 } } as const;
/** From the middle of the jet to the middle of something that it lies on, or that lies on it. */
const TOUCHING = 1.2 + 0.5;

export function flightRules({
    level,
    plan,
    range,
    goal,
    spawns,
    extras = [],
}: Readonly<{
    level: number;
    plan: FlightPlan;
    /** How far up and down the jet can go from the middle of the window. */
    range: number;
    /** A good landing wins once this counter is as high as this. */
    goal: Readonly<{ counter: string; value: number }>;
    /** The hoops and all else on the way. */
    spawns: GameSpec['spawns'];
    extras?: readonly Extra[];
}>): GameSpec {
    const { landing, legs, rescues, wheels } = plan;
    const last = legs[legs.length - 1];
    /** Ticks from the start of the landing until the airstrip is under the jet, and until it ends. */
    const over = landing.over - landing.from;
    const ends = landing.ends - landing.from;
    return {
        version: 1,
        seed: level,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            hoops: 0,
            stars: 0,
            balloons: 0,
            goal: goal.value,
            /** What happens on the way, for sounds and dust. */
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
            ...Object.assign({}, ...extras.map(({ counters }) => counters)),
        },
        states: [
            'ready',
            ...legs.flatMap(({ state }, i) => [state, rescues[i] ?? []].flat()),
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
            ...extras.flatMap(({ kinds = [] }) => kinds),
            // Keeps the jet up until the airstrip is under it.
            {
                id: 'floorUp',
                ...ACROSS,
                lifetime: LIFTS,
                drops: [{ on: 'expire', kind: 'floor' }],
            },
            { id: 'floor', ...ACROSS, lifetime: over - LIFTS },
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
            // Knows when the flight is over, whenever the jet touched down. It starts with the last leg, which no stop makes longer.
            {
                id: 'clock',
                radius: 0.1,
                lifetime: last.lasts + plan.lasts - landing.from + 10,
                drops: [{ on: 'expire', counter: 'home', amount: 1 }],
            },
            // Last, so that nothing in a flat picture covers it.
            {
                id: 'jet',
                tags: ['flyer', 'held'],
                radius: 1.2,
                movement: [{ type: 'pointer', speed: 0.6 }],
            },
            // Its pieces, which lie where they fall.
            { id: 'wreck', tags: ['flyer', 'held'], radius: 1.2 },
            // To land, it only goes up and down, so that a thumb that slips sideways changes nothing.
            {
                id: 'jetDown',
                tags: ['flyer', 'held'],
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
                at: { x: WIDTH / 2, y: HOME.y + side * (range + TOUCHING) },
            })),
            ...extras.flatMap(({ spawns = [] }) => spawns),
            ...spawns,
            {
                kind: 'clock',
                state: last.state,
                tick: 0,
                at: { x: 0.5, y: 0.5 },
            },
            {
                kind: 'floorUp',
                state: 'landing',
                tick: 0,
                at: { x: WIDTH / 2, y: HOME.y + range + 3.3 },
                velocity: { x: 0, y: -(range - 1.6) / LIFTS },
            },
            {
                kind: 'lidDown',
                state: 'landing',
                tick: 0,
                at: { x: WIDTH / 2, y: HOME.y - range - TOUCHING },
                velocity: { x: 0, y: range / LIFTS },
            },
            {
                // Not before the floor has lifted a jet that flew low.
                kind: 'ground',
                state: 'landing',
                tick: over - 3,
                at: { x: WIDTH / 2, y: GROUND + TOUCHING },
            },
            {
                kind: 'sink',
                state: 'landing',
                tick: over - 10,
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
                tick: ends - SETS,
                // From as high as the jet can be, or it would slip over it.
                at: { x: WIDTH / 2, y: HOME.y - range - TOUCHING },
                velocity: { x: 0, y: (range + landing.high) / SETS },
            },
        ],
        contacts: [
            ...extras.flatMap(({ contacts = [] }) => contacts),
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
                // A Big Leap goes over the edge.
                second: first === 'edge' ? 'held' : 'flyer',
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
                    becomes('wreck'),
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
        ...(extras.length && {
            statuses: extras.flatMap(({ statuses = [] }) => statuses),
            proximity: extras.flatMap(({ proximity = [] }) => proximity),
        }),
        timers: [
            {
                state: 'landing',
                at: 1,
                target: 'jet',
                effects: [becomes('jetDown')],
            },
            // It is down, one way or the other.
            ...['rolling', 'crashed'].map((state) => ({
                state,
                at: 1,
                target: 'sink',
                effects: [{ type: 'remove', side: 'first' } as const],
            })),
            ...extras.flatMap(({ timers = [] }) => timers),
            counts('flying', wheels.up, 'gear'),
            counts('landing', wheels.down.after, 'gear'),
            // Smoke from the afterburners, all the way until it is up.
            ...Array.from({ length: LEAVES / 4 }, (_, i) =>
                counts('flying', 1 + i * 4, 'burn'),
            ),
            counts(last.state, last.lasts, 'approach'),
            counts('landing', ends - SETS, 'hurry'),
            ...[6, 13, 20, 28, 36, 45, 54, 64, 74, 84, 94].map((at) =>
                counts('crashed', at, 'fire'),
            ),
            counts('crashed', 100, 'short'),
            // The engine winds down first.
            counts('landed', 28, 'short'),
        ],
        transitions: [
            { from: 'ready', to: 'flying', when: reaches('go', 1) },
            ...extras.flatMap(({ transitions = [] }) => transitions),
            { from: last.state, to: 'landing', when: reaches('approach', 1) },
            { from: 'landing', to: 'crashed', when: reaches('crash', 1) },
            { from: 'landing', to: 'rolling', when: reaches('touch', 1) },
            { from: 'landing', to: 'rolling', when: reaches('set', 1) },
            { from: 'rolling', to: 'landed', when: reaches('home', 1) },
            {
                from: 'landed',
                to: 'proud',
                when: reaches(goal.counter, goal.value),
            },
        ],
        outcomes: [
            { result: 'won', when: { type: 'state', state: 'proud' } },
            { result: 'lost', when: reaches('short', 1) },
        ],
    };
}
