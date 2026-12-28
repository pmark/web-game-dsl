import type { GameDefinition } from '../../scaffold/definition';
import type { GameSpec } from '../../src/gamespec/spec';

const SECONDS = 10;
const TICKS_PER_SECOND = 12; // The scaffold advances the simulation at 12 Hz.
const parcels = [
    { x: 7, y: 3 },
    { x: 7, y: 9 },
];

export const courier = {
    version: 1,
    arena: { width: 20, height: 12 },
    counters: { parcels: 0, delivered: 0, hit: 0, seconds: SECONDS },
    states: ['pickup', 'deliver'],
    kinds: [
        {
            id: 'courier',
            radius: 0.65,
            movement: [{ type: 'pointer', speed: 0.65 }],
        },
        { id: 'parcel', radius: 0.8 },
        { id: 'exit', radius: 1 },
        {
            id: 'patrol',
            radius: 0.7,
            movement: [{ type: 'patrol', axis: 'y', speed: 0.3 }],
        },
    ],
    spawns: [
        { kind: 'courier', tick: 0, at: { x: 2, y: 6 } },
        ...parcels.map((at) => ({ kind: 'parcel', tick: 0, at })),
        { kind: 'exit', tick: 0, at: { x: 18, y: 6 } },
        { kind: 'patrol', tick: 0, at: { x: 12, y: 6 } },
        { kind: 'patrol', tick: 0, at: { x: 4, y: 1 } },
    ],
    contacts: [
        {
            first: 'courier',
            second: 'parcel',
            state: 'pickup',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'parcels', amount: 1 },
            ],
        },
        {
            first: 'courier',
            second: 'exit',
            state: 'deliver',
            effects: [{ type: 'add', counter: 'delivered', amount: 1 }],
        },
        {
            first: 'courier',
            second: 'patrol',
            effects: [{ type: 'add', counter: 'hit', amount: 1 }],
        },
    ],
    timers: [
        {
            at: TICKS_PER_SECOND,
            every: TICKS_PER_SECOND,
            effects: [{ type: 'add', counter: 'seconds', amount: -1 }],
        },
    ],
    transitions: [
        {
            from: 'pickup',
            to: 'deliver',
            when: {
                type: 'counter',
                counter: 'parcels',
                comparison: 'at-least',
                value: parcels.length,
            },
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'hit',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'delivered',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'seconds',
                comparison: 'at-most',
                value: 0,
            },
        },
    ],
} as const satisfies GameSpec;

export const game = {
    title: 'Courier Run',
    cabinet: {
        panel: '#c9683a',
        trim: '#22140f',
        marquee: '#ffe2a6',
        buttons: ['#1f6fc4', '#ffc91f'],
    },
    instructions: `Slide your thumb to run the blue courier. Grab both gold parcels, dodge the red patrols, and reach the green exit in ${SECONDS} seconds.`,
    colors: {
        courier: '#3ca8ff',
        parcel: '#e8ac26',
        exit: '#36a76e',
        patrol: '#ed6475',
    },
    spec: courier,
} satisfies GameDefinition;
