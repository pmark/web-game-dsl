/**
 * What later meadows bring. Each is a few rules of its own that `grow` adds to those
 * in `spec.ts`, and the rest comes from how they meet.
 */
import type { EntityKind, GameSpec, Point } from '../../src/gamespec/spec';
import { type Meadow, rules } from './spec';

/** Ways that the wind blows. */
export const WAYS = {
    right: { x: 1, y: 0 },
    left: { x: -1, y: 0 },
    down: { x: 0, y: 1 },
    up: { x: 0, y: -1 },
} as const;
export type Way = keyof typeof WAYS;
export const WAY_NAMES = Object.keys(WAYS) as Way[];

/** A meadow with things that aren't in the first one. */
export type LaterMeadow = Meadow &
    Readonly<{
        /** Keep the rain off a load. */
        toadstools?: readonly Point[];
        /** Hold bees back, and tear in a rush. */
        webs?: readonly Point[];
        /** Carries bees and flowers along, every so many ticks. */
        wind?: Readonly<{ way: Way; every: number }>;
        /** Brambles that walk, up to two. */
        hedgehogs?: readonly Readonly<{
            at: Point;
            axis: 'x' | 'y';
            speed: number;
        }>[];
        /** Open into golden flowers for a swarm, sooner for a large one. */
        buds?: readonly Point[];
        /** Hug the hive until a swarm stings them away. They come at these ticks. */
        bears?: readonly Readonly<{ tick: number; at: Point }>[];
        /** How many stings a bear takes. */
        tough?: number;
        /** Daze the queen, unless workers meet them first. */
        wasps?: readonly Readonly<{ tick: number; at: Point }>[];
        /** How far it goes in a tick: the hive hangs from a balloon and drifts. */
        drift?: Point;
        /** The boss: a queen with a swarm of her own, who picks flowers and steals workers. */
        rival?: Readonly<{
            tick: number;
            at: Point;
            /** Bees that she brings. */
            drones: number;
            /** How many stings she takes. She stings back, and one bee manages about 24. */
            tough: number;
            /** From how far away she comes for the queen. */
            bold: number;
        }>;
    }>;

/** Rules to add. A kind with a known name takes the place of the old one. */
type More = Partial<
    Pick<GameSpec, 'kinds' | 'statuses' | 'spawns' | 'contacts' | 'timers'>
> &
    Readonly<{ counters?: GameSpec['counters'] }>;

function add(spec: GameSpec, more: More): GameSpec {
    const { kinds = [], statuses = [], spawns = [] } = more;
    return {
        ...spec,
        counters: { ...spec.counters, ...more.counters },
        kinds: [
            ...spec.kinds.map(
                (kind) => kinds.find(({ id }) => id === kind.id) ?? kind,
            ),
            ...kinds.filter(({ id }) => !spec.kinds.some((k) => k.id === id)),
        ],
        statuses: [...(spec.statuses ?? []), ...statuses],
        spawns: [...spec.spawns, ...spawns],
        contacts: [...spec.contacts, ...(more.contacts ?? [])],
        timers: [...(spec.timers ?? []), ...(more.timers ?? [])],
    };
}

const put = (kind: string, all: readonly Point[]) =>
    all.map((at) => ({ kind, tick: 0, at }));

/** Just before the rain, the load of a queen in the dry is noted, and right after it is given back. */
const toadstools = (all: readonly Point[], every: number): More => ({
    counters: { kept: 0, keptPollen: 0, saved: 0 },
    kinds: [{ id: 'toadstool', radius: 1.9 }],
    statuses: [{ id: 'snug', duration: 2, tags: ['dry'] }],
    spawns: put('toadstool', all),
    contacts: [
        {
            first: 'toadstool',
            second: 'bee',
            effects: [{ type: 'apply', side: 'second', status: 'snug' }],
        },
    ],
    timers: [
        {
            at: every - 1,
            every,
            target: 'dry',
            effects: [
                { type: 'add', counter: 'kept', amount: 1, times: 'nectar' },
                {
                    type: 'add',
                    counter: 'keptPollen',
                    amount: 1,
                    times: 'pollen',
                },
            ],
        },
        {
            at: every,
            every,
            effects: [
                { type: 'add', counter: 'nectar', amount: 1, times: 'kept' },
                { type: 'add', counter: 'total', amount: 1, times: 'kept' },
                { type: 'add', counter: 'saved', amount: 1, times: 'kept' },
                { type: 'add', counter: 'lost', amount: -1, times: 'kept' },
                {
                    type: 'add',
                    counter: 'pollen',
                    amount: 1,
                    times: 'keptPollen',
                },
                { type: 'set', counter: 'kept', to: 0 },
                { type: 'set', counter: 'keptPollen', to: 0 },
            ],
        },
    ],
});

const webs = (all: readonly Point[]): More => ({
    kinds: [
        {
            id: 'web',
            radius: 1.8,
            drops: [{ on: 'defeat', kind: 'gold' }],
            health: 1,
        },
    ],
    statuses: [{ id: 'sticky', duration: 2, speed: 0.4 }],
    spawns: put('web', all),
    contacts: [
        {
            first: 'web',
            second: 'winged',
            speed: { atMost: 0.3 },
            effects: [{ type: 'apply', side: 'second', status: 'sticky' }],
        },
        // Only bees in a rush are this fast.
        {
            first: 'web',
            second: 'winged',
            speed: { above: 0.3 },
            effects: [{ type: 'damage', side: 'first', amount: 1 }],
        },
    ],
});

const wind = (blows: LaterMeadow['wind']): More => ({
    kinds: [
        // Unseen.
        {
            id: 'vane',
            radius: 0.1,
            emitter: {
                kind: `breeze_${blows?.way ?? 'right'}`,
                cooldown: blows?.every ?? 1,
            },
        },
        // Seen and heard before it blows.
        ...WAY_NAMES.flatMap((way): EntityKind[] => [
            {
                id: `breeze_${way}`,
                radius: 2,
                lifetime: 24,
                tags: ['breeze'],
                drops: [{ on: 'expire', kind: `gust_${way}` }],
            },
            {
                id: `gust_${way}`,
                radius: 1,
                box: { width: 23.8, height: 23.8 },
                lifetime: 40,
                tags: ['gust'],
            },
        ]),
    ],
    spawns: put('vane', blows ? [{ x: 12, y: 12 }] : []),
    contacts: WAY_NAMES.flatMap((way) =>
        (['winged', 'bloom'] as const).map((second) => ({
            first: `gust_${way}`,
            second,
            effects: [
                {
                    type: 'push',
                    side: 'second',
                    share: 0,
                    distance: second === 'winged' ? 0.12 : 0.05,
                    way: WAYS[way],
                } as const,
            ],
        })),
    ),
});

const hedgehogs = (all: NonNullable<LaterMeadow['hedgehogs']>): More => ({
    kinds: [0, 1].map((i): EntityKind => {
        const { axis = 'x', speed = 0.1 } = all[i] ?? {};
        return {
            id: `hedgehog${i + 1}`,
            radius: 1.1,
            // Whatever a bramble does, it does too.
            tags: ['solid', 'thorny', 'hedgehog'],
            movement: [{ type: 'patrol', axis, speed }],
        };
    }),
    spawns: all.flatMap(({ at }, i) => put(`hedgehog${i + 1}`, [at])),
});

/** Ticks that one worker takes to open a bud. Ten of them take a tenth. */
const OPENS = 360;
const buds = (all: readonly Point[]): More => ({
    kinds: [
        {
            id: 'bud',
            // Wider than it looks, because the queen keeps her workers at a distance.
            radius: 2.6,
            health: OPENS,
            drops: [
                [-0.9, 0],
                [0.9, 0],
            ].map(([x, y]) => ({
                on: 'defeat' as const,
                kind: 'gold',
                offset: { x, y },
            })),
        },
    ],
    statuses: [{ id: 'tickled', duration: 3 }],
    spawns: put('bud', all),
    contacts: [
        {
            first: 'bud',
            second: 'worker',
            effects: [
                { type: 'damage', side: 'first', amount: 1 },
                { type: 'apply', side: 'first', status: 'tickled' },
            ],
        },
    ],
});

/** A sting: it takes the worker out for as long as a bramble does. */
const stings = (first: string): More['contacts'] => [
    {
        first,
        second: 'worker',
        effects: [
            { type: 'damage', side: 'first', amount: 1 },
            { type: 'become', side: 'second', kind: 'dazed' },
        ],
    },
];

const bears = (
    all: NonNullable<LaterMeadow['bears']>,
    health: number,
): More => ({
    kinds: [
        {
            id: 'bear',
            radius: 1.9,
            health,
            lifetime: 420,
            movement: [
                { type: 'seek', target: 'home', range: 40, speed: 0.08 },
            ],
            drops: [{ on: 'defeat', kind: 'gold' }],
        },
        // Nobody can bring anything home while a bear has it.
        {
            id: 'raided',
            radius: 1.6,
            lifetime: 10,
            drops: [{ on: 'expire', kind: 'hive' }],
        },
    ],
    spawns: all.map((one) => ({ kind: 'bear', ...one })),
    contacts: [
        {
            first: 'bear',
            second: 'home',
            effects: [{ type: 'become', side: 'second', kind: 'raided' }],
        },
        ...(stings('bear') ?? []),
    ],
});

const wasps = (all: NonNullable<LaterMeadow['wasps']>): More => ({
    kinds: [
        {
            id: 'wasp',
            radius: 0.7,
            health: 2,
            lifetime: 400,
            movement: [{ type: 'seek', target: 'bee', range: 40, speed: 0.15 }],
        },
    ],
    spawns: all.map((one) => ({ kind: 'wasp', ...one })),
    contacts: [
        ...(stings('wasp') ?? []),
        {
            first: 'wasp',
            second: 'bee',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'apply', side: 'second', status: 'stunned' },
                { type: 'become', side: 'second', kind: 'dazedBee' },
            ],
        },
    ],
});

/**
 * Two bees of different swarms wear each other down, and the one that gives in changes
 * sides. Two against one is twice as fast, so the bigger swarm steals from the smaller.
 */
const NERVE = 12;
const FLIES = { radius: 0.6, health: NERVE };
const rival = (her: LaterMeadow['rival'], worker: EntityKind): More => {
    const wears = (first: string, second: string, sting = 1) => ({
        first,
        second,
        effects: (['first', 'second'] as const).map(
            (side) =>
                ({
                    type: 'damage',
                    side,
                    amount: side === 'second' ? sting : 1,
                }) as const,
        ),
    });
    return {
        kinds: [
            {
                ...worker,
                ...FLIES,
                drops: [{ on: 'defeat', kind: 'drone' }],
            },
            {
                id: 'drone',
                ...FLIES,
                tags: ['dusky'],
                // So her swarm shrinks unless she feeds it, and nobody is ever too far behind.
                lifetime: 360,
                movement: [
                    { type: 'seek', target: 'rival', range: 40, speed: 0.24 },
                ],
                drops: [{ on: 'defeat', kind: 'worker' }],
            },
            {
                id: 'rival',
                radius: 0.7,
                health: her?.tough ?? 1,
                tags: ['dusky'],
                movement: [
                    {
                        type: 'seek',
                        target: 'bee',
                        range: her?.bold ?? 1,
                        speed: 0.18,
                    },
                    { type: 'seek', target: 'flower', range: 40, speed: 0.18 },
                ],
                carries: [{ kind: 'duskyCourt' }],
                drops: [
                    { on: 'defeat', kind: 'truce' },
                    ...[
                        [-1.2, 0],
                        [1.2, 0],
                        [0, 1.2],
                    ].map(([x, y]) => ({
                        on: 'defeat' as const,
                        kind: 'gold',
                        offset: { x, y },
                    })),
                ],
            },
            // Unseen, as the queen's own is.
            {
                id: 'duskyCourt',
                radius: 1.8,
                movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
            },
            // Unseen, as wide as the meadow. Without her, her bees join the queen.
            {
                id: 'truce',
                radius: 1,
                box: { width: 23.8, height: 23.8 },
                lifetime: 3,
            },
        ],
        spawns: her
            ? [
                  { kind: 'rival', tick: her.tick, at: her.at },
                  ...Array.from({ length: her.drones }, (_, i) => ({
                      kind: 'drone',
                      tick: her.tick,
                      at: {
                          x: her.at.x + Math.cos(i * 2.4) * (1 + i / 12),
                          y: her.at.y + Math.sin(i * 2.4) * (1 + i / 12),
                      },
                  })),
              ]
            : [],
        contacts: [
            wears('worker', 'drone'),
            wears('worker', 'rival', 2),
            // Queens keep apart, so it is up to their bees.
            {
                first: 'court',
                second: 'rival',
                effects: [{ type: 'push', side: 'second' }],
            },
            {
                first: 'drone',
                second: 'bee',
                effects: [
                    { type: 'apply', side: 'second', status: 'stunned' },
                    { type: 'become', side: 'second', kind: 'dazedBee' },
                ],
            },
            {
                first: 'rival',
                second: 'flower',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'drone' },
                ],
            },
            {
                first: 'solid',
                second: 'dusky',
                effects: [{ type: 'push', side: 'second' }],
            },
            ...(['duskyCourt', 'drone'] as const).map((first) => ({
                first,
                second: 'drone',
                effects: [{ type: 'push', side: 'second' } as const],
            })),
            {
                first: 'truce',
                second: 'drone',
                effects: [{ type: 'become', side: 'second', kind: 'worker' }],
            },
        ],
        // They take heart again when nobody bothers them.
        timers: (['worker', 'drone'] as const).map((target) => ({
            at: 10,
            every: 10,
            target,
            effects: [{ type: 'heal', side: 'first', amount: 1 } as const],
        })),
    };
};

/** Lets the hive drift under its balloon, and turn back at the edges. */
const drifting = (spec: GameSpec, velocity: Point): GameSpec => ({
    ...spec,
    kinds: spec.kinds.map((kind) =>
        kind.tags?.includes('home') ? { ...kind, edge: 'bounce' } : kind,
    ),
    spawns: spec.spawns.map((spawn) =>
        spawn.kind === 'hive' ? { ...spawn, velocity } : spawn,
    ),
    timers: [
        ...(spec.timers ?? []),
        {
            at: 1,
            every: 1,
            target: 'home',
            effects: [{ type: 'apply', side: 'first', status: 'aloft' }],
        },
    ],
});

/** The rules of a meadow with whatever is in it. Every kind is always declared, so that one table draws them all. */
export function grow(meadow: LaterMeadow): GameSpec {
    const first = rules(meadow);
    const [worker] = first.kinds.filter(({ id }) => id === 'worker');
    const spec = [
        toadstools(meadow.toadstools ?? [], meadow.rainEvery),
        webs(meadow.webs ?? []),
        wind(meadow.wind),
        hedgehogs(meadow.hedgehogs ?? []),
        buds(meadow.buds ?? []),
        bears(meadow.bears ?? [], meadow.tough ?? 8),
        wasps(meadow.wasps ?? []),
        rival(meadow.rival, worker),
        // Only shows the balloon.
        { statuses: [{ id: 'aloft', duration: 2 }] },
    ].reduce(add, first);
    return meadow.drift ? drifting(spec, meadow.drift) : spec;
}
