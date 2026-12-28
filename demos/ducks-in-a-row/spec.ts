/**
 * Ducks in a Row: lead lost ducklings to the pond, and quack the foxes away.
 *
 * Every duckling in the row answers its mother's quack with a peep that scares
 * foxes too. So a long row is worth more, tempts more foxes, and is louder.
 * Speeds are arena units per tick and durations are ticks, at 20 per second.
 */
import type { ContactEffect, GameSpec, Spawn } from '../../src/gamespec/spec';

export const LEVELS = 8;
/** Points that a level asks for. Ducklings home in one row score 10, 20, 30... */
export const goalOf = (level: number) => 600 + 150 * (level - 1);
/** Losing this many to the foxes loses the level. */
export const MOST_TAKEN = 5;
/** How long a day lasts, in ticks. */
export const LASTS = 1200;
/** Ticks until she has the breath for another quack. */
export const BREATH = 40;
export const POND = { x: 9, y: 13 };
/** Where foxes live. Two more dens open in level 3 and level 5. */
const DENS = [
    { x: 1.3, y: 4 },
    { x: 16.7, y: 22 },
    { x: 16.7, y: 4 },
    { x: 1.3, y: 22 },
];

/**
 * It runs for its den. The fox is removed at once and another kind takes its place,
 * so nothing else that it touches in the same tick finds it. `become` would wait
 * for the end of the tick, and let two peeps scare one fox twice.
 */
const spook: ContactEffect[] = [
    { type: 'spawn', side: 'second', kind: 'spooked' },
    { type: 'remove', side: 'second' },
];

export const specFor = (seed: number, level = 1): GameSpec => {
    const dens = DENS.slice(0, level < 3 ? 2 : level < 5 ? 3 : 4);
    const put = (kind: string, tick: number, x: number, y: number): Spawn => ({
        kind,
        tick,
        at: { x, y },
    });
    return {
        version: 1,
        seed,
        arena: { width: 18, height: 26 },
        counters: { score: 0, goal: goalOf(level), row: 0, found: 0, taken: 0 },
        // A row lasts from the first duckling that joins until none is left in it.
        states: ['alone', 'leading'],
        limits: { entities: 160 },
        statuses: [
            // Her wings are out and her beak is open.
            { id: 'quacking', duration: 9 },
            // A duckling answers, as loud as it can.
            { id: 'peeping', duration: 5, carries: [{ kind: 'peep' }] },
            { id: 'alarmed', duration: 24 },
            // A fox is near, and she has the breath to do something about it.
            { id: 'urging', duration: 40 },
            // It has heard its mother, or smells bread.
            {
                id: 'called',
                duration: 90,
                movement: [
                    { type: 'seek', target: 'mother', range: 60, speed: 0.3 },
                ],
            },
            // The golden egg: a big goose that honks without a pause.
            {
                id: 'goose',
                duration: 140,
                speed: 1.3,
                carries: [{ kind: 'honk' }],
            },
        ],
        kinds: [
            { id: 'pond', radius: 2.6 },
            { id: 'den', radius: 0.9 },
            // Unseen. Things turn up from these.
            {
                id: 'reeds',
                radius: 0.1,
                emitter: { kind: 'lost', cooldown: 26, place: 'anywhere' },
            },
            {
                id: 'bakery',
                radius: 0.1,
                emitter: {
                    kind: 'bread',
                    cooldown: 260,
                    chance: 0.7,
                    place: 'anywhere',
                },
            },
            {
                id: 'nest',
                radius: 0.1,
                emitter: {
                    kind: 'egg',
                    cooldown: 390,
                    chance: 0.7,
                    place: 'anywhere',
                },
            },
            {
                id: 'burrow',
                radius: 0.1,
                emitter: {
                    kind: 'peeking',
                    cooldown: Math.round(130 * 0.9 ** (level - 1)),
                },
            },
            { id: 'bread', radius: 0.8, lifetime: 220, tags: ['stray'] },
            { id: 'egg', radius: 0.8, lifetime: 220, tags: ['stray'] },
            // It gives up and hides in the reeds if nobody comes.
            { id: 'lost', radius: 0.55, lifetime: 260, tags: ['stray'] },
            {
                id: 'duckling',
                radius: 0.55,
                movement: [
                    { type: 'follow', distance: 1.15, speed: 0.6, trail: true },
                ],
            },
            // Home. It paddles about for a while.
            {
                id: 'swimmer',
                radius: 0.38,
                lifetime: 240,
                movement: [
                    { type: 'seek', target: 'pond', range: 9, speed: 0.08 },
                ],
            },
            // Eyes in the dark, before it comes out.
            {
                id: 'peeking',
                radius: 0.8,
                lifetime: 26,
                drops: [{ on: 'expire', kind: 'fox' }],
            },
            {
                id: 'fox',
                radius: 0.8,
                tags: ['sly'],
                movement: [
                    { type: 'seek', target: 'duckling', range: 40, speed: 0.2 },
                    { type: 'seek', target: 'pond', range: 40, speed: 0.05 },
                ],
            },
            // It has one in its mouth, and takes it home.
            {
                id: 'thief',
                radius: 0.8,
                tags: ['sly'],
                movement: [
                    { type: 'seek', target: 'den', range: 40, speed: 0.17 },
                ],
            },
            {
                id: 'spooked',
                radius: 0.8,
                movement: [
                    { type: 'seek', target: 'den', range: 40, speed: 0.5 },
                ],
            },
            // Her next quack, and how far it carries.
            {
                id: 'voice',
                radius: 0.1,
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
            { id: 'quack', radius: 4.2, lifetime: 3, tags: ['loud'] },
            // Unseen. The quack goes down the row, so the answers come in turn.
            {
                id: 'near',
                radius: 0.1,
                lifetime: 3,
                drops: [{ on: 'expire', kind: 'far' }],
            },
            {
                id: 'far',
                radius: 0.1,
                lifetime: 3,
                drops: [{ on: 'expire', kind: 'farthest' }],
            },
            { id: 'farthest', radius: 0.1, lifetime: 3 },
            {
                id: 'peep',
                radius: 2.4,
                tags: ['loud'],
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
            {
                id: 'honk',
                radius: 3.4,
                tags: ['loud'],
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
            // Unseen, where a thief let go, for the page to show.
            { id: 'rescue', radius: 0.1, lifetime: 1 },
            // Unseen. The smell of bread, everywhere for a moment.
            { id: 'smell', radius: 0.1, lifetime: 2 },
            {
                id: 'mother',
                radius: 0.9,
                movement: [{ type: 'pointer', speed: 0.4 }],
                carries: [{ kind: 'voice', return: BREATH }],
            },
        ],
        spawns: [
            put('pond', 0, POND.x, POND.y),
            ...dens.flatMap(({ x, y }, i) => [
                put('den', 0, x, y),
                // Dens take turns, so that foxes come one after another.
                put('burrow', i * 70, x, y),
            ]),
            ...['reeds', 'bakery', 'nest'].map((kind) => put(kind, 0, 9, 13)),
            put('mother', 0, 9, 18),
            // A row to start with, and a fox that wants it.
            put('lost', 0, 6, 20),
            put('lost', 0, 8, 22),
            put('lost', 0, 11, 22.5),
            put('lost', 0, 13, 20),
            put('lost', 0, 14, 7),
            put('lost', 0, 4, 9),
            put('peeking', 50, dens[1].x, dens[1].y),
            put('bread', 240, 5, 7),
            put('egg', 480, 13, 20),
        ],
        contacts: [
            // Lost ducklings come running to whatever is loud.
            {
                first: 'loud',
                second: 'lost',
                effects: [{ type: 'apply', side: 'second', status: 'called' }],
            },
            {
                state: 'alone',
                first: 'mother',
                second: 'lost',
                effects: [{ type: 'set', counter: 'row', to: 0 }],
            },
            // In the row it walks in line, and no longer runs to her.
            {
                first: 'mother',
                second: 'lost',
                effects: [
                    { type: 'clear', side: 'second', status: 'called' },
                    { type: 'join', side: 'second' },
                    { type: 'become', side: 'second', kind: 'duckling' },
                    { type: 'add', counter: 'found', amount: 1 },
                ],
            },
            {
                first: 'pond',
                second: 'duckling',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'swimmer' },
                    { type: 'add', counter: 'row', amount: 1 },
                    { type: 'add', counter: 'score', amount: 10, times: 'row' },
                ],
            },
            // It isn't eaten. There is time to get it back.
            {
                first: 'fox',
                second: 'duckling',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'first', kind: 'thief' },
                    { type: 'remove', side: 'first' },
                ],
            },
            {
                first: 'den',
                second: 'thief',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'taken', amount: 1 },
                ],
            },
            {
                first: 'den',
                second: 'spooked',
                effects: [{ type: 'remove', side: 'second' }],
            },
            // Whatever is loud scares whoever is sly, and so does bumping into her.
            ...['loud', 'mother'].flatMap((first) => [
                {
                    first,
                    second: 'thief',
                    effects: [
                        {
                            type: 'spawn',
                            side: 'second',
                            kind: 'lost',
                        } as const,
                        {
                            type: 'spawn',
                            side: 'second',
                            kind: 'rescue',
                        } as const,
                        ...spook,
                    ],
                },
                { first, second: 'fox', effects: spook },
            ]),
            {
                first: 'quack',
                second: 'mother',
                effects: [
                    { type: 'apply', side: 'second', status: 'quacking' },
                ],
            },
            {
                first: 'mother',
                second: 'bread',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'smell' },
                ],
            },
            {
                first: 'mother',
                second: 'egg',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'apply', side: 'first', status: 'goose' },
                ],
            },
            // Foxes don't swim, and nothing to pick up lies in the pond or a den.
            ...[
                ['pond', 'sly'],
                ['pond', 'spooked'],
                ['pond', 'stray'],
                ['den', 'stray'],
            ].map(([first, second]) => ({
                first,
                second,
                effects: [{ type: 'push', side: 'second' } as const],
            })),
            ...['fox', 'swimmer'].map((kind) => ({
                first: kind,
                second: kind,
                effects: [
                    { type: 'push', side: 'first', share: 0.5 } as const,
                    { type: 'push', side: 'second', share: 0.5 } as const,
                ],
            })),
        ],
        proximity: [
            ...(
                [
                    ['near', 3],
                    ['far', 6],
                    ['farthest', 40],
                ] as const
            ).map(([first, range]) => ({
                first,
                second: 'duckling',
                range,
                enter: [
                    {
                        type: 'apply',
                        side: 'second',
                        status: 'peeping',
                    } as const,
                ],
            })),
            {
                first: 'smell',
                second: 'lost',
                range: 40,
                enter: [{ type: 'apply', side: 'second', status: 'called' }],
            },
            {
                first: 'sly',
                second: 'voice',
                range: 6,
                enter: [{ type: 'apply', side: 'second', status: 'urging' }],
            },
            // A duckling sees it coming.
            {
                first: 'fox',
                second: 'duckling',
                range: 4,
                enter: [{ type: 'apply', side: 'second', status: 'alarmed' }],
            },
        ],
        transitions: (
            [
                ['alone', 'leading', 'at-least', 1],
                ['leading', 'alone', 'at-most', 0],
            ] as const
        ).map(([from, to, comparison, value]) => ({
            from,
            to,
            when: { type: 'count', of: 'duckling', comparison, value },
        })),
        commands: [
            {
                id: 'quack',
                target: 'voice',
                effects: [
                    { type: 'spawn', side: 'first', kind: 'quack' },
                    { type: 'spawn', side: 'first', kind: 'near' },
                    { type: 'remove', side: 'first' },
                ],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'score',
                    comparison: 'at-least',
                    value: goalOf(level),
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'taken',
                    comparison: 'at-least',
                    value: MOST_TAKEN,
                },
            },
            { result: 'lost', when: { type: 'tick', atLeast: LASTS } },
        ],
    };
};
