import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type { EntityKind, GameSpec } from '../gamespec/spec';

const base = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { hits: 0 },
    contacts: [],
    outcomes: [],
} satisfies Omit<GameSpec, 'kinds' | 'spawns'>;

const at = (kind: string, x: number, y = 10) => ({
    kind,
    tick: 0,
    at: { x, y },
});
const count = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted).length;

function run(spec: GameSpec, ticks: number): GameSnapshot[] {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}

describe('growth', () => {
    const doubling: EntityKind = {
        id: 'spore',
        radius: 1,
        lifetime: 1,
        drops: [
            { on: 'expire', kind: 'spore' },
            { on: 'expire', kind: 'spore' },
        ],
    };

    test('a cycle that doubles every tick stops at 1000 without limits', () => {
        const last = run(
            { ...base, kinds: [doubling], spawns: [at('spore', 10)] },
            20,
        )[19];
        expect(last.entities).toHaveLength(1000);
    });

    test('nested carries stop at 1000, and a spec can ask for more', () => {
        const spec = (limits?: GameSpec['limits']): GameSpec => ({
            ...base,
            ...(limits && { limits }),
            kinds: [
                {
                    id: 'hive',
                    radius: 1,
                    carries: [{ kind: 'nest', count: 100 }],
                },
                {
                    id: 'nest',
                    radius: 1,
                    carries: [{ kind: 'bee', count: 100 }],
                },
                { id: 'bee', radius: 1 },
            ],
            spawns: [at('hive', 10)],
        });
        const start = (limits?: GameSpec['limits']) =>
            createSimulation(spec(limits)).snapshot().entities.length;
        expect(start()).toBe(1000);
        expect(start({ entities: 1500 })).toBe(1500);
    });

    test('scheduled spawns are placed past the default limit', () => {
        const spawns = Array.from({ length: 1001 }, () => at('rock', 10));
        const sim = createSimulation({
            ...base,
            kinds: [{ id: 'rock', radius: 1 }],
            spawns,
        });
        expect(sim.snapshot().entities).toHaveLength(1001);
    });

    test('an emitter with no room fires as soon as there is some', () => {
        const states = run(
            {
                ...base,
                limits: { entities: 2 },
                kinds: [
                    {
                        id: 'hero',
                        radius: 1,
                        emitter: { kind: 'shot', cooldown: 5 },
                    },
                    { id: 'shot', radius: 0.2 },
                    { id: 'rock', radius: 1, lifetime: 7 },
                ],
                spawns: [at('hero', 5), at('rock', 15)],
            },
            7,
        );
        expect(states.map((state) => count(state, 'shot'))).toEqual([
            0, 0, 0, 0, 0, 0, 1,
        ]);
    });

    test('what a limit kept from being carried arrives later, once', () => {
        const spec: GameSpec = {
            ...base,
            limits: { entities: 2 },
            kinds: [
                { id: 'hero', radius: 1, carries: [{ kind: 'orb' }] },
                { id: 'orb', radius: 1, lifetime: 2 },
                { id: 'rock', radius: 1, lifetime: 3 },
            ],
            // The rock is first, so there is no room for the orb.
            spawns: [at('rock', 15), at('hero', 5)],
        };
        expect(run(spec, 8).map((state) => count(state, 'orb'))).toEqual([
            0, 0, 1, 1, 0, 0, 0, 0,
        ]);
    });
});

describe('shots without a lifetime', () => {
    const flying = (kind: Partial<EntityKind>) =>
        run(
            {
                ...base,
                kinds: [{ id: 'shot', radius: 1, ...kind }],
                spawns: [{ ...at('shot', 10), velocity: { x: 2, y: 0 } }],
            },
            20,
        ).findIndex(({ entities }) => entities.length === 0) + 1;

    test('leave the world once a whole arena away', () => {
        // Past x = 40 on tick 16.
        expect(flying({})).toBe(16);
    });

    test('stay if the spec retires them or can bring them back', () => {
        expect(flying({ lifetime: 18 })).toBe(18);
        expect(flying({ movement: [{ type: 'pointer', speed: 1 }] })).toBe(0);
    });
});

describe('numbers', () => {
    test('ten hits of 0.1 take all of 1 health', () => {
        const states = run(
            {
                ...base,
                kinds: [
                    { id: 'acid', radius: 1 },
                    { id: 'imp', radius: 1, health: 1 },
                ],
                spawns: [at('acid', 10), at('imp', 10)],
                contacts: [
                    {
                        first: 'acid',
                        second: 'imp',
                        effects: [
                            { type: 'damage', side: 'second', amount: 0.1 },
                        ],
                    },
                ],
            },
            10,
        );
        expect(states.map((state) => count(state, 'imp'))).toEqual([
            1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
        ]);
    });

    test('a counter reaches a total added up in fractions', () => {
        const won = (amount: number, comparison: 'at-least' | 'at-most') =>
            run(
                {
                    ...base,
                    kinds: [],
                    spawns: [],
                    timers: [
                        {
                            at: 1,
                            every: 1,
                            effects: [{ type: 'add', counter: 'hits', amount }],
                        },
                    ],
                    outcomes: [
                        {
                            result: 'won',
                            when: {
                                type: 'counter',
                                counter: 'hits',
                                comparison,
                                value: Math.sign(amount),
                            },
                        },
                    ],
                },
                12,
            ).findIndex(({ status }) => status === 'won') + 1;
        expect(won(0.1, 'at-least')).toBe(10);
        expect(won(-0.1, 'at-most')).toBe(10);
    });

    test('values that could overflow in play are rejected', () => {
        const spec = (speed: number, velocity: number, amount: number) => () =>
            createSimulation({
                ...base,
                kinds: [
                    {
                        id: 'a',
                        radius: 1,
                        movement: [{ type: 'patrol', axis: 'x', speed }],
                    },
                ],
                spawns: [{ ...at('a', 10), velocity: { x: velocity, y: 0 } }],
                timers: [
                    {
                        at: 1,
                        effects: [{ type: 'add', counter: 'hits', amount }],
                    },
                ],
            });
        const expected = 'expected a number within the safe integer range';
        expect(spec(1, 1, 1)).not.toThrow();
        expect(spec(-1e308, 1, 1)).toThrow(
            `kinds[0].movement[0].speed: ${expected}`,
        );
        expect(spec(1, 1e308, 1)).toThrow(`spawns[0].velocity.x: ${expected}`);
        expect(spec(1, 1, 1e308)).toThrow(
            `timers[0].effects[0].amount: ${expected}`,
        );
    });
});

describe('effects after a removal', () => {
    const spark = { type: 'spawn', side: 'second', kind: 'spark' } as const;
    const after = (effects: GameSpec['contacts'][number]['effects']) => {
        const [state] = run(
            {
                ...base,
                statuses: [{ id: 'wet', drops: [{ on: 'remove', kind: 'x' }] }],
                kinds: [
                    { id: 'dart', radius: 1 },
                    { id: 'imp', radius: 1, health: 1 },
                    { id: 'spark', radius: 0.2 },
                    { id: 'x', radius: 0.2 },
                ],
                spawns: [at('dart', 9), at('imp', 10)],
                contacts: [{ first: 'dart', second: 'imp', effects }],
            },
            1,
        );
        return state.entities.slice(1).map(({ kind, at }) => [kind, at.x]);
    };

    test('a spawn runs in either order, and after a killing blow', () => {
        const remove = { type: 'remove', side: 'second' } as const;
        const damage = { type: 'damage', side: 'second', amount: 1 } as const;
        for (const effects of [
            [spark, remove],
            [remove, spark],
            [damage, spark],
        ])
            expect(after(effects)).toEqual([['spark', 10]]);
    });

    test('effects that change the entity still pass over it', () => {
        expect(
            after([
                { type: 'damage', side: 'second', amount: 1 },
                { type: 'heal', side: 'second', amount: 1 },
                { type: 'remove', side: 'second' },
                { type: 'apply', side: 'second', status: 'wet' },
            ]),
        ).toEqual([]);
    });
});
