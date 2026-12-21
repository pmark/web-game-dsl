import type { GameSpec } from '../../src/gamespec/spec.js';
import type { WorldMap } from '../../src/gamespec/worldMap.js';

export const tickRate = 60;
type Wave = readonly [seconds: number, x: number, y: number];
const harborWaves: readonly Wave[] = [
    [0.5, 51, 45],
    [1.4, 295, 40],
    [2.8, 149, 38],
    [5.8, 55, 56],
    [6.3, 304, 43],
    [6.6, 188, 30],
    [9.7, 83, 34],
    [10.2, 280, 37],
    [10.6, 187, 26],
    [13, 43, 68],
    [13.35, 319, 66],
    [13.7, 177, 32],
];

export const sites = [
    {
        id: 'harbor',
        name: 'Harbor Gate',
        next: ['shoals', 'breakwater'],
        description: 'Intercept the first tide and open the coastal routes.',
        waves: harborWaves,
        seconds: 20,
        speed: 68,
        gateX: 180,
    },
    {
        id: 'shoals',
        name: 'West Shoals',
        next: ['lighthouse'],
        description:
            'Fast drifters rush the west gate. Intercept them on the left.',
        waves: harborWaves.map(
            ([seconds, x, y]): Wave => [seconds * 0.84, x, y],
        ),
        seconds: 18,
        speed: 78,
        gateX: 76,
    },
    {
        id: 'breakwater',
        name: 'East Breakwater',
        next: ['lighthouse'],
        description: 'Wide waves converge on the east gate. Cover the right.',
        waves: harborWaves.map(
            ([seconds, x, y], index): Wave => [
                seconds,
                index % 2 ? 26 : 334,
                y,
            ],
        ),
        seconds: 21,
        speed: 64,
        gateX: 284,
    },
    {
        id: 'lighthouse',
        name: 'Outer Light',
        next: [],
        description: 'Hold the lighthouse through the final surge.',
        waves: [
            ...harborWaves,
            [14, 90, 85],
            [15.8, 270, 75],
            [16.8, 180, 85],
        ] as readonly Wave[],
        seconds: 23,
        speed: 72,
        gateX: 180,
    },
] as const;

type Site = (typeof sites)[number];
export const world = { start: 'harbor', nodes: sites } satisfies WorldMap;

export const areas = [
    {
        id: 'coast',
        name: 'Harbor Coast',
        nodes: ['harbor', 'shoals', 'breakwater'],
    },
    { id: 'outer', name: 'Outer Reach', nodes: ['lighthouse'] },
] as const;

export function encounter(site: Site): GameSpec {
    return {
        version: 1,
        arena: { width: 360, height: 432 },
        counters: { charge: 3, deflected: 0 },
        kinds: [
            { id: 'gate', radius: 21 },
            {
                id: 'beacon',
                radius: 13,
                movement: [{ type: 'pointer', speed: 260 / tickRate }],
                emitter: {
                    kind: 'pulse',
                    cooldown: 57,
                    aim: { target: 'drifter', range: 108, speed: 6 },
                },
            },
            {
                id: 'drifter',
                radius: 12,
                movement: [
                    {
                        type: 'seek',
                        target: 'gate',
                        range: 563,
                        speed: site.speed / tickRate,
                    },
                ],
            },
            { id: 'pulse', radius: 5, lifetime: 39 },
        ],
        spawns: [
            { kind: 'gate', tick: 0, at: { x: site.gateX, y: 386 } },
            { kind: 'beacon', tick: 0, at: { x: 62, y: 335 } },
            ...site.waves.map(([seconds, x, y]) => ({
                kind: 'drifter',
                tick: Math.round(seconds * tickRate),
                at: { x, y },
            })),
        ],
        contacts: [
            {
                first: 'pulse',
                second: 'drifter',
                effects: [
                    { type: 'add', counter: 'deflected', amount: 1 },
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'drifter',
                second: 'gate',
                effects: [
                    { type: 'add', counter: 'charge', amount: -1 },
                    { type: 'remove', side: 'first' },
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
                when: { type: 'tick', atLeast: site.seconds * tickRate },
            },
        ],
    };
}
