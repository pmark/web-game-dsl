/**
 * Huddle: puffs on a frozen pond keep warm by huddling. The shovel has a flat side
 * and a round one, everything on the ice glides, and one big huddle can set off more.
 * `rules` turns a `Pond` into a game, and `ponds.ts` thinks up a hundred of them.
 *
 * Speeds are arena units per tick and times are ticks, at 20 per second.
 */
import type {
    Contact,
    ContactEffect,
    EntityKind,
    GameSpec,
    Point,
    Proximity,
    Spawn,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 20;
export const WIDTH = 18;
export const HEIGHT = 26;
/** Where the shovel starts. */
export const START_AT = { x: 9, y: 21 };
/** This many blocks of ice and the pond is frozen. */
export const MOST_ICE = 8;

/** Radius of each size. Two of one size that touch become one of the next. */
export const SIZES = [0.8, 1.1, 1.5, 1.95, 2.5];
/** Only the small ones get cold. */
const FREEZES = 3;
/** Glides like something soft on ice. */
type Glides = Pick<EntityKind, 'edge' | 'friction'>;
/** How long a puff shivers before it freezes. */
const SHIVER = 100;
const half = { share: 0.5 } as const;

/** What a level asks for: warmth from huddles, ice to melt, or gold puffs to make. */
export const GOALS = ['warm', 'melt', 'gold'] as const;
export type Goal = (typeof GOALS)[number];
/** The ways the wind can blow. */
export const WINDS = {
    right: { x: 1, y: 0 },
    left: { x: -1, y: 0 },
    down: { x: 0, y: 1 },
    up: { x: 0, y: -1 },
} as const;
export const WAYS = Object.keys(WINDS) as (keyof typeof WINDS)[];

/** One level as plain data. */
export type Pond = Readonly<{
    /** Decides who lands where and when. */
    seed: number;
    goal: Goal;
    /** How much of it. */
    needs: number;
    /** Ticks between newcomers of each size, or 0 for none of that size. */
    every: readonly number[];
    /** How many ticks a small puff stays warm before it shivers. */
    warm: number;
    /** How fast what glides slows down. */
    friction: number;
    /** Who is there from the start. */
    puffs: readonly Readonly<{ size: number; at: Point; velocity?: Point }>[];
    ice: readonly Point[];
    /** Boulders, which never move. */
    rocks: readonly Point[];
    /** Holes in the ice. Whoever slides over one gets cold. */
    holes: readonly Point[];
    /** Campfires warm who shivers and melt the ice that is brought to them. */
    fires: readonly Point[];
    /** Penguins slide to and fro on their bellies, and shove whoever is in the way. */
    penguins: readonly Readonly<{
        at: Point;
        axis: 'x' | 'y';
        speed: number;
    }>[];
    /** Frost imps run after warm puffs and chill them. The shovel knocks them back. */
    imps: readonly Point[];
    wind?: Readonly<{ way: keyof typeof WINDS; every: number }>;
    /** Ticks between rainbow puffs, which huddle with any color. */
    wild?: number;
}>;

const puffs = (warm: number, glides: Glides) =>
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
                tags: [...puff.tags, 'cosy'],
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

/** Two that huddle become one of the `next` size. */
function huddle(first: string, second: string, index: number, goal: Goal) {
    const next = index + 1 < SIZES.length ? `puff${index + 2}` : 'cheer';
    const effects: ContactEffect[] = [
        { type: 'spawn', side: 'first', kind: next },
        // It draws in whoever is near, thaws ice and can so set off the next.
        { type: 'spawn', side: 'first', kind: HUGS[index] },
        { type: 'spawn', side: 'first', kind: 'beat' },
        { type: 'add', counter: 'chain', amount: 1 },
    ];
    if (goal === 'warm')
        effects.push({
            type: 'add',
            counter: 'done',
            amount: 2 ** index,
            times: 'chain',
        });
    const makesGold = goal === 'gold' && next === `puff${SIZES.length}`;
    if (makesGold) effects.push({ type: 'add', counter: 'done', amount: 1 });
    if (goal === 'warm' || makesGold)
        effects.push({ type: 'spawn', side: 'first', kind: 'plus' });
    effects.push(
        { type: 'remove', side: 'first' },
        { type: 'remove', side: 'second' },
    );
    return { first, second, effects };
}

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

/** How far from a hole's middle a puff gets cold. */
const HOLE = 1.6;
/** How far a campfire warms, and how near it melts ice. */
const FIRE = { warms: 3.4, melts: 2.5 };
const COLD = [1, 2, 3].map((size) => [`puff${size}`, `cold${size}`] as const);
/** As large as the pond, so that everything on it feels it. */
const whole = { radius: 1, box: { width: WIDTH - 0.1, height: HEIGHT - 0.1 } };

/**
 * Every level has the same kinds and rules, so one set of pictures and sounds does for
 * all. A pond only decides what is on the ice, how much and how fast.
 */
export function rules(pond: Pond): GameSpec {
    const { goal, needs, warm, friction, wind, wild } = pond;
    const glides = { edge: 'bounce', friction } as const;
    // Removed rather than changed, so two warm places that melt one block count once.
    const melts: ContactEffect[] = [{ type: 'remove', side: 'second' }];
    const penguins = [0, 1].map((i): EntityKind => {
        const { axis = 'x', speed = 0.1 } = pond.penguins[i] ?? {};
        return {
            id: `penguin${i + 1}`,
            radius: 1,
            tags: ['firm'],
            movement: [{ type: 'patrol', axis, speed }],
        };
    });
    const place = (kind: string, all: readonly Point[]): Spawn[] =>
        all.map((at) => ({ kind, tick: 0, at }));
    const middle = { x: WIDTH / 2, y: HEIGHT / 2 };

    return {
        version: 1,
        seed: pond.seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { done: 0, goal: needs, chain: 0 },
        limits: { entities: 160 },
        statuses: [{ id: 'dizzy', duration: 110, speed: 0 }],
        kinds: [
            { id: 'hole', radius: HOLE },
            ...pond.every.map((cooldown, i) => ({
                id: `sky${i + 1}`,
                radius: 0.1,
                emitter: {
                    kind: `falling${i + 1}`,
                    cooldown: cooldown || 1,
                    chance: 0.8,
                    place: 'anywhere' as const,
                },
            })),
            {
                id: 'rainbow',
                radius: 0.1,
                emitter: {
                    kind: 'fallingWild',
                    cooldown: wild ?? 1,
                    place: 'anywhere',
                },
            },
            // Its shadow first, so that nobody lands out of nowhere.
            ...pond.every.map(
                (_, i): EntityKind => ({
                    id: `falling${i + 1}`,
                    radius: SIZES[i],
                    lifetime: 16,
                    drops: [{ on: 'expire', kind: `puff${i + 1}` }],
                }),
            ),
            {
                id: 'fallingWild',
                radius: 1,
                lifetime: 16,
                drops: [{ on: 'expire', kind: 'wild' }],
            },
            // Gone in a moment, so whoever is near only gets a tug.
            { id: 'nudge', radius: 2.2, tags: ['warm'], lifetime: 2 },
            { id: 'hug', radius: 3.4, tags: ['warm'], lifetime: 2 },
            { id: 'bigHug', radius: 5, tags: ['warm', 'thaws'], lifetime: 2 },
            // Two of the biggest warm nearly the whole pond.
            { id: 'aurora', radius: 8.9, tags: ['warm', 'thaws'], lifetime: 2 },
            { id: 'cheer', radius: 2.5, lifetime: 30 },
            // Where the level's goal came nearer, for the page to say by how much.
            { id: 'plus', radius: 0.1, lifetime: 2 },
            // One for each huddle of the last moments, so the chain is as long as they are many.
            {
                id: 'beat',
                radius: 0.1,
                lifetime: 30,
                drops: [{ on: 'expire', counter: 'chain', amount: -1 }],
            },
            {
                id: 'ice',
                radius: 0.85,
                tags: ['solid'],
                ...glides,
                // Whoever was in it is free.
                drops: [
                    { on: 'remove', kind: 'puff1' },
                    ...(goal === 'melt'
                        ? ([
                              { on: 'remove', kind: 'plus' },
                              { on: 'remove', counter: 'done', amount: 1 },
                          ] as const)
                        : []),
                ],
            },
            ...puffs(warm, glides),
            { id: 'wild', radius: 1, tags: ['solid'], ...glides },
            { id: 'rock', radius: 1.25, tags: ['firm'] },
            { id: 'fire', radius: 1, tags: ['firm'] },
            ...penguins,
            {
                id: 'imp',
                radius: 0.8,
                tags: ['frosty'],
                movement: [
                    { type: 'seek', target: 'cosy', range: 40, speed: 0.11 },
                ],
            },
            // It enjoys what it did for a while, and does no harm.
            {
                id: 'gladImp',
                radius: 0.8,
                tags: ['frosty'],
                lifetime: 70,
                drops: [{ on: 'expire', kind: 'imp' }],
            },
            {
                id: 'shovel',
                tags: ['scoop'],
                radius: 1.05,
                turns: { most: 26, backs: { within: 45, ticks: 12 } },
                movement: [{ type: 'pointer', speed: 0.46 }],
                carries: parts.map(({ id }) => ({ kind: id })),
            },
            ...parts,
            {
                id: 'breeze',
                radius: 0.1,
                emitter: {
                    kind: `whistle_${wind?.way ?? 'right'}`,
                    cooldown: wind?.every ?? 1,
                },
            },
            // Seen and heard before it pushes.
            ...WAYS.flatMap((way): EntityKind[] => [
                {
                    id: `whistle_${way}`,
                    radius: 2,
                    tags: ['whistle'],
                    lifetime: 26,
                    drops: [{ on: 'expire', kind: `gust_${way}` }],
                },
                { id: `gust_${way}`, ...whole, tags: ['gust'], lifetime: 24 },
            ]),
            // Shows for a moment what the level asks for.
            ...GOALS.map((id) => ({
                id: `sign_${id}`,
                radius: 2.6,
                lifetime: 50,
            })),
        ],
        spawns: [
            ...place('hole', pond.holes),
            ...pond.every.flatMap((cooldown, i) =>
                cooldown ? place(`sky${i + 1}`, [middle]) : [],
            ),
            ...(wild ? place('rainbow', [middle]) : []),
            ...(wind ? place('breeze', [middle]) : []),
            ...pond.puffs.map(
                ({ size, ...rest }): Spawn => ({
                    kind: `puff${size}`,
                    tick: 0,
                    ...rest,
                }),
            ),
            ...place('ice', pond.ice),
            ...place('rock', pond.rocks),
            ...place('fire', pond.fires),
            ...pond.penguins.flatMap(({ at }, i) =>
                place(`penguin${i + 1}`, [at]),
            ),
            ...place('imp', pond.imps),
            ...place('shovel', [START_AT]),
            ...place(`sign_${goal}`, [{ x: 9, y: 16 }]),
        ],
        contacts: [
            ...SIZES.flatMap((_, i) => [
                huddle(`like${i + 1}`, `like${i + 1}`, i, goal),
                huddle('wild', `like${i + 1}`, i, goal),
            ]),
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
            // Nothing that glides pushes the shovel back, so it can dig into a pile. What
            // it shoves takes on its speed and glides on.
            {
                first: 'scoop',
                second: 'solid',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0.1 },
                ],
            },
            {
                first: 'firm',
                second: 'solid',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0.5 },
                ],
            },
            {
                first: 'firm',
                second: 'shovel',
                effects: [{ type: 'push', side: 'second' }],
            },
            {
                first: 'scoop',
                second: 'frosty',
                effects: [
                    { type: 'push', side: 'second', distance: 1.2 },
                    { type: 'apply', side: 'second', status: 'dizzy' },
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
            { first: 'thaws', second: 'ice', effects: melts },
            ...COLD.map(
                ([kind, shivers]): Contact => ({
                    first: 'warm',
                    second: shivers,
                    effects: [{ type: 'become', side: 'second', kind }],
                }),
            ),
            ...WAYS.map(
                (way): Contact => ({
                    first: `gust_${way}`,
                    second: 'solid',
                    effects: [
                        {
                            type: 'launch',
                            side: 'second',
                            speed: friction + 0.012,
                            adds: true,
                            way: WINDS[way],
                        },
                    ],
                }),
            ),
        ],
        proximity: [
            ...COLD.flatMap(([kind, shivers], i): Proximity[] => [
                {
                    first: 'hole',
                    second: kind,
                    range: HOLE,
                    enter: [{ type: 'become', side: 'second', kind: shivers }],
                },
                {
                    first: 'fire',
                    second: shivers,
                    range: FIRE.warms,
                    enter: [{ type: 'become', side: 'second', kind }],
                },
                {
                    first: 'imp',
                    second: kind,
                    range: SIZES[i] + 0.9,
                    enter: [
                        { type: 'become', side: 'second', kind: shivers },
                        { type: 'become', side: 'first', kind: 'gladImp' },
                    ],
                },
            ]),
            { first: 'fire', second: 'ice', range: FIRE.melts, enter: melts },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'done',
                    comparison: 'at-least',
                    value: needs,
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
