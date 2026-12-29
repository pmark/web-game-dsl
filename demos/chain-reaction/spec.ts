/**
 * Chain Reaction: one match a level, and the explosion does the rest.
 *
 * Everything drifts. Your tap lights one fire, and whatever floats into a fire
 * goes off with a fire of its own. No rule says how long a chain gets.
 *
 * The match is a thing you see. A tap brings it there and burns it up, and any
 * tap after that only gets smoke, so nobody has to read that there is one.
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type {
    Condition,
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';

export const ARENA = { width: 18, height: 24 } as const;
/** Ticks in a second. */
export const SECOND = 12;

/** What can go off, and what is in the way. */
export type Thing =
    | 'keg'
    | 'slime'
    | 'mini'
    | 'sparkler'
    | 'tar'
    | 'rocket'
    | 'gold'
    | 'magnet'
    | 'boomer'
    | 'diver'
    | 'rock'
    | 'duck'
    | 'cloud'
    | 'pool';

/** One level, as plain data. */
export type Sea = Readonly<{
    /** Things that must go off. With `gold`, only the golden ones count. */
    goal: number;
    gold: boolean;
    matches: 1 | 2;
    /** Seconds to look for the right moment. */
    fuse: number;
    things: readonly Readonly<{ kind: Thing; at: Point; velocity?: Point }>[];
    /** Which of the ten waters it is in, from 0, for its colors. */
    water: number;
    /** Where a hand shows what to do. */
    hand?: Point;
}>;

/** How far the fire of each one reaches. The bots look with it too. */
export const FIRE = {
    match: 1.9,
    keg: 1.9,
    gold: 1.9,
    diver: 1.9,
    magnet: 1.9,
    mini: 1.4,
    tar: 1.6,
    sparkler: 1.3,
    slime: 1.3,
    slimelet: 1.3,
    rocket: 2.9,
    boomer: 3.3,
} as const;
/** How far a rocket flies up before it bursts. */
export const FLIGHT = 6.4;
export const CLOUD = 2.5;

const HOT = ['hot', 'alive'];
const leaves = (kind: string) => ({ on: 'defeat', kind }) as const;

/** Goes off when a fire or a spark touches it. Each one in a chain scores 10 more than the last. */
const goesOff = (
    id: string,
    looks: 'barrel' | 'slimy',
    radius: number,
    drops: NonNullable<EntityKind['drops']>,
): EntityKind => ({
    id,
    radius,
    health: 1,
    tags: ['cargo', 'floats', looks],
    edge: 'bounce',
    drops: [
        { on: 'defeat', counter: 'chain', amount: 1 },
        { on: 'defeat', counter: 'score', amount: 10, times: 'chain' },
        ...drops,
    ],
});

const fire = (id: string, radius: number, lifetime: number): EntityKind => ({
    id,
    radius,
    lifetime,
    tags: [...HOT, 'burns'],
});

/** It is wherever the tap is, and a tap uses it up. */
const held = (id: string, tags: string[], drops: string[]): EntityKind => ({
    id,
    radius: 0.1,
    health: 1,
    tags: ['held', ...tags],
    movement: [{ type: 'pointer', speed: 40 }],
    drops: drops.map(leaves),
});

const kinds: EntityKind[] = [
    { id: 'pull', radius: 5, lifetime: 5, tags: HOT },
    fire('fire', FIRE.keg, 18),
    // Tar burns low, but for a long time.
    fire('blaze', FIRE.tar, 54),
    fire('puff', FIRE.slimelet, 12),
    fire('pop', FIRE.mini, 14),
    fire('star', FIRE.rocket, 12),
    fire('boom', FIRE.boomer, 14),
    goesOff('keg', 'barrel', 0.6, [leaves('fire')]),
    goesOff('mini', 'barrel', 0.42, [leaves('pop')]),
    goesOff('tar', 'barrel', 0.65, [leaves('blaze')]),
    goesOff('boomer', 'barrel', 0.95, [leaves('boom')]),
    goesOff('magnet', 'barrel', 0.65, [leaves('pull'), leaves('fire')]),
    goesOff('gold', 'barrel', 0.7, [leaves('fire')]),
    // It dives and comes up again, and under water no fire reaches it.
    goesOff('diver', 'barrel', 0.65, [leaves('fire')]),
    // Without health, so that one lit as it dives goes out.
    { id: 'sunk', radius: 0.65, edge: 'bounce', tags: ['floats'] },
    // Flies up and bursts there, or bounces off the top edge first.
    goesOff('rocket', 'barrel', 0.6, [
        { ...leaves('missile'), velocity: { x: 0, y: -FLIGHT / 8 } },
        leaves('puff'),
    ]),
    {
        id: 'missile',
        radius: 0.4,
        lifetime: 8,
        edge: 'bounce',
        tags: HOT,
        drops: [{ on: 'expire', kind: 'star' }],
    },
    goesOff('sparkler', 'barrel', 0.6, [
        leaves('puff'),
        ...[0, 1, 2, 3, 4, 5].map((i) => {
            const way = (i * Math.PI) / 3;
            return {
                ...leaves('spark'),
                velocity: { x: Math.cos(way) * 0.5, y: Math.sin(way) * 0.5 },
            };
        }),
    ]),
    // A slime bursts into two small ones, which land clear of the fire.
    goesOff(
        'slime',
        'slimy',
        0.85,
        [-1, 1].map((x) => ({
            ...leaves('hop'),
            velocity: { x: x * 0.45, y: 0 },
        })),
    ),
    {
        id: 'hop',
        radius: 0.45,
        lifetime: 6,
        edge: 'bounce',
        tags: HOT,
        drops: [{ on: 'expire', kind: 'slimelet' }],
    },
    goesOff('slimelet', 'slimy', 0.5, [leaves('puff')]),
    { id: 'spark', radius: 0.3, lifetime: 13, tags: HOT },
    { id: 'rock', radius: 1.3 },
    { id: 'pool', radius: 3.4 },
    { id: 'cloud', radius: CLOUD, edge: 'bounce' },
    // Nobody may scorch a duck.
    { id: 'duck', radius: 0.75, health: 1, edge: 'bounce', tags: ['floats'] },
    { id: 'sooty', radius: 0.75, lifetime: 16 },
    held('match', ['alive'], ['fire', 'burnt']),
    held('matches', ['alive'], ['fire', 'match']),
    // What is left of it answers every other tap with smoke.
    held('burnt', [], ['smoke', 'burnt']),
    { id: 'smoke', radius: 0.8, lifetime: 8 },
    // Shows where to tap in the first level.
    { id: 'hand', radius: 1.6 },
];

const counter = (
    name: string,
    comparison: 'at-least' | 'at-most',
    value: number,
): Condition => ({ type: 'counter', counter: name, comparison, value });
const none = (of: string): Condition => ({
    type: 'count',
    of,
    comparison: 'at-most',
    value: 0,
});

export function rules(sea: Sea): GameSpec {
    const { goal, gold, matches, fuse, things, water, hand } = sea;
    const spawns: Spawn[] = things.map((thing) => ({ ...thing, tick: 0 }));
    if (hand) spawns.push({ kind: 'hand', tick: 0, at: hand });
    spawns.push({
        kind: matches === 2 ? 'matches' : 'match',
        tick: 0,
        at: { x: ARENA.width / 2, y: ARENA.height - 2.4 },
    });
    return {
        version: 1,
        arena: ARENA,
        counters: {
            chain: 0,
            // What counts: everything, or only what is golden.
            done: 0,
            goal,
            score: 0,
            fuse,
            scorched: 0,
            water,
        },
        states: ['aim', 'burn', 'enough', 'scorched', 'won', 'lost'],
        limits: { entities: 240 },
        kinds: kinds.map((kind) =>
            kind.id === 'gold' || (!gold && kind.tags?.includes('cargo'))
                ? {
                      ...kind,
                      drops: [
                          ...(kind.drops ?? []),
                          { on: 'defeat', counter: 'done', amount: 1 },
                      ],
                  }
                : kind,
        ),
        statuses: [
            // What is lit goes off in the next tick.
            { id: 'lit', duration: 2, damage: { amount: 1, every: 1 } },
            { id: 'wet', duration: 2 },
        ],
        spawns,
        contacts: [
            {
                first: 'burns',
                second: 'cargo',
                effects: [{ type: 'apply', side: 'second', status: 'lit' }],
            },
            {
                first: 'spark',
                second: 'cargo',
                effects: [
                    { type: 'apply', side: 'second', status: 'lit' },
                    { type: 'remove', side: 'first' },
                ],
            },
            // After the fires, so that the rain puts out what they light.
            {
                first: 'cloud',
                second: 'cargo',
                effects: [
                    { type: 'clear', side: 'second', status: 'lit' },
                    { type: 'apply', side: 'second', status: 'wet' },
                ],
            },
            {
                first: 'burns',
                second: 'duck',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'sooty' },
                    { type: 'add', counter: 'scorched', amount: 1 },
                ],
            },
            {
                first: 'pull',
                second: 'cargo',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.09,
                        adds: true,
                    },
                ],
            },
            {
                first: 'pool',
                second: 'floats',
                // What is fast enough already isn't made any faster.
                speed: { atMost: 0.17 },
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.011,
                        adds: true,
                    },
                    {
                        type: 'launch',
                        side: 'second',
                        speed: 0.01,
                        around: true,
                        adds: true,
                    },
                ],
            },
            {
                first: 'rock',
                second: 'floats',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second' },
                ],
            },
        ],
        commands: [
            {
                id: 'light',
                target: 'held',
                effects: [{ type: 'damage', side: 'first', amount: 1 }],
            },
        ],
        timers: [
            // Counts the seconds down, and stops while something burns.
            {
                at: SECOND,
                every: SECOND,
                state: 'aim',
                effects: [{ type: 'add', counter: 'fuse', amount: -1 }],
            },
            {
                at: 1,
                state: 'burn',
                target: 'hand',
                effects: [{ type: 'remove', side: 'first' }],
            },
            {
                at: 40,
                every: 70,
                target: 'diver',
                effects: [{ type: 'become', side: 'first', kind: 'sunk' }],
            },
            {
                at: 70,
                every: 70,
                target: 'sunk',
                effects: [{ type: 'become', side: 'first', kind: 'diver' }],
            },
        ],
        // The chain burns out before the level says how it went.
        transitions: [
            {
                from: 'aim',
                to: 'burn',
                when: {
                    type: 'count',
                    of: 'hot',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            { from: 'aim', to: 'lost', when: counter('fuse', 'at-most', 0) },
            ...(['burn', 'enough'] as const).map((from) => ({
                from,
                to: 'scorched',
                when: counter('scorched', 'at-least', 1),
            })),
            {
                from: 'burn',
                to: 'enough',
                when: counter('done', 'at-least', goal),
            },
            { from: 'burn', to: 'lost', when: none('alive') },
            // With a match left, there is another chance.
            { from: 'burn', to: 'aim', when: none('hot') },
            { from: 'enough', to: 'won', when: none('hot') },
            { from: 'scorched', to: 'lost', when: none('sooty') },
        ],
        outcomes: [
            { result: 'won', when: { type: 'state', state: 'won' } },
            { result: 'lost', when: { type: 'state', state: 'lost' } },
        ],
    };
}
