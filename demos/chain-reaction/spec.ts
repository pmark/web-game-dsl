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
import { randomFrom } from '../../src/gamespec/random';
import type { EntityKind, GameSpec, Spawn } from '../../src/gamespec/spec';

export const ARENA = { width: 18, height: 24 } as const;
/** How long you may look for the right moment. */
export const FUSE = 240;

type Cargo = 'keg' | 'slime' | 'tar' | 'sparkler' | 'magnet';
export type Level = Readonly<{
    /** Sets where everything starts and which way it drifts. */
    seed: number;
    /** How many things must go off. */
    goal: number;
    cargo: Readonly<Partial<Record<Cargo, number>>>;
}>;

/**
 * Something new every second level. The seeds and goals were picked by playing
 * each level with many taps, so pick them again after changing a number below.
 */
export const LEVELS: readonly Level[] = [
    { seed: 103, goal: 5, cargo: { keg: 34 } },
    { seed: 208, goal: 8, cargo: { keg: 34 } },
    { seed: 311, goal: 9, cargo: { keg: 26, slime: 5 } },
    { seed: 407, goal: 10, cargo: { keg: 24, slime: 7 } },
    { seed: 510, goal: 15, cargo: { keg: 22, slime: 4, sparkler: 5 } },
    { seed: 618, goal: 18, cargo: { keg: 18, slime: 5, sparkler: 7 } },
    { seed: 713, goal: 11, cargo: { keg: 18, slime: 4, tar: 6 } },
    {
        seed: 814,
        goal: 18,
        cargo: { keg: 14, slime: 4, tar: 5, sparkler: 5 },
    },
    { seed: 914, goal: 15, cargo: { keg: 20, slime: 4, magnet: 4 } },
    {
        seed: 1002,
        goal: 20,
        cargo: { keg: 12, slime: 4, tar: 4, sparkler: 5, magnet: 4 },
    },
];

/** Goes off when a fire or a spark touches it. Each one in a chain scores 10 more than the last. */
const goesOff = (
    id: string,
    looks: 'barrel' | 'slimy',
    radius: number,
    leaves: NonNullable<EntityKind['drops']>,
): EntityKind => ({
    id,
    radius,
    health: 1,
    tags: ['cargo', looks],
    edge: 'bounce',
    drops: [
        { on: 'defeat', counter: 'chain', amount: 1 },
        { on: 'defeat', counter: 'score', amount: 10, times: 'chain' },
        ...leaves,
    ],
});
const leaves = (kind: string) => ({ on: 'defeat', kind }) as const;

const kinds: EntityKind[] = [
    { id: 'pull', radius: 5, lifetime: 5, tags: ['hot'] },
    { id: 'fire', radius: 1.9, lifetime: 18, tags: ['hot', 'burns'] },
    // Tar burns low, but for a long time.
    { id: 'blaze', radius: 1.6, lifetime: 54, tags: ['hot', 'burns'] },
    { id: 'puff', radius: 1.3, lifetime: 12, tags: ['hot', 'burns'] },
    goesOff('keg', 'barrel', 0.6, [leaves('fire')]),
    goesOff('tar', 'barrel', 0.65, [leaves('blaze')]),
    goesOff('magnet', 'barrel', 0.65, [leaves('pull'), leaves('fire')]),
    goesOff('sparkler', 'barrel', 0.6, [
        leaves('puff'),
        ...[0, 1, 2, 3, 4, 5].map((i) => {
            const way = (i * Math.PI) / 3;
            return {
                ...leaves('spark'),
                velocity: {
                    x: Math.cos(way) * 0.5,
                    y: Math.sin(way) * 0.5,
                },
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
        tags: ['hot'],
        drops: [{ on: 'expire', kind: 'slimelet' }],
    },
    goesOff('slimelet', 'slimy', 0.5, [leaves('puff')]),
    { id: 'spark', radius: 0.3, lifetime: 13, tags: ['hot'] },
    // It is wherever the tap is, and a tap uses it up.
    {
        id: 'match',
        radius: 0.1,
        health: 1,
        tags: ['held'],
        movement: [{ type: 'pointer', speed: 40 }],
        drops: [leaves('fire'), leaves('burnt')],
    },
    // What is left of it answers every other tap with smoke.
    {
        id: 'burnt',
        radius: 0.1,
        health: 1,
        tags: ['held'],
        movement: [{ type: 'pointer', speed: 40 }],
        drops: [leaves('smoke'), leaves('burnt')],
    },
    { id: 'smoke', radius: 0.8, lifetime: 8 },
    // Shows where to tap in the first level.
    { id: 'hand', radius: 1.6 },
];

/** The rules of a written level. */
export function rules({ seed, goal, cargo }: Level): GameSpec {
    const random = randomFrom(seed, 'cargo');
    const { width, height } = ARENA;
    const spawns = Object.entries(cargo).flatMap(([kind, count]) =>
        Array.from({ length: count }, (): Spawn => {
            const way = random.next() * Math.PI * 2;
            const speed = 0.07 + random.next() * 0.08;
            return {
                kind,
                tick: 0,
                at: {
                    x: 1 + random.next() * (width - 2),
                    y: 1 + random.next() * (height - 2),
                },
                velocity: {
                    x: Math.cos(way) * speed,
                    y: Math.sin(way) * speed,
                },
            };
        }),
    );
    return burning(goal, spawns);
}

/**
 * The first level teaches without words. Nothing drifts, a hand shows where to
 * tap, and the kegs lie in a curl, so one tap nearly anywhere sets them all off
 * one after another.
 */
export function lesson(): GameSpec {
    const middle = { x: ARENA.width / 2, y: ARENA.height / 2 };
    const spawns: Spawn[] = [];
    let turn = 0;
    while (turn < 14.2) {
        const far = turn * 0.74;
        spawns.push({
            kind: 'keg',
            tick: 0,
            at: {
                x: middle.x + Math.cos(turn) * far * 0.78,
                y: middle.y + Math.sin(turn) * far * 1.08,
            },
        });
        // Near enough for each fire to reach the next keg.
        turn += 1.9 / Math.hypot(far, 0.74);
    }
    return burning(spawns.length - 4, [
        ...spawns,
        { kind: 'hand', tick: 0, at: { x: middle.x + 1, y: middle.y + 1.2 } },
    ]);
}

function burning(goal: number, spawns: readonly Spawn[]): GameSpec {
    return {
        version: 1,
        arena: ARENA,
        counters: { chain: 0, goal, score: 0, fuse: FUSE / 12 },
        states: ['aim', 'burn', 'enough', 'won', 'lost'],
        limits: { entities: 160 },
        kinds,
        spawns: [
            ...spawns,
            {
                kind: 'match',
                tick: 0,
                at: { x: ARENA.width / 2, y: ARENA.height - 2.4 },
            },
        ],
        contacts: [
            {
                first: 'burns',
                second: 'cargo',
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
            {
                first: 'spark',
                second: 'cargo',
                effects: [
                    { type: 'damage', side: 'second', amount: 1 },
                    { type: 'remove', side: 'first' },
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
        ],
        commands: [
            {
                id: 'light',
                target: 'held',
                effects: [{ type: 'damage', side: 'first', amount: 1 }],
            },
        ],
        // Counts the seconds down for the page, and stops at the tap.
        timers: [
            {
                at: 12,
                every: 12,
                state: 'aim',
                effects: [{ type: 'add', counter: 'fuse', amount: -1 }],
            },
            {
                at: 1,
                state: 'burn',
                target: 'hand',
                effects: [{ type: 'remove', side: 'first' }],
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
            { from: 'aim', to: 'lost', when: { type: 'tick', atLeast: FUSE } },
            {
                from: 'burn',
                to: 'enough',
                when: {
                    type: 'counter',
                    counter: 'chain',
                    comparison: 'at-least',
                    value: goal,
                },
            },
            ...(
                [
                    ['burn', 'lost'],
                    ['enough', 'won'],
                ] as const
            ).map(
                ([from, to]) =>
                    ({
                        from,
                        to,
                        when: {
                            type: 'count',
                            of: 'hot',
                            comparison: 'at-most',
                            value: 0,
                        },
                    }) as const,
            ),
        ],
        outcomes: [
            { result: 'won', when: { type: 'state', state: 'won' } },
            { result: 'lost', when: { type: 'state', state: 'lost' } },
        ],
    };
}

/** The rules of level 1, 2 and so on, as the page counts them. */
export const specOf = (level: number) =>
    level === 1 ? lesson() : rules(levelOf(level - 1));

/** Numbered after the lesson. After the last one written down, new layouts go on for ever, and soon ask for more. */
export function levelOf(level: number): Level {
    const written = LEVELS[level - 1];
    if (written) return written;
    const last = LEVELS[LEVELS.length - 1];
    const past = level - LEVELS.length;
    return { ...last, seed: level, goal: Math.min(16 + past, 22) };
}
