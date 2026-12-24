/**
 * Ember Road: a one-map tower defense that shares Tinderbox's fire, oil and
 * cold. Enemies walk a path, and no tower knows what the others do.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type {
    Command,
    ContactEffect,
    EntityKind,
    GameSpec,
    Movement,
    Point,
    Spawn,
    TargetPolicy,
    Transition,
} from '../../src/gamespec/spec.js';
import { room } from '../tinderbox/game.js';

export const TICKS_PER_SECOND = 12;
export const ARENA = { width: 18, height: 26 } as const;
export const LIVES = 12;
export const STARTING_GOLD = 65;
/** Corners of the road, from where enemies enter to the gate. */
export const ROAD: readonly Point[] = [
    { x: 3, y: 1.7 },
    { x: 3, y: 6 },
    { x: 15, y: 6 },
    { x: 15, y: 11.5 },
    { x: 4, y: 11.5 },
    { x: 4, y: 17 },
    { x: 14.5, y: 17 },
    { x: 14.5, y: 22 },
    { x: 9, y: 22 },
    { x: 9, y: 24.4 },
];
export const PADS: readonly Point[] = [
    { x: 6.5, y: 3.4 },
    { x: 11.5, y: 3.4 },
    { x: 6.5, y: 8.75 },
    { x: 11.5, y: 8.75 },
    { x: 7, y: 14.25 },
    { x: 12, y: 14.25 },
    { x: 6.5, y: 19.6 },
    { x: 11.3, y: 19.5 },
];

// -------------------------------------------------------------------- towers

export const towerIds = ['archer', 'oiler', 'torch', 'frost'] as const;
export type TowerId = (typeof towerIds)[number];

type Tower = Readonly<{
    name: string;
    about: string;
    price: number;
    upgrade: number;
    range: number;
    cooldown: number;
    select: TargetPolicy;
    shot: Readonly<{ id: string; speed: number }>;
}>;

export const towers: Record<TowerId, Tower> = {
    archer: {
        name: 'Archer',
        about: 'Quick shots at whoever is furthest along.',
        price: 20,
        upgrade: 35,
        range: 5.2,
        cooldown: 10,
        select: 'furthest-along',
        shot: { id: 'bolt', speed: 1 },
    },
    oiler: {
        name: 'Oiler',
        about: 'Leaves oil that slows, and burns.',
        price: 25,
        upgrade: 30,
        range: 4.8,
        cooldown: 30,
        select: 'furthest-along',
        shot: { id: 'glob', speed: 0.7 },
    },
    torch: {
        name: 'Torch',
        about: 'Lights anything flammable.',
        price: 30,
        upgrade: 40,
        range: 4.8,
        cooldown: 20,
        select: 'nearest',
        shot: { id: 'spark', speed: 0.8 },
    },
    frost: {
        name: 'Frost',
        about: 'Slows the strongest. Puts out fire.',
        price: 25,
        upgrade: 30,
        range: 5,
        cooldown: 24,
        select: 'strongest',
        shot: { id: 'shard', speed: 0.9 },
    },
};

/** The kind that an upgraded tower turns into. */
const better = (id: TowerId) => `${id}2`;
export const refund = (id: TowerId, upgraded: boolean) =>
    Math.floor((towers[id].price + (upgraded ? towers[id].upgrade : 0)) * 0.6);

/** Which tower a kind is, if it is one. */
export function towerOf(kind: string) {
    const id = towerIds.find(
        (tower) => kind === tower || kind === better(tower),
    );
    return id && { id, upgraded: kind !== id, range: rangeOf(id, kind !== id) };
}
export const rangeOf = (id: TowerId, upgraded = false) =>
    towers[id].range + (upgraded ? 0.8 : 0);

function towerKinds(id: TowerId): EntityKind[] {
    const { cooldown, select, shot } = towers[id];
    return [false, true].map((upgraded) => ({
        id: upgraded ? better(id) : id,
        radius: 0.95,
        emitter: {
            kind: shot.id,
            cooldown: upgraded ? Math.ceil(cooldown * 0.55) : cooldown,
            aim: {
                target: 'enemy',
                range: rangeOf(id, upgraded),
                speed: shot.speed,
                select,
            },
        },
    }));
}

const become = (kind: string) =>
    ({ type: 'become', side: 'first', kind }) satisfies ContactEffect;
const costs = (amount: number) => ({ counter: 'gold', amount });

function towerCommands(id: TowerId): Command[] {
    const sell = (kind: string, upgraded: boolean): Command => ({
        id: `sell-${kind}`,
        target: kind,
        effects: [
            become('pad'),
            { type: 'add', counter: 'gold', amount: refund(id, upgraded) },
        ],
    });
    return [
        {
            id: `build-${id}`,
            target: 'pad',
            cost: costs(towers[id].price),
            effects: [become(id)],
        },
        {
            id: `upgrade-${id}`,
            target: id,
            cost: costs(towers[id].upgrade),
            effects: [become(better(id))],
        },
        sell(id, false),
        sell(better(id), true),
    ];
}

// ------------------------------------------------------------------- enemies

const walk = (speed: number): Movement => ({
    type: 'path',
    path: 'road',
    speed,
});
const pays = (amount: number) =>
    ({ on: 'defeat', counter: 'gold', amount }) as const;

const enemies: EntityKind[] = [
    // Each half walks on from where the slime was.
    {
        id: 'slime',
        radius: 0.85,
        health: 10,
        tags: ['enemy', 'creature', 'soft', 'flammable'],
        movement: [walk(0.11)],
        drops: [
            { on: 'defeat', kind: 'slimelet', offset: { x: -0.5, y: 0 } },
            { on: 'defeat', kind: 'slimelet', offset: { x: 0.5, y: 0 } },
        ],
    },
    {
        id: 'slimelet',
        radius: 0.55,
        health: 4,
        tags: ['enemy', 'creature', 'soft', 'flammable'],
        movement: [walk(0.14)],
        drops: [pays(2)],
    },
    // Leaves the road for a fire nearby, then finds its way back.
    {
        id: 'moth',
        radius: 0.65,
        health: 7,
        tags: ['enemy', 'creature', 'soft', 'flammable'],
        movement: [
            { type: 'seek', target: 'hot', range: 2.5, speed: 0.2 },
            walk(0.2),
        ],
        drops: [pays(3)],
    },
    // Its shell doesn't burn and blunts arrows, until there's oil on it.
    {
        id: 'beetle',
        radius: 1,
        health: 42,
        tags: ['enemy', 'creature'],
        movement: [walk(0.09)],
        drops: [pays(8)],
    },
    {
        id: 'king',
        radius: 1.6,
        health: 400,
        tags: ['enemy', 'creature'],
        movement: [walk(0.065)],
        carries: [{ kind: 'coal', count: 2 }],
        drops: [pays(50)],
    },
    // The king's coals light the slimes and oil beside him.
    {
        id: 'coal',
        radius: 0.5,
        tags: ['hot'],
        movement: [{ type: 'orbit', distance: 2.2, period: 48 }],
    },
];

type Group = readonly [
    kind: string,
    count: number,
    gap: number,
    start?: number,
];

/** Every wave. Groups start together unless they say otherwise. */
const WAVES: readonly (readonly Group[])[] = [
    [['slime', 4, 34]],
    [['moth', 8, 18]],
    [['slime', 8, 24]],
    [
        ['beetle', 3, 50],
        ['moth', 6, 20, 60],
    ],
    [['slime', 12, 17]],
    [['moth', 20, 9]],
    [
        ['beetle', 8, 28],
        ['slime', 6, 30, 30],
    ],
    [
        ['slime', 26, 10],
        ['moth', 12, 14, 60],
    ],
    [
        ['beetle', 16, 18],
        ['moth', 16, 14, 50],
    ],
    [
        ['king', 1, 1],
        ['slime', 20, 16, 40],
        ['beetle', 6, 40, 60],
    ],
];
export const WAVE_COUNT = WAVES.length;

const rest = (wave: number) => `rest${wave}`;
const fight = (wave: number) => `wave${wave}`;
/** The wave a state belongs to, from 1, and whether it is under way. */
export function waveOf(state = '') {
    const wave = Number(state.replace(/\D/g, '')) || WAVE_COUNT;
    return { wave, fighting: state.startsWith('wave') };
}
export const startCommand = (wave: number) => `start${wave}`;

const spawns: Spawn[] = WAVES.flatMap((groups, index) =>
    groups.flatMap(([kind, count, gap, start = 0]) =>
        Array.from({ length: count }, (_, i) => ({
            kind,
            state: fight(index + 1),
            tick: 6 + start + i * gap,
            at: ROAD[0],
        })),
    ),
);

// --------------------------------------------------------------------- rules

/** Fire, oil and cold come from Tinderbox, so they mix here as they do there. */
const base = room([], false);
const shared = new Set(['burning', 'chilled', 'oily']);
const damage = (amount: number): ContactEffect => ({
    type: 'damage',
    side: 'second',
    amount,
});
const hit = (first: string, ...effects: ContactEffect[]) => ({
    first,
    second: 'enemy',
    effects: [{ type: 'remove', side: 'first' } as const, ...effects],
});

export const emberRoad: GameSpec = {
    version: 1,
    arena: ARENA,
    counters: { gold: STARTING_GOLD, lives: LIVES, called: 0 },
    states: [
        ...WAVES.flatMap((_, i) => [rest(i + 1), fight(i + 1)]),
        'cleared',
    ],
    limits: { entities: 200, chain: 8 },
    paths: [{ id: 'road', points: ROAD }],
    statuses: (base.statuses ?? [])
        .filter(({ id }) => shared.has(id))
        .map((status) => {
            if (status.id === 'burning')
                return { ...status, damage: { amount: 2, every: 10 } };
            // Oil gets under a shell, so arrows do too.
            if (status.id === 'oily')
                return {
                    ...status,
                    duration: 24,
                    tags: [...(status.tags ?? []), 'soft'],
                };
            if (status.id === 'chilled')
                return { ...status, duration: 40, speed: 0.45 };
            return status;
        }),
    kinds: [
        ...enemies,
        { id: 'pad', radius: 0.95 },
        { id: 'gate', radius: 1 },
        ...towerIds.flatMap(towerKinds),
        { id: 'bolt', radius: 0.3, lifetime: 8 },
        {
            id: 'glob',
            radius: 0.45,
            lifetime: 8,
            drops: [
                { on: 'remove', kind: 'oil' },
                { on: 'expire', kind: 'oil' },
            ],
        },
        { id: 'spark', radius: 0.4, lifetime: 8, tags: ['hot'] },
        { id: 'shard', radius: 0.4, lifetime: 8 },
        {
            id: 'oil',
            radius: 1.1,
            health: 6,
            lifetime: 84,
            tags: ['flammable'],
        },
    ],
    spawns: [
        { kind: 'gate', tick: 0, at: ROAD[ROAD.length - 1] },
        ...PADS.map((at) => ({ kind: 'pad', tick: 0, at })),
        ...spawns,
    ],
    commands: [
        ...towerIds.flatMap(towerCommands),
        ...WAVES.map((_, i) => ({
            id: startCommand(i + 1),
            target: 'gate',
            state: rest(i + 1),
            effects: [{ type: 'add', counter: 'called', amount: 1 } as const],
        })),
    ],
    contacts: [
        // The one rule that spreads fire, and the one that spreads oil.
        ...base.contacts.filter(
            ({ first }) => first === 'hot' || first === 'oil',
        ),
        // Arrows do double harm to anything soft.
        { first: 'bolt', second: 'soft', effects: [damage(1)] },
        hit('bolt', damage(1)),
        hit('glob', damage(1)),
        hit('spark', damage(1)),
        hit('shard', damage(1), {
            type: 'apply',
            side: 'second',
            status: 'chilled',
        }),
        // The king does more harm, on top of the life that any enemy takes.
        {
            first: 'gate',
            second: 'king',
            effects: [{ type: 'add', counter: 'lives', amount: 1 - LIVES }],
        },
        {
            first: 'gate',
            second: 'enemy',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'lives', amount: -1 },
            ],
        },
    ],
    transitions: WAVES.flatMap((_, i): Transition[] => [
        {
            from: rest(i + 1),
            to: fight(i + 1),
            when: {
                type: 'counter',
                counter: 'called',
                comparison: 'at-least',
                value: i + 1,
            },
        },
        {
            from: fight(i + 1),
            to: i + 1 < WAVE_COUNT ? rest(i + 2) : 'cleared',
            when: {
                type: 'count',
                of: 'enemy',
                comparison: 'at-most',
                value: 0,
            },
        },
    ]),
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'lives',
                comparison: 'at-most',
                value: 0,
            },
        },
        { result: 'won', when: { type: 'state', state: 'cleared' } },
    ],
};
