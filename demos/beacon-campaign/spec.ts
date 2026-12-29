/**
 * Beacon Defense: a lamp barge sails down a winding sea canyon and never stops.
 * Sail the beacon ahead of it to clear the way, and back before the drifters get
 * there. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import { type CanyonOptions, createCanyon } from '../../src/gamespec/canyon';
import type { PilotOptions } from '../../src/gamespec/pilot';
import type { Contact, GameSpec, Point, Spawn } from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 132;
export const HEIGHT = 56;
export const HALF = 7;
/** Hits that the barge can take. */
export const CHARGE = 3;
/** How far the beacon shoots. */
export const RANGE = 9;
/** The lamp pushes the beacon out of this circle. */
export const HALO = 3.6;
/** The circles that make the cliffs solid. */
const BANK = 1.2;

export const pilot: PilotOptions = {
    kind: 'beacon',
    command: 'sail',
    top: 0.4,
    thrust: 0.05,
};

/** Which way each wind blows. */
export const WINDS = {
    east: { x: 1, y: 0 },
    south: { x: 0, y: 1 },
    west: { x: -1, y: 0 },
    north: { x: 0, y: -1 },
} as const;
type Wind = keyof typeof WINDS;

/** Drifters that rise from the cliffs as the barge gets to `part`: one for each number, which is how far to its right they are. */
type Wave = readonly [part: number, ...beside: number[]];
type Site = Readonly<{
    id: string;
    name: string;
    about: string;
    next: readonly string[];
    canyon: CanyonOptions;
    /** How fast the barge and the drifters are. */
    barge: number;
    drifter: number;
    waves: readonly Wave[];
    /** Where wreckage blocks the way. */
    jams: readonly number[];
    embers: readonly Point[];
    gusts: readonly (readonly [part: number, wind: Wind])[];
    eyes: readonly Point[];
}>;

export const sites: readonly Site[] = [
    {
        id: 'harbor',
        name: 'Harbor Gate',
        about: 'Bring the lamp out of the harbor.',
        next: ['shoals', 'breakwater'],
        canyon: {
            route: [
                { x: 10, y: 42 },
                { x: 26, y: 38 },
                { x: 40, y: 18 },
                { x: 58, y: 14 },
                { x: 73, y: 33 },
                { x: 90, y: 42 },
                { x: 106, y: 24 },
                { x: 122, y: 14 },
            ],
            half: HALF,
            coves: [{ at: { x: 52, y: 25 }, radius: 5 }],
        },
        barge: 0.13,
        drifter: 0.17,
        waves: [
            [0.05, 11],
            [0.16, -11],
            [0.3, 11, -11],
            [0.46, -11],
            [0.55, 11],
            [0.66, 11, -11],
            [0.78, -11],
            [0.88, 11, -11],
        ],
        jams: [0.24, 0.5, 0.8],
        embers: [{ x: 52, y: 27 }],
        gusts: [
            [0.3, 'east'],
            [0.7, 'south'],
        ],
        eyes: [],
    },
    {
        id: 'shoals',
        name: 'West Shoals',
        about: 'Whirlpools, and fast drifters.',
        next: ['lighthouse'],
        canyon: {
            route: [
                { x: 10, y: 12 },
                { x: 13, y: 34 },
                { x: 30, y: 45 },
                { x: 45, y: 29 },
                { x: 56, y: 12 },
                { x: 73, y: 15 },
                { x: 78, y: 35 },
                { x: 95, y: 45 },
                { x: 110, y: 30 },
                { x: 122, y: 13 },
            ],
            half: HALF,
            coves: [
                { at: { x: 34, y: 30 }, radius: 6 },
                { at: { x: 90, y: 32 }, radius: 6 },
            ],
        },
        barge: 0.135,
        drifter: 0.2,
        waves: [
            [0.05, 11],
            [0.14, -11],
            [0.25, -11, 11],
            [0.34, 11, -11],
            [0.44, -11],
            [0.56, 11, -11],
            [0.72, -11, 11],
            [0.8, 11],
            [0.89, 11, -11],
        ],
        jams: [0.22, 0.5, 0.86],
        embers: [
            { x: 34, y: 27 },
            { x: 92, y: 30 },
        ],
        gusts: [[0.46, 'west']],
        eyes: [
            { x: 32, y: 33 },
            { x: 88, y: 35 },
        ],
    },
    {
        id: 'breakwater',
        name: 'East Breakwater',
        about: 'Hard wind, and more wreckage in the way.',
        next: ['lighthouse'],
        canyon: {
            route: [
                { x: 10, y: 45 },
                { x: 19, y: 24 },
                { x: 36, y: 11 },
                { x: 51, y: 27 },
                { x: 62, y: 44 },
                { x: 80, y: 43 },
                { x: 89, y: 24 },
                { x: 105, y: 12 },
                { x: 122, y: 27 },
            ],
            half: HALF,
            coves: [
                { at: { x: 38, y: 25 }, radius: 5 },
                { at: { x: 76, y: 31 }, radius: 5 },
            ],
        },
        barge: 0.135,
        drifter: 0.19,
        waves: [
            [0.06, -11],
            [0.17, 11, -11],
            [0.3, 11],
            [0.42, -11, 11],
            [0.54, 11],
            [0.64, -11, 11],
            [0.76, -11],
            [0.88, 11, -11],
        ],
        jams: [0.24, 0.42, 0.62, 0.84],
        embers: [
            { x: 37, y: 28 },
            { x: 75, y: 29 },
        ],
        gusts: [
            [0.14, 'east'],
            [0.36, 'south'],
            [0.56, 'west'],
            [0.78, 'north'],
        ],
        eyes: [],
    },
    {
        id: 'lighthouse',
        name: 'Outer Light',
        about: 'Everything at once, all the way to the lighthouse.',
        next: [],
        canyon: {
            route: [
                { x: 10, y: 36 },
                { x: 16, y: 15 },
                { x: 32, y: 12 },
                { x: 39, y: 32 },
                { x: 54, y: 45 },
                { x: 70, y: 33 },
                { x: 76, y: 13 },
                { x: 94, y: 12 },
                { x: 100, y: 33 },
                { x: 112, y: 44 },
                { x: 122, y: 30 },
            ],
            half: HALF,
            coves: [
                { at: { x: 27, y: 25 }, radius: 5 },
                { at: { x: 58, y: 31 }, radius: 6 },
                { at: { x: 88, y: 25 }, radius: 5 },
            ],
        },
        barge: 0.14,
        drifter: 0.18,
        waves: [
            [0.04, 11],
            [0.13, -11],
            [0.24, 11, -11],
            [0.29, -11, 11],
            [0.38, -11],
            [0.46, 11, -11],
            [0.55, 11],
            [0.64, -11, 11],
            [0.75, -11],
            [0.9, 11, -11],
        ],
        jams: [0.2, 0.4, 0.6, 0.83],
        embers: [
            { x: 26, y: 27 },
            { x: 58, y: 28 },
            { x: 87, y: 27 },
        ],
        gusts: [
            [0.14, 'south'],
            [0.52, 'west'],
            [0.7, 'east'],
        ],
        eyes: [{ x: 57, y: 34 }],
    },
];

const canyons = new Map(
    sites.map(({ id, canyon }) => [id, createCanyon(canyon)]),
);
export function canyonOf(id: string) {
    const canyon = canyons.get(id);
    if (!canyon) throw new Error(`No canyon is named "${id}"`);
    return canyon;
}

const inside = ({ x, y }: Point): Point => ({
    x: Math.min(WIDTH - 2, Math.max(2, x)),
    y: Math.min(HEIGHT - 2, Math.max(2, y)),
});

/** Lamps saved on the whole journey that put one more ember in the way. */
export const LAMPS = 3;
/** Where those float, near the cliffs, by how much of the canyon is behind them. */
const GIFTS = [0.12, 0.36, 0.7];
/** How many embers this many lamps give. */
export const gifts = (lamps: number) =>
    Math.min(GIFTS.length, Math.floor(lamps / LAMPS));

export function rules(site: Site, embers = 0): GameSpec {
    const canyon = canyonOf(site.id);
    const end = canyon.course[canyon.course.length - 1];
    const still = (kind: string, at: Point): Spawn => ({ kind, tick: 0, at });
    /** When the barge gets there. */
    const due = (part: number) =>
        Math.round((part * canyon.length) / site.barge);
    /** The wind bends shots, and pushes the beacon. At rest that is a slow drift, because its friction holds it. */
    const blows = (kind: Wind): Contact[] =>
        (
            [
                ['pulse', 0.03],
                ['beacon', 0.016],
            ] as const
        ).map(([second, speed]) => ({
            first: kind,
            second,
            effects: [
                {
                    type: 'launch',
                    side: 'second',
                    speed,
                    adds: true,
                    way: WINDS[kind],
                },
            ],
        }));
    const swirl = (second: string, pull: number, spin: number): Contact => ({
        first: 'pool',
        second,
        effects: [
            { type: 'launch', side: 'second', speed: -pull, adds: true },
            {
                type: 'launch',
                side: 'second',
                speed: spin,
                adds: true,
                around: true,
            },
        ],
    });
    const gone = { type: 'remove', side: 'second' } as const;
    return {
        version: 1,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, charge: CHARGE, docked: 0 },
        statuses: [
            // An ember is a second gun for a while.
            {
                id: 'bright',
                duration: 8 * TICKS_PER_SECOND,
                emitter: {
                    kind: 'pulse',
                    cooldown: 9,
                    aim: { target: 'target', range: RANGE + 2, speed: 0.95 },
                },
            },
        ],
        kinds: [
            { id: 'bank', radius: BANK },
            ...Object.keys(WINDS).map((id) => ({ id, radius: 8 })),
            // Its middle swallows drifters, and spits the beacon out.
            { id: 'eye', radius: 1, carries: [{ kind: 'pool' }] },
            {
                id: 'pool',
                radius: 5,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            { id: 'dock', radius: 1 },
            { id: 'jam', radius: 1.9, health: 6, tags: ['target'] },
            { id: 'ember', radius: 1 },
            {
                id: 'barge',
                radius: 1.7,
                movement: [{ type: 'path', path: 'course', speed: site.barge }],
                carries: [{ kind: 'halo' }],
            },
            {
                id: 'halo',
                radius: HALO - 1,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            {
                id: 'beacon',
                radius: 1,
                edge: 'bounce',
                friction: 0.025,
                carries: [{ kind: 'reach' }],
                emitter: {
                    kind: 'pulse',
                    cooldown: 12,
                    aim: { target: 'target', range: RANGE, speed: 0.95 },
                },
            },
            // Only shows how far it shoots.
            {
                id: 'reach',
                radius: RANGE,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            // They fly, so the cliffs don't stop them.
            {
                id: 'drifter',
                radius: 0.9,
                health: 1,
                tags: ['target'],
                movement: [
                    {
                        type: 'seek',
                        target: 'barge',
                        range: 200,
                        speed: site.drifter,
                    },
                ],
            },
            { id: 'pulse', radius: 0.45, lifetime: 14 },
        ],
        paths: [{ id: 'course', points: canyon.course }],
        spawns: [
            ...canyon.banks(BANK).map((at) => still('bank', inside(at))),
            ...site.gusts.map(([part, wind]) => still(wind, canyon.at(part))),
            ...site.eyes.map((at) => still('eye', at)),
            still('dock', end),
            ...site.jams.map((part) => still('jam', canyon.at(part))),
            ...site.embers.map((at) => still('ember', at)),
            ...GIFTS.slice(0, embers).map((part) =>
                still('ember', canyon.at(part, -5)),
            ),
            still('barge', canyon.at(0)),
            still('beacon', canyon.at(6 / canyon.length)),
            ...site.waves.flatMap(([part, ...sides]) =>
                sides.map((beside, i) => ({
                    kind: 'drifter',
                    // The second of a pair comes from a little farther ahead.
                    at: inside(canyon.at(part + i * 0.03, beside)),
                    tick: Math.max(1, due(part) - 20),
                })),
            ),
        ],
        commands: [
            {
                id: 'sail',
                target: 'beacon',
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: pilot.thrust,
                        adds: true,
                    },
                ],
            },
        ],
        contacts: [
            ...(Object.keys(WINDS) as Wind[]).flatMap(blows),
            swirl('beacon', 0.027, 0.012),
            swirl('pulse', 0.03, 0.03),
            {
                first: 'pool',
                second: 'drifter',
                effects: [
                    { type: 'push', side: 'second', share: 0, distance: -0.22 },
                ],
            },
            {
                first: 'eye',
                second: 'drifter',
                effects: [gone, { type: 'add', counter: 'score', amount: 20 }],
            },
            {
                first: 'eye',
                second: 'beacon',
                effects: [{ type: 'launch', side: 'second', speed: 0.5 }],
            },
            // The lamp keeps the beacon at a distance, more than its friction holds.
            {
                first: 'halo',
                second: 'beacon',
                effects: [
                    { type: 'launch', side: 'second', speed: 0.06, adds: true },
                ],
            },
            ...['bank', 'jam', 'barge'].map(
                (first): Contact => ({
                    first,
                    second: 'beacon',
                    effects: [
                        { type: 'push', side: 'second' },
                        { type: 'bounce', side: 'second', keep: 0.2 },
                    ],
                }),
            ),
            {
                first: 'pulse',
                second: 'target',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                    { type: 'add', counter: 'score', amount: 5 },
                ],
            },
            {
                first: 'barge',
                second: 'target',
                effects: [gone, { type: 'add', counter: 'charge', amount: -1 }],
            },
            {
                first: 'beacon',
                second: 'ember',
                effects: [
                    gone,
                    { type: 'apply', side: 'first', status: 'bright' },
                    { type: 'add', counter: 'score', amount: 50 },
                ],
            },
            {
                first: 'barge',
                second: 'dock',
                effects: [
                    gone,
                    {
                        type: 'add',
                        counter: 'score',
                        amount: 100,
                        times: 'charge',
                    },
                    { type: 'add', counter: 'docked', amount: 1 },
                ],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'charge',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'docked',
                    comparison: 'at-least',
                    value: 1,
                },
            },
        ],
    };
}

/** Every place without gifts, and then with 1, 2 and 3. Made once, so that a spec tells its place. */
const made = sites.map((site) =>
    [0, ...GIFTS.map((_, i) => i + 1)].map((embers) => rules(site, embers)),
);
/** The rules of a place, once this many lamps are saved. */
export const specWith = (id: string, lamps: number) =>
    made[sites.findIndex((site) => site.id === id)][gifts(lamps)];
/** Which place these rules are for. The first one, if they are for none. */
export const idOf = (spec: GameSpec) =>
    (sites.find((_, i) => made[i].includes(spec)) ?? sites[0]).id;

/** The way to the outer light. */
export const places = {
    start: sites[0].id,
    nodes: sites.map(({ id, name, about, next }) => ({
        id,
        name,
        about,
        next,
        spec: specWith(id, 0),
    })),
};
