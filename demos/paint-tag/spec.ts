/**
 * Paint Tag: lead the chasers to a paint can, and splash them all at once.
 *
 * A game of tag with one rule for each color. A teal dot that touches a coral one
 * turns it teal. Paint turns every teal dot in its ring coral. Teal dots run after
 * whoever is nearest, so a crowd gathers behind you by itself, and the trick is to
 * step on a can when the crowd is there. Speeds are arena units per tick and
 * durations are ticks, at 20 per second.
 */
import { readMap } from '../../src/gamespec/map';
import type { GameSpec } from '../../src/gamespec/spec';

export const LEVELS = 10;
export const HEARTS = 3;
export const ARENA = { width: 18, height: 22 };
/** How far paint splashes from its can. */
export const SPLASH = 3.4;
/** How long you are safe after a touch, in ticks. */
const SAFE = 40;

/** `t` is a teal dot, `c` a coral one, `o` a can and `#` a wall. */
const OPEN = [
    '..................',
    '......t.t.t.......',
    '.......t.t........',
    '..................',
    '..................',
    '..................',
    '..................',
    '..................',
    '........o.........',
    '..................',
    '..................',
    '..................',
    '........Y.........',
    '..................',
    '...o..........o...',
    '..................',
    '..................',
    '.....c......c.....',
    '..................',
    '..................',
];
const PILLARS = [
    '..................',
    '......t.t.t.......',
    '.......t.t........',
    '..................',
    '..................',
    '...##........##...',
    '...##........##...',
    '..................',
    '........o.........',
    '..................',
    '..................',
    '..................',
    '........Y.........',
    '...##........##...',
    '...##........##...',
    '..................',
    '..o............o..',
    '.....c......c.....',
    '..................',
    '..................',
];
const HEDGES = [
    '..................',
    '......t....t......',
    '.......t..t.......',
    '..................',
    '..................',
    '..................',
    '...####....####...',
    '..................',
    '..................',
    '........o.........',
    '..................',
    '..................',
    '........Y.........',
    '..................',
    '...####....####...',
    '..................',
    '..o............o..',
    '.....c......c.....',
    '..................',
    '..................',
];

const NEVER = 100_000;
/** A row of nothing at the top and at the bottom, for all fields. */
const ROOM = '..................';

/** Changes a little at a time: first more dots, then walls, then fast ones. */
const levelOf = (level: number) => ({
    rows: level < 3 ? OPEN : level % 2 ? PILLARS : HEDGES,
    goal: 9 + level,
    /** Ticks between two gangs of three teal dots, and between two fast ones. */
    teal: 250 - 4 * level,
    fast: level < 5 ? NEVER : 460 - 10 * level,
});

/** The luck of each level, chosen because someone who reacts late can win it too. */
const LUCK = [9, 9, 14, 5, 20, 28, 56, 24, 4, 48];

export const rules = (level: number, seed = LUCK[level - 1]): GameSpec => {
    const { rows, goal, teal, fast } = levelOf(level);
    const { arena, spawns } = readMap({
        rows: [ROOM, ...rows, ROOM],
        legend: {
            '.': null,
            '#': 'wall',
            t: 'teal',
            c: 'coral',
            o: 'can',
            Y: 'you',
        },
    });
    return {
        version: 1,
        seed,
        arena,
        counters: { hearts: HEARTS, painted: 0, goal },
        limits: { entities: 160 },
        statuses: [
            // In the ring of a can, so it would be painted now.
            { id: 'marked', duration: 2 },
            // Ends just before the skin is back.
            { id: 'ouch', duration: SAFE - 2 },
        ],
        kinds: [
            { id: 'wall', radius: 0.5 },
            // Paint that stays on the floor. Only to look at.
            { id: 'puddle', radius: 2.2, lifetime: 500 },
            // The ring around a can shows how far it splashes.
            {
                id: 'ring',
                radius: SPLASH,
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
            // Unseen. Left where a heart is lost, to show it once each time.
            { id: 'sting', radius: 0.6, lifetime: 2 },
            { id: 'can', radius: 0.6, carries: [{ kind: 'ring' }] },
            // Unseen. It puts out the cans.
            {
                id: 'shelf',
                radius: 0.1,
                emitter: { kind: 'can', cooldown: 75, place: 'anywhere' },
            },
            // Unseen too. Three of these open at once, so teal dots come in gangs.
            {
                id: 'door',
                radius: 0.1,
                emitter: { kind: 'teal', cooldown: teal, place: 'edge' },
            },
            {
                id: 'fastDoor',
                radius: 0.1,
                emitter: { kind: 'fast', cooldown: fast, place: 'edge' },
            },
            {
                id: 'splash',
                radius: SPLASH,
                lifetime: 3,
                drops: [{ on: 'expire', kind: 'puddle' }],
            },
            {
                id: 'coral',
                radius: 0.5,
                tags: ['dot', 'prey'],
                movement: [
                    { type: 'flee', target: 'chaser', range: 3.5, speed: 0.09 },
                ],
            },
            // Just painted, and too slippery to be tagged for a moment.
            {
                id: 'fresh',
                radius: 0.5,
                lifetime: 50,
                tags: ['dot'],
                movement: [
                    { type: 'flee', target: 'chaser', range: 6, speed: 0.2 },
                ],
                drops: [{ on: 'expire', kind: 'coral' }],
            },
            ...(
                [
                    ['teal', 0.105],
                    ['fast', 0.145],
                ] as const
            ).map(([id, speed]) => ({
                id,
                radius: 0.5,
                tags: ['dot', 'chaser'],
                movement: [
                    {
                        type: 'seek' as const,
                        target: 'prey',
                        range: 40,
                        speed,
                        route: true as const,
                    },
                ],
            })),
            {
                id: 'you',
                radius: 0.6,
                tags: ['prey'],
                movement: [{ type: 'pointer', speed: 0.26 }],
                carries: [{ kind: 'skin', return: SAFE }],
            },
            // Unseen. A touch takes it, and until it is back you are safe.
            {
                id: 'skin',
                radius: 0.6,
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
        ],
        spawns: [
            ...spawns,
            // The second gang comes soon, before the doors open for the first time.
            ...[
                { x: 1, y: 4 },
                { x: 17, y: 4 },
                { x: 9, y: 21 },
            ].map((at) => ({ kind: 'teal', tick: 80, at })),
            ...['shelf', 'door', 'door', 'door', 'fastDoor'].map((kind) => ({
                kind,
                tick: 0,
                at: { x: 9, y: 11 },
            })),
        ],
        contacts: [
            ...['dot', 'you', 'can'].map(
                (second) =>
                    ({
                        first: 'wall',
                        second,
                        effects: [{ type: 'push', side: 'second' }],
                    }) as const,
            ),
            // Step on a can and it bursts. So does a can that is splashed.
            ...['you', 'splash'].map(
                (first) =>
                    ({
                        first,
                        second: 'can',
                        effects: [
                            { type: 'remove', side: 'second' },
                            { type: 'spawn', side: 'second', kind: 'splash' },
                        ],
                    }) as const,
            ),
            {
                first: 'splash',
                second: 'chaser',
                effects: [
                    { type: 'become', side: 'second', kind: 'fresh' },
                    { type: 'add', counter: 'painted', amount: 1 },
                ],
            },
            {
                first: 'ring',
                second: 'chaser',
                effects: [{ type: 'apply', side: 'second', status: 'marked' }],
            },
            // Tagged.
            {
                first: 'chaser',
                second: 'coral',
                effects: [{ type: 'become', side: 'second', kind: 'teal' }],
            },
            {
                first: 'chaser',
                second: 'skin',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'hearts', amount: -1 },
                    { type: 'spawn', side: 'second', kind: 'sting' },
                    { type: 'push', side: 'first', distance: 3 },
                ],
            },
            {
                first: 'sting',
                second: 'you',
                effects: [{ type: 'apply', side: 'second', status: 'ouch' }],
            },
            // A crowd has some width.
            {
                first: 'dot',
                second: 'dot',
                effects: [
                    { type: 'push', side: 'first', share: 0.5 },
                    { type: 'push', side: 'second', share: 0.5 },
                ],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'hearts',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'painted',
                    comparison: 'at-least',
                    value: goal,
                },
            },
        ],
    };
};
