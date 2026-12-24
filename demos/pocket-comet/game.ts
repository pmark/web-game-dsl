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
} from '../../src/gamespec/spec.js';

export const TICKS_PER_SECOND = 12;
/** Flicks to start with. Each moon that goes down gives one more. */
export const FLICKS = 6;
/** Arena units to pull back for a full-strength flick. */
export const REACH = 7;

const START: Point = { x: 9, y: 21 };
const HOLES: readonly Point[] = [
    { x: 1.6, y: 1.6 },
    { x: 16.4, y: 1.6 },
    { x: 1.6, y: 24.4 },
    { x: 16.4, y: 24.4 },
];
const MOONS: readonly Point[] = [
    { x: 9, y: 6 },
    { x: 7, y: 9 },
    { x: 11, y: 9 },
    { x: 4, y: 13 },
    { x: 14, y: 13 },
];
const NOVAS: readonly Point[] = [{ x: 9, y: 12.4 }];
const SPRINGS: readonly Point[] = [
    { x: 3.2, y: 7.2 },
    { x: 14.8, y: 18 },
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

export const pocketComet = {
    version: 1,
    arena: { width: 18, height: 26 },
    counters: { flicks: FLICKS, moons: 0 },
    states: ['aim', 'roll', 'lost', 'out'],
    kinds: [
        { id: 'hole', radius: 1.3 },
        { id: 'spring', radius: 1 },
        // One hit sets it off, and the blast sends every ball near it flying.
        { id: 'nova', radius: 0.8 },
        { id: 'blast', radius: 4.2, lifetime: 2 },
        {
            ...ball,
            id: 'moon',
            drops: [
                { on: 'remove', counter: 'moons', amount: 1 },
                { on: 'remove', counter: 'flicks', amount: 1 },
            ],
        },
        { ...ball, id: 'comet' },
    ],
    spawns: [
        ...HOLES.map((at) => ({ kind: 'hole', tick: 0, at })),
        ...SPRINGS.map((at) => ({ kind: 'spring', tick: 0, at })),
        ...NOVAS.map((at) => ({ kind: 'nova', tick: 0, at })),
        ...MOONS.map((at) => ({ kind: 'moon', tick: 0, at })),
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
            effects: [{ type: 'launch', side: 'first', speed: 1.7 }],
        },
    ],
    contacts: [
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
} satisfies GameSpec;
