/**
 * Pocket Comet: flick the comet, and knock every moon into a black hole.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type {
    ContactEffect,
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec.js';

export const TICKS_PER_SECOND = 12;
/** Flicks to start with. Each moon that goes down gives one more. */
export const FLICKS = 6;
/** Arena units to pull back for a full-strength flick. */
export const REACH = 7;

type Table = Readonly<{
    name: string;
    moons: readonly Point[];
    novas?: readonly Point[];
    springs?: readonly Point[];
    sand?: readonly Point[];
    ice?: readonly Point[];
    blooms?: readonly Point[];
}>;

const START: Point = { x: 9, y: 21 };
const HOLES: readonly Point[] = [
    { x: 1.6, y: 1.6 },
    { x: 16.4, y: 1.6 },
    { x: 1.6, y: 24.4 },
    { x: 16.4, y: 24.4 },
];

/** Played in this order. A new one is only a list of places. */
const TABLES: readonly Table[] = [
    {
        name: 'Open sky',
        moons: [
            { x: 9, y: 6 },
            { x: 7, y: 9 },
            { x: 11, y: 9 },
            { x: 4, y: 13 },
            { x: 14, y: 13 },
        ],
        novas: [{ x: 9, y: 12.4 }],
        springs: [
            { x: 3.2, y: 7.2 },
            { x: 14.8, y: 18 },
        ],
    },
    {
        name: 'Dust and ice',
        moons: [
            { x: 4, y: 5 },
            { x: 14, y: 5 },
            { x: 5, y: 12 },
            { x: 13, y: 12 },
            { x: 9, y: 9 },
        ],
        novas: [{ x: 9, y: 5 }],
        sand: [{ x: 9, y: 14 }],
        ice: [
            { x: 3.5, y: 8.5 },
            { x: 14.5, y: 8.5 },
        ],
    },
    {
        name: 'Frozen belt',
        moons: [
            { x: 3, y: 9 },
            { x: 7, y: 8 },
            { x: 11, y: 8 },
            { x: 15, y: 9 },
            { x: 9, y: 3.5 },
        ],
        novas: [
            { x: 5, y: 5 },
            { x: 13, y: 5 },
        ],
        springs: [{ x: 9, y: 11.5 }],
        sand: [
            { x: 3, y: 18 },
            { x: 15, y: 18 },
        ],
        ice: [
            { x: 5, y: 9 },
            { x: 9, y: 8 },
            { x: 13, y: 9 },
        ],
    },
    {
        name: 'Giant garden',
        moons: [
            { x: 4, y: 8 },
            { x: 14, y: 8 },
            { x: 9, y: 4 },
            { x: 3.5, y: 15 },
            { x: 14.5, y: 15 },
        ],
        novas: [{ x: 9, y: 9 }],
        springs: [{ x: 9, y: 1.2 }],
        ice: [{ x: 9, y: 9 }],
        blooms: [
            { x: 6, y: 16 },
            { x: 12, y: 16 },
            { x: 6, y: 5.5 },
            { x: 12, y: 5.5 },
        ],
    },
];

const ball = {
    radius: 0.85,
    tags: ['ball'],
    edge: 'bounce',
    friction: 0.035,
} as const satisfies Partial<EntityKind>;

/** Two equal balls: they trade speed, and never rest inside each other. */
const knock = (side: 'first' | 'second'): ContactEffect[] => [
    { type: 'bounce', side, share: 0.5, keep: 0.94 },
    { type: 'push', side, share: 0.5 },
];

const each = (kind: string, places: readonly Point[] = []): Spawn[] =>
    places.map((at) => ({ kind, tick: 0, at }));

const build = ({
    moons,
    novas,
    springs,
    sand,
    ice,
    blooms,
}: Table): GameSpec => ({
    version: 1,
    arena: { width: 18, height: 26 },
    counters: { flicks: FLICKS, moons: 0, chain: 0, score: 0 },
    states: ['aim', 'roll', 'lost', 'out'],
    // Each lasts one tick, so it is gone as soon as a ball rolls off.
    statuses: [
        { id: 'dusty', duration: 1, friction: 3 },
        { id: 'icy', duration: 1, friction: 0.15 },
        { id: 'giant', duration: 6 * TICKS_PER_SECOND, size: 1.9 },
    ],
    kinds: [
        { id: 'sand', radius: 3 },
        { id: 'ice', radius: 3 },
        { id: 'hole', radius: 1.3 },
        { id: 'spring', radius: 1 },
        // One hit sets it off, and the blast sends every ball near it flying.
        { id: 'nova', radius: 0.8 },
        { id: 'bloom', radius: 0.7 },
        { id: 'blast', radius: 4.2, lifetime: 2 },
        {
            ...ball,
            id: 'moon',
            drops: [
                { on: 'remove', counter: 'moons', amount: 1 },
                { on: 'remove', counter: 'flicks', amount: 1 },
                // The second moon of one flick scores double, the third triple.
                { on: 'remove', counter: 'chain', amount: 1 },
                {
                    on: 'remove',
                    counter: 'score',
                    amount: 100,
                    times: 'chain',
                },
            ],
        },
        { ...ball, id: 'comet' },
    ],
    spawns: [
        ...each('sand', sand),
        ...each('ice', ice),
        ...each('hole', HOLES),
        ...each('spring', springs),
        ...each('nova', novas),
        ...each('bloom', blooms),
        ...each('moon', moons),
        { kind: 'comet', tick: 0, at: START },
        // After it fell into a hole, a new one appears at the start.
        { kind: 'comet', state: 'lost', tick: 0, at: START },
    ],
    commands: [
        {
            id: 'flick',
            target: 'comet',
            state: 'aim',
            cost: { counter: 'flicks', amount: 1 },
            effects: [
                { type: 'set', counter: 'chain', to: 0 },
                { type: 'launch', side: 'first', speed: 1.7 },
            ],
        },
    ],
    contacts: [
        {
            first: 'sand',
            second: 'ball',
            effects: [{ type: 'apply', side: 'second', status: 'dusty' }],
        },
        {
            first: 'ice',
            second: 'ball',
            effects: [{ type: 'apply', side: 'second', status: 'icy' }],
        },
        {
            first: 'ball',
            second: 'ball',
            effects: [...knock('first'), ...knock('second')],
        },
        {
            first: 'spring',
            second: 'ball',
            effects: [
                { type: 'push', side: 'second' },
                { type: 'launch', side: 'second', speed: 1.1 },
            ],
        },
        {
            first: 'nova',
            second: 'ball',
            effects: [
                { type: 'spawn', side: 'first', kind: 'blast' },
                { type: 'remove', side: 'first' },
            ],
        },
        // Whatever eats a bloom, comet or moon, is a giant for a while.
        {
            first: 'bloom',
            second: 'ball',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'apply', side: 'second', status: 'giant' },
            ],
        },
        {
            first: 'blast',
            second: 'ball',
            effects: [{ type: 'launch', side: 'second', speed: 1.3 }],
        },
    ],
    proximity: [
        {
            first: 'hole',
            second: 'ball',
            range: 1.35,
            enter: [{ type: 'remove', side: 'second' }],
        },
    ],
    transitions: [
        {
            from: 'aim',
            to: 'roll',
            when: {
                type: 'count',
                of: 'launched',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            from: 'aim',
            to: 'out',
            when: {
                type: 'counter',
                counter: 'flicks',
                comparison: 'at-most',
                value: 0,
            },
        },
        // The comet can be pushed into a hole while it waits, too.
        {
            from: 'aim',
            to: 'lost',
            when: {
                type: 'count',
                of: 'comet',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            from: 'roll',
            to: 'lost',
            when: {
                type: 'count',
                of: 'comet',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            from: 'roll',
            to: 'aim',
            when: {
                type: 'count',
                of: 'launched',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            from: 'lost',
            to: 'roll',
            when: {
                type: 'count',
                of: 'comet',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'count',
                of: 'moon',
                comparison: 'at-most',
                value: 0,
            },
        },
        { result: 'lost', when: { type: 'state', state: 'out' } },
    ],
});

export const tables = TABLES.map((table) => ({
    name: table.name,
    spec: build(table),
}));
