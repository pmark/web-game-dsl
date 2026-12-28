/**
 * Huddle: puffs on a frozen pond keep warm by huddling. The shovel has a flat side
 * and a round one, everything on the ice glides, and one big huddle can set off more.
 *
 * Speeds are arena units per tick and times are ticks, at 20 per second.
 */
import type {
    Contact,
    EntityKind,
    GameSpec,
    Spawn,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 20;
/** Levels to play. */
export const LEVELS = 10;
/** This many blocks of ice and the pond is frozen. */
export const MOST_ICE = 8;

/** Radius of each size. Two of one size that touch become one of the next. */
export const SIZES = [0.8, 1.1, 1.5, 1.95, 2.5];
/** Only the small ones get cold. */
const FREEZES = 3;
/** How long a puff shivers before it freezes. */
const SHIVER = 100;
const half = { share: 0.5 } as const;
/** Glides like something soft on ice. */
const glides = { edge: 'bounce', friction: 0.028 } as const;

const puffs = (warm: number) =>
    SIZES.flatMap((radius, index): EntityKind[] => {
        const size = index + 1;
        const puff = {
            radius,
            ...glides,
            tags: ['solid', 'puff', `like${size}`],
        };
        if (size > FREEZES) return [{ ...puff, id: `puff${size}` }];
        return [
            {
                ...puff,
                id: `puff${size}`,
                lifetime: warm,
                drops: [{ on: 'expire', kind: `cold${size}` }],
            },
            {
                ...puff,
                id: `cold${size}`,
                tags: [...puff.tags, 'cold'],
                lifetime: SHIVER,
                drops: [{ on: 'expire', kind: 'ice' }],
            },
        ];
    });

/** What each huddle sends out, wider for a bigger one. */
const HUGS = ['nudge', 'hug', 'bigHug', 'bigHug', 'aurora'];

const huddles = SIZES.map((_, index): Contact => {
    const size = index + 1;
    const next = size < SIZES.length ? `puff${size + 1}` : 'cheer';
    return {
        first: `like${size}`,
        second: `like${size}`,
        effects: [
            { type: 'spawn', side: 'first', kind: next },
            // It draws in whoever is near, thaws ice and can so set off the next.
            {
                type: 'spawn',
                side: 'first',
                kind: HUGS[index],
            },
            { type: 'spawn', side: 'first', kind: 'beat' },
            { type: 'add', counter: 'chain', amount: 1 },
            {
                type: 'add',
                counter: 'warmth',
                amount: 2 ** index,
                times: 'chain',
            },
            { type: 'remove', side: 'first' },
            { type: 'remove', side: 'second' },
        ],
    };
});

/** The flat side of the shovel, a little cupped, and the corners behind it. */
const PARTS = [
    { ahead: 1.05, aside: -1.7, radius: 0.35 },
    { ahead: 0.85, aside: -0.85, radius: 0.35 },
    { ahead: 0.85, aside: 0, radius: 0.35 },
    { ahead: 0.85, aside: 0.85, radius: 0.35 },
    { ahead: 1.05, aside: 1.7, radius: 0.35 },
    { ahead: 0.35, aside: -0.95, radius: 0.65 },
    { ahead: 0.35, aside: 0.95, radius: 0.65 },
];
const parts = PARTS.map(
    ({ radius, ...place }, index): EntityKind => ({
        id: `part${index + 1}`,
        radius,
        tags: ['scoop'],
        movement: [{ type: 'mount', ...place }],
    }),
);

/** From `first` on level 1 to `last` on the last level. */
const ramp = (first: number, last: number, level: number) =>
    Math.round(first + ((last - first) * (level - 1)) / (LEVELS - 1));

/** The numbers of a level. */
export const numbers = (level: number) => ({
    goal: ramp(8, 40, level) * 10,
    /** Ticks between newcomers of each size. More of them are large later on, so fewer match. */
    every: [ramp(36, 34, level), ramp(90, 42, level), ramp(240, 60, level)],
    /** How many ticks a small puff stays warm before it shivers. */
    warm: ramp(320, 110, level),
    ice: Math.min(ICE.length, Math.floor((level - 1) / 2)),
});

const START: Spawn[] = [
    ['puff1', 9, 16.5],
    ['puff1', 9, 12],
    ['puff2', 4, 8],
    ['puff2', 13.5, 7],
    ['puff1', 14.5, 13],
    ['puff1', 3.5, 14],
    ['puff3', 9, 4.5],
].map(([kind, x, y]) => ({
    kind: String(kind),
    tick: 0,
    at: { x: Number(x), y: Number(y) },
}));
/** Two that are still sliding, and one on its way down, so that the pond is alive from the start. */
START.push(
    {
        kind: 'puff1',
        tick: 0,
        at: { x: 2, y: 20 },
        velocity: { x: 0.25, y: -0.1 },
    },
    {
        kind: 'puff2',
        tick: 0,
        at: { x: 16, y: 3 },
        velocity: { x: -0.2, y: 0.15 },
    },
    { kind: 'falling1', tick: 12, at: { x: 13, y: 19 } },
);
const ICE = [
    { x: 5.5, y: 11 },
    { x: 12.5, y: 16 },
    { x: 4.5, y: 18 },
    { x: 12, y: 10.5 },
];

export function specFor(seed: number, level = 1): GameSpec {
    const { goal, every, warm, ice } = numbers(level);
    return {
        version: 1,
        seed,
        arena: { width: 18, height: 26 },
        counters: { warmth: 0, goal, chain: 0 },
        limits: { entities: 160 },
        kinds: [
            ...every.map((cooldown, index) => ({
                id: `sky${index + 1}`,
                radius: 0.1,
                emitter: {
                    kind: `falling${index + 1}`,
                    cooldown,
                    chance: 0.8,
                    place: 'anywhere' as const,
                },
            })),
            // Its shadow first, so that nobody lands out of nowhere.
            ...every.map(
                (_, index): EntityKind => ({
                    id: `falling${index + 1}`,
                    radius: SIZES[index],
                    lifetime: 16,
                    drops: [{ on: 'expire', kind: `puff${index + 1}` }],
                }),
            ),
            // One tick each, so whoever is near gets one tug.
            { id: 'nudge', radius: 2.2, tags: ['warm'], lifetime: 2 },
            { id: 'hug', radius: 3.4, tags: ['warm'], lifetime: 2 },
            { id: 'bigHug', radius: 5, tags: ['warm', 'thaws'], lifetime: 2 },
            // Two of the biggest warm nearly the whole pond.
            { id: 'aurora', radius: 8.9, tags: ['warm', 'thaws'], lifetime: 2 },
            { id: 'cheer', radius: 2.5, lifetime: 30 },
            // One for each huddle of the last moments, so the chain is as long as they are many.
            {
                id: 'beat',
                radius: 0.1,
                lifetime: 30,
                drops: [{ on: 'expire', counter: 'chain', amount: -1 }],
            },
            { id: 'ice', radius: 0.85, tags: ['solid'], ...glides },
            ...puffs(warm),
            {
                id: 'shovel',
                tags: ['scoop'],
                radius: 1.05,
                turns: { most: 26, backs: { within: 45, ticks: 12 } },
                movement: [{ type: 'pointer', speed: 0.46 }],
                carries: parts.map(({ id }) => ({ kind: id })),
            },
            ...parts,
        ],
        spawns: [
            ...every.map(
                (_, index): Spawn => ({
                    kind: `sky${index + 1}`,
                    tick: 0,
                    at: { x: 9, y: 13 },
                }),
            ),
            ...START,
            ...ICE.slice(0, ice).map((at) => ({ kind: 'ice', tick: 0, at })),
            { kind: 'shovel', tick: 0, at: { x: 9, y: 21 } },
        ],
        contacts: [
            ...huddles,
            {
                first: 'solid',
                second: 'solid',
                effects: [
                    { type: 'push', side: 'first', ...half },
                    { type: 'push', side: 'second', ...half },
                    { type: 'bounce', side: 'first', ...half, keep: 0.5 },
                    { type: 'bounce', side: 'second', ...half, keep: 0.5 },
                ],
            },
            // Nothing pushes the shovel back, so it can dig into a pile. What it
            // shoves takes on its speed and glides on.
            {
                first: 'scoop',
                second: 'solid',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0.1 },
                ],
            },
            {
                first: 'warm',
                second: 'solid',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.13,
                        adds: true,
                    },
                ],
            },
            {
                first: 'thaws',
                second: 'ice',
                effects: [{ type: 'become', side: 'second', kind: 'puff1' }],
            },
            ...SIZES.slice(0, FREEZES).map(
                (_, index): Contact => ({
                    first: 'warm',
                    second: `cold${index + 1}`,
                    effects: [
                        {
                            type: 'become',
                            side: 'second',
                            kind: `puff${index + 1}`,
                        },
                    ],
                }),
            ),
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'warmth',
                    comparison: 'at-least',
                    value: goal,
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'count',
                    of: 'ice',
                    comparison: 'at-least',
                    value: MOST_ICE,
                },
            },
        ],
    };
}
