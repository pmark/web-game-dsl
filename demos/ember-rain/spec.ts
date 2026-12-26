/**
 * Ember Rain: burst what falls before it reaches the town. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import { randomFrom } from '../../src/gamespec/random';
import type {
    Drop,
    EntityKind,
    GameSpec,
    Spawn,
} from '../../src/gamespec/spec';

export const WIDTH = 18;
export const HEIGHT = 28;
export const GROUND_Y = 26;
export const HOUSES = ['h0', 'h1', 'h2', 'h3', 'h4', 'h5'] as const;
/** Three on each side of the launcher. */
export const houseX = (i: number) => 1.4 + 2.5 * i + (i > 2 ? 2.7 : 0);
/** Where rockets start, and how far they fly in a tick. A shot has to lead what it is meant for. */
export const LAUNCHER = { x: WIDTH / 2, y: GROUND_Y - 0.8 };
export const ROCKET = 1.3;

/** Grows and shrinks, as one kind after another. */
function bloom(
    id: string,
    tags: readonly string[],
    sizes: readonly number[],
    each: number,
): EntityKind[] {
    return sizes.map((radius, i) => ({
        id: i ? `${id}${i}` : id,
        radius,
        tags: [...tags],
        lifetime: each,
        ...(i < sizes.length - 1 && {
            drops: [{ on: 'expire', kind: `${id}${i + 1}` }] as Drop[],
        }),
    }));
}

export function rules({ level, seed, carried }: LevelStart): GameSpec {
    const { next: random } = randomFrom(seed, 'rain');
    const up = HOUSES.map((id) => carried[id] ?? 1);
    // Now and then the town rebuilds one.
    if (level % 3 === 0 && up.includes(0)) up[up.indexOf(0)] = 1;
    const speed = Math.min(0.6, 0.12 + 0.015 * level);
    const count = 8 + 3 * level;
    const gap = Math.max(9, 26 - 2 * level);

    const spawns: Spawn[] = [
        { kind: 'finger', tick: 0, at: { x: WIDTH / 2, y: 9 } },
        { kind: 'launcher', tick: 0, at: LAUNCHER },
        ...HOUSES.flatMap((kind, i) =>
            up[i]
                ? [{ kind, tick: 0, at: { x: houseX(i), y: GROUND_Y - 0.9 } }]
                : [],
        ),
        ...Array.from({ length: 9 }, (_, i) => ({
            kind: 'ground',
            tick: 0,
            at: { x: 1 + 2 * i, y: HEIGHT - 1 },
        })),
    ];
    for (let i = 0; i < count; i++) {
        // In little groups, so that one burst can take several.
        const group = Math.floor(i / 3);
        const x = 1 + random() * (WIDTH - 2);
        const to = houseX(Math.floor(random() * HOUSES.length));
        const roll = random();
        const kind =
            level > 1 && roll < 0.3
                ? 'shard'
                : level > 2 && roll < 0.45
                  ? 'splitter'
                  : 'ember';
        const long = GROUND_Y - 1;
        const part = speed / Math.sqrt((to - x) ** 2 + long ** 2);
        spawns.push({
            kind,
            tick: 3 + group * gap * 3 + (i % 3) * Math.round(gap * 0.4),
            at: { x, y: 0.7 },
            velocity: { x: (to - x) * part, y: long * part },
        });
    }

    const points = (amount: number) =>
        [
            { on: 'defeat', counter: 'chain', amount: 1 },
            { on: 'defeat', counter: 'score', amount },
        ] as const;
    const falling = {
        radius: 0.45,
        health: 1,
    } as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            score: 0,
            ...carried,
            ...Object.fromEntries(HOUSES.map((id, i) => [id, up[i]])),
            shots: 14 + 4 * level,
            chain: 0,
            over: 0,
        },
        states: ['rain', 'after'],
        limits: { entities: 300 },
        kinds: [
            { id: 'ground', radius: 1 },
            ...HOUSES.map((id) => ({
                id,
                radius: 0.9,
                tags: ['house'],
                health: 1,
                drops: [
                    { on: 'defeat', counter: id, amount: -1 },
                    { on: 'defeat', kind: 'smoke' },
                ] as const,
            })),
            { id: 'smoke', radius: 0.9, lifetime: 40 },
            // Unseen. It goes to every tap within the tick, and shoots from there.
            {
                id: 'finger',
                radius: 0.1,
                movement: [{ type: 'pointer', speed: 60 }],
            },
            // The launcher sees a mark for one tick, so each gets one rocket. As
            // small as the cross, or the arena's edge would push the two apart.
            { id: 'mark', radius: 0.03, lifetime: 2 },
            // It bursts here. Tiny, like the rocket, so that a rocket doesn't burst
            // at another one's cross just beside its way.
            { id: 'cross', radius: 0.03 },
            {
                id: 'launcher',
                radius: 0.8,
                emitter: {
                    kind: 'rocket',
                    cooldown: 1,
                    aim: { target: 'mark', range: 40, speed: ROCKET },
                },
            },
            { id: 'rocket', radius: 0.03 },
            ...bloom('burst', ['blast'], [0.9, 1.5, 1.9, 1.5], 3),
            // What a popped ember leaves: a quick flame that can pop the next.
            ...bloom('flame', ['blast', 'fire'], [0.9, 1.6, 1.3], 3),
            // What a popped shard leaves: a frost cloud that waits for more.
            {
                id: 'frost',
                radius: 1.3,
                tags: ['blast', 'ice'],
                lifetime: 54,
            },
            // What fire and frost make together.
            ...bloom('steam', ['blast'], [1.6, 2.8, 3.8, 3], 4),
            {
                id: 'ember',
                ...falling,
                tags: ['falling'],
                drops: [...points(25), { on: 'defeat', kind: 'flame' }],
            },
            {
                id: 'shard',
                ...falling,
                tags: ['falling'],
                drops: [...points(25), { on: 'defeat', kind: 'frost' }],
            },
            {
                id: 'splitter',
                radius: 0.65,
                health: 1,
                tags: ['falling'],
                lifetime: Math.round((GROUND_Y * 0.4) / speed),
                drops: [
                    ...points(50),
                    { on: 'defeat', kind: 'flame' },
                    ...[-0.35, 0.05, 0.4].map(
                        (x) =>
                            ({
                                on: 'expire',
                                kind: 'ember',
                                velocity: { x: x * speed, y: speed * 0.9 },
                            }) as const,
                    ),
                ],
            },
        ],
        spawns,
        commands: [
            {
                id: 'fire',
                target: 'finger',
                state: 'rain',
                cost: { counter: 'shots', amount: 1 },
                effects: [
                    { type: 'spawn', side: 'first', kind: 'mark' },
                    { type: 'spawn', side: 'first', kind: 'cross' },
                ],
            },
        ],
        contacts: [
            {
                first: 'rocket',
                second: 'cross',
                effects: [
                    { type: 'spawn', side: 'second', kind: 'burst' },
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'fire',
                second: 'ice',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'steam' },
                ],
            },
            {
                first: 'blast',
                second: 'falling',
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
            {
                first: 'falling',
                second: 'house',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'ground',
                second: 'falling',
                effects: [{ type: 'remove', side: 'second' }],
            },
        ],
        timers: [
            // What is left when the rain stops.
            {
                at: 6,
                state: 'after',
                target: 'house',
                effects: [
                    { type: 'add', counter: 'score', amount: 50 * level },
                ],
            },
            {
                at: 18,
                state: 'after',
                effects: [{ type: 'add', counter: 'over', amount: 1 }],
            },
        ],
        transitions: [
            {
                from: 'rain',
                to: 'after',
                when: {
                    type: 'count',
                    of: 'falling',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'count',
                    of: 'house',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'over',
                    comparison: 'at-least',
                    value: 1,
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', ...HOUSES],
    score: 'score',
    spec: rules,
};
