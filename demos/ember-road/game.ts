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

type Upgrade = Readonly<{
    name: string;
    about: string;
    price: number;
    /** What changes. Everything else stays as it was on the level before. */
    range?: number;
    cooldown?: number;
    shot?: string;
}>;
type Tower = Readonly<{
    name: string;
    about: string;
    price: number;
    range: number;
    cooldown: number;
    select: TargetPolicy;
    shot: string;
    /** How fast its shots fly. */
    speed: number;
    /** In the order they are bought. */
    upgrades: readonly Upgrade[];
}>;

/** The first upgrade is more of the same. The other two change what a shot does. */
export const towers: Record<TowerId, Tower> = {
    archer: {
        name: 'Archer',
        about: 'Quick shots at whoever is furthest along.',
        price: 20,
        range: 5.2,
        cooldown: 10,
        select: 'furthest-along',
        shot: 'bolt',
        speed: 1,
        upgrades: [
            {
                name: 'Quick hands',
                about: 'Shoots faster and farther.',
                price: 35,
                range: 6,
                cooldown: 6,
            },
            {
                name: 'Piercing',
                about: 'Arrows fly on through a crowd.',
                price: 55,
                shot: 'dart',
            },
            {
                name: 'Fire arrows',
                about: 'Arrows light oil, slimes and moths.',
                price: 80,
                shot: 'firedart',
            },
        ],
    },
    oiler: {
        name: 'Oiler',
        about: 'Leaves oil that slows, and burns.',
        price: 25,
        range: 4.8,
        cooldown: 30,
        select: 'furthest-along',
        shot: 'glob',
        speed: 0.7,
        upgrades: [
            {
                name: 'Quick pour',
                about: 'Throws faster and farther.',
                price: 30,
                range: 5.6,
                cooldown: 17,
            },
            {
                name: 'Wide puddles',
                about: 'Oil covers the whole road.',
                price: 45,
                shot: 'bigglob',
            },
            {
                name: 'Thick oil',
                about: 'Puddles last, and burn, far longer.',
                price: 70,
                shot: 'targlob',
            },
        ],
    },
    torch: {
        name: 'Torch',
        about: 'Lights anything flammable.',
        price: 30,
        range: 4.8,
        cooldown: 20,
        select: 'nearest',
        shot: 'spark',
        speed: 0.8,
        upgrades: [
            {
                name: 'Quick flame',
                about: 'Throws faster and farther.',
                price: 40,
                range: 5.6,
                cooldown: 11,
            },
            {
                name: 'Fire burst',
                about: 'Sparks burst and light a whole group.',
                price: 55,
                shot: 'fireburst',
            },
            {
                name: 'Embers',
                about: 'Leaves embers that scorch, and draw moths.',
                price: 75,
                shot: 'emberburst',
            },
        ],
    },
    frost: {
        name: 'Frost',
        about: 'Slows the strongest. Puts out fire.',
        price: 25,
        range: 5,
        cooldown: 24,
        select: 'strongest',
        shot: 'shard',
        speed: 0.9,
        upgrades: [
            {
                name: 'Quick chill',
                about: 'Throws faster and farther.',
                price: 30,
                range: 5.8,
                cooldown: 14,
            },
            {
                name: 'Cold burst',
                about: 'Shards burst and slow a whole group.',
                price: 45,
                shot: 'coldburst',
            },
            {
                name: 'Brittle',
                about: 'Cold cracks shells, so arrows bite.',
                price: 70,
                shot: 'crackburst',
            },
        ],
    },
};
/** How many upgrades every tower has. */
export const UPGRADES = 3;

/** The kind of a tower with this many upgrades: `archer`, `archer2` and so on. */
export const kindOf = (id: TowerId, level: number) =>
    level ? `${id}${level + 1}` : id;
const levels = Array.from({ length: UPGRADES + 1 }, (_, level) => level);
const built = towerIds.flatMap((id) =>
    levels.map((level) => {
        const { price, range, cooldown, shot, upgrades } = towers[id];
        const had = upgrades.slice(0, level);
        const now = Object.assign({ range, cooldown, shot }, ...had) as Pick<
            Tower,
            'range' | 'cooldown' | 'shot'
        >;
        const spent = had.reduce((sum, upgrade) => sum + upgrade.price, price);
        return {
            id,
            level,
            kind: kindOf(id, level),
            range: now.range,
            cooldown: now.cooldown,
            shot: now.shot,
            /** What selling it gives back. */
            refund: Math.floor(spent * 0.6),
            /** The upgrade it can buy now, if any is left. */
            next: upgrades[level] as Upgrade | undefined,
        };
    }),
);
const byKind = new Map(built.map((tower) => [tower.kind, tower]));

/** Which tower a kind is and what it can do, if it is one. */
export const towerOf = (kind: string) => byKind.get(kind);

const towerKinds: EntityKind[] = built.map(
    ({ id, kind, range, cooldown, shot }) => ({
        id: kind,
        radius: 0.95,
        tags: ['tower'],
        emitter: {
            kind: shot,
            cooldown,
            aim: {
                target: 'enemy',
                range,
                speed: towers[id].speed,
                select: towers[id].select,
            },
        },
    }),
);

const become = (kind: string) =>
    ({ type: 'become', side: 'first', kind }) satisfies ContactEffect;
const costs = (amount: number) => ({ counter: 'gold', amount });

const towerCommands: Command[] = [
    ...towerIds.map((id) => ({
        id: `build-${id}`,
        target: 'pad',
        cost: costs(towers[id].price),
        effects: [become(id)],
    })),
    ...built.flatMap(({ id, level, kind, next, refund }): Command[] => [
        ...(next
            ? [
                  {
                      id: `upgrade-${kind}`,
                      target: kind,
                      cost: costs(next.price),
                      effects: [become(kindOf(id, level + 1))],
                  },
              ]
            : []),
        {
            id: `sell-${kind}`,
            target: kind,
            effects: [
                become('pad'),
                { type: 'add', counter: 'gold', amount: refund },
            ],
        },
    ]),
];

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
/** Every puddle, from the smallest. */
const puddles = ['oil', 'bigoil', 'tar'] as const;
const damage = (amount: number): ContactEffect => ({
    type: 'damage',
    side: 'second',
    amount,
});
const apply = (status: string): ContactEffect => ({
    type: 'apply',
    side: 'second',
    status,
});
const hit = (first: string, ...effects: ContactEffect[]) => ({
    first,
    second: 'enemy',
    effects: [{ type: 'remove', side: 'first' } as const, ...effects],
});
/** A shot that leaves something behind wherever it ends. */
const leaving = (id: string, ...kinds: string[]): EntityKind => ({
    id,
    radius: 0.45,
    lifetime: 8,
    drops: kinds.flatMap((kind) => [
        { on: 'remove' as const, kind },
        { on: 'expire' as const, kind },
    ]),
});
/** It is in the world for one tick of touching. */
const burst = (id: string, ...tags: string[]): EntityKind => ({
    id,
    radius: 1.7,
    lifetime: 2,
    tags,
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
    statuses: [
        // Cold gets into a shell too. Fire melts it out again.
        { id: 'brittle', duration: 40, tags: ['soft'] },
        ...(base.statuses ?? [])
            .filter(({ id }) => shared.has(id))
            .map((status) => {
                if (status.id === 'burning')
                    return {
                        ...status,
                        damage: { amount: 2, every: 10 },
                        clears: [...(status.clears ?? []), 'brittle'],
                    };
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
    ],
    kinds: [
        ...enemies,
        { id: 'pad', radius: 0.95 },
        { id: 'gate', radius: 1 },
        ...towerKinds,
        { id: 'bolt', radius: 0.3, lifetime: 8 },
        { id: 'dart', radius: 0.3, lifetime: 10 },
        { id: 'firedart', radius: 0.3, lifetime: 10, tags: ['hot'] },
        leaving('glob', 'oil'),
        leaving('bigglob', 'bigoil'),
        leaving('targlob', 'tar'),
        { id: 'spark', radius: 0.4, lifetime: 8, tags: ['hot'] },
        leaving('fireburst', 'flare'),
        leaving('emberburst', 'flare', 'embers'),
        burst('flare', 'hot'),
        { id: 'embers', radius: 0.8, lifetime: 100, tags: ['hot'] },
        { id: 'shard', radius: 0.4, lifetime: 8 },
        leaving('coldburst', 'chill'),
        leaving('crackburst', 'crack'),
        burst('chill', 'cold'),
        burst('crack', 'cold'),
        {
            id: 'oil',
            radius: 1.1,
            health: 6,
            lifetime: 84,
            tags: ['flammable'],
        },
        {
            id: 'bigoil',
            radius: 1.7,
            health: 6,
            lifetime: 84,
            tags: ['flammable'],
        },
        {
            id: 'tar',
            radius: 1.7,
            health: 18,
            lifetime: 200,
            tags: ['flammable'],
        },
    ],
    spawns: [
        { kind: 'gate', tick: 0, at: ROAD[ROAD.length - 1] },
        ...PADS.map((at) => ({ kind: 'pad', tick: 0, at })),
        ...spawns,
    ],
    commands: [
        ...towerCommands,
        // Free, because where a tower stands is worth trying out.
        {
            id: 'swap',
            target: 'tower',
            with: 'tower',
            effects: [{ type: 'swap' }],
        },
        ...WAVES.map((_, i) => ({
            id: startCommand(i + 1),
            target: 'gate',
            state: rest(i + 1),
            effects: [{ type: 'add', counter: 'called', amount: 1 } as const],
        })),
    ],
    contacts: [
        // The one rule that spreads fire.
        ...base.contacts.filter(({ first }) => first === 'hot'),
        ...puddles.map((first) => ({
            first,
            second: 'creature',
            effects: [apply('oily')],
        })),
        // Arrows do double harm to anything soft.
        { first: 'bolt', second: 'soft', effects: [damage(1)] },
        hit('bolt', damage(1)),
        ...[
            'glob',
            'bigglob',
            'targlob',
            'spark',
            'fireburst',
            'emberburst',
            'coldburst',
            'crackburst',
        ].map((shot) => hit(shot, damage(1))),
        { first: 'flare', second: 'enemy', effects: [damage(2)] },
        hit('shard', damage(1), apply('chilled')),
        { first: 'cold', second: 'creature', effects: [apply('chilled')] },
        { first: 'crack', second: 'creature', effects: [apply('brittle')] },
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
    // Once for each enemy, because these stay where they are or fly on.
    proximity: [
        ...['dart', 'firedart'].flatMap((first) => [
            { first, second: 'soft', range: 1.1, enter: [damage(1)] },
            { first, second: 'enemy', range: 1.1, enter: [damage(1)] },
        ]),
        { first: 'embers', second: 'enemy', range: 1.4, enter: [damage(1)] },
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
