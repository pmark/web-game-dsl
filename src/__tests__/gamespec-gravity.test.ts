import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type {
    Contact,
    EntityKind,
    GameSpec,
    Launch,
    Point,
} from '../gamespec/spec';

const DOWN = { x: 0, y: 0.1 };

/** A ball, and posts that do nothing until a contact says so. */
function world(
    ball: Partial<EntityKind>,
    contacts: readonly Contact[] = [],
    more: Partial<GameSpec> & { velocity?: Point; at?: Point } = {},
): GameSpec {
    const { velocity, at = { x: 20, y: 5 }, ...rest } = more;
    return {
        version: 1,
        arena: { width: 40, height: 40 },
        counters: { soft: 0, hard: 0, fuel: 3 },
        kinds: [
            { id: 'ball', radius: 1, ...ball },
            { id: 'post', radius: 1 },
        ],
        spawns: [
            { kind: 'ball', tick: 0, at, ...(velocity && { velocity }) },
            { kind: 'post', tick: 0, at: { x: 20, y: 20 } },
        ],
        contacts,
        outcomes: [],
        ...rest,
    };
}

function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
const ballIn = ({ entities }: GameSnapshot) => {
    const ball = entities.find(({ kind }) => kind === 'ball');
    if (!ball) throw new Error('The ball is gone');
    return ball.at;
};

describe('gravity', () => {
    test('something falls faster and faster', () => {
        const ys = run(world({ gravity: DOWN }), 4).map((s) => ballIn(s).y);
        for (const [i, y] of [5, 5.1, 5.3, 5.6].entries())
            expect(ys[i]).toBeCloseTo(y);
    });

    test('something thrown up comes back, even from far outside', () => {
        const spec = world({ gravity: DOWN }, [], {
            at: { x: 5, y: 5 },
            velocity: { x: 0, y: -4 },
        });
        const states = run(spec, 82);
        const highest = Math.min(...states.map((s) => ballIn(s).y));
        expect(highest).toBeLessThan(-70);
        expect(ballIn(states[81]).y).toBeGreaterThan(0);
        // Then it falls out of the arena for good.
        expect(run(spec, 200)[199].entities).toHaveLength(1);
    });

    test('a movement rule that applies holds it, and lets go again', () => {
        const spec = world({
            gravity: DOWN,
            movement: [{ type: 'pointer', speed: 1 }],
        });
        const sim = createSimulation(spec);
        for (let i = 0; i < 10; i++) sim.step({ x: 20, y: 5 });
        expect(ballIn(sim.snapshot())).toEqual({ x: 20, y: 5 });
        sim.step(null);
        expect(ballIn(sim.step(null)).y).toBeCloseTo(5.1);
    });

    test('what it pulls is launched', () => {
        const spec = world({ gravity: DOWN }, [], {
            outcomes: [
                {
                    result: 'won',
                    when: {
                        type: 'count',
                        of: 'launched',
                        comparison: 'at-least',
                        value: 1,
                    },
                },
            ],
        });
        expect(createSimulation(spec).step().status).toBe('won');
    });

    test('it comes to rest on solid ground, and never sinks in', () => {
        const ground: Contact = {
            first: 'post',
            second: 'ball',
            effects: [
                { type: 'push', side: 'second' },
                { type: 'bounce', side: 'second', keep: 0 },
            ],
        };
        const states = run(world({ gravity: DOWN }, [ground]), 300);
        for (const state of states.slice(30))
            expect(ballIn(state).y).toBeCloseTo(18);
    });

    test('it also rests when it has a movement rule that finds nothing', () => {
        const pair = { first: 'post', second: 'ball' } as const;
        const spec = world(
            {
                gravity: DOWN,
                movement: [
                    { type: 'seek', target: 'post', range: 1, speed: 1 },
                ],
            },
            [
                {
                    ...pair,
                    speed: { above: 0.5 },
                    effects: [{ type: 'add', counter: 'hard', amount: 1 }],
                },
                {
                    ...pair,
                    effects: [
                        { type: 'push', side: 'second' },
                        { type: 'bounce', side: 'second', keep: 0 },
                    ],
                },
            ],
        );
        // Only the fall itself was hard.
        expect(run(spec, 300)[299].counters.hard).toBe(1);
    });

    test('an edge that bounces holds it in', () => {
        const states = run(world({ gravity: DOWN, edge: 'bounce' }), 500);
        for (const state of states)
            expect(ballIn(state).y).toBeLessThanOrEqual(39);
        expect(Math.max(...states.map((s) => ballIn(s).y))).toBeCloseTo(39);
    });
});

describe('a launch that adds', () => {
    const push = (speed: number): Launch => ({
        type: 'launch',
        side: 'first',
        speed,
        adds: true,
    });

    test('an order in every tick is an engine that runs out of fuel', () => {
        const spec = world({}, [], {
            velocity: { x: 0.5, y: 0 },
            commands: [
                {
                    id: 'thrust',
                    target: 'ball',
                    cost: { counter: 'fuel', amount: 1 },
                    effects: [push(0.2)],
                },
            ],
        });
        const sim = createSimulation(spec);
        for (let i = 0; i < 6; i++) {
            sim.order({ command: 'thrust', target: 1, aim: { x: 0, y: 1 } });
            sim.step();
        }
        expect(sim.snapshot().counters.fuel).toBe(0);
        const before = ballIn(sim.snapshot());
        const after = ballIn(sim.step());
        expect(after.x - before.x).toBeCloseTo(0.5);
        expect(after.y - before.y).toBeCloseTo(0.6);
    });

    test('around sends a side clockwise around the other, whichever it is', () => {
        const step = (side: 'first' | 'second', speed: number) => {
            const pair =
                side === 'first' ? ['ball', 'field'] : ['field', 'ball'];
            const spec = world(
                {},
                [
                    {
                        first: pair[0],
                        second: pair[1],
                        effects: [{ ...push(speed), side, around: true }],
                    },
                ],
                {
                    kinds: [
                        { id: 'ball', radius: 1 },
                        { id: 'field', radius: 15 },
                    ],
                    spawns: [
                        { kind: 'ball', tick: 0, at: { x: 25, y: 20 } },
                        { kind: 'field', tick: 0, at: { x: 20, y: 20 } },
                    ],
                },
            );
            const { x, y } = ballIn(run(spec, 3)[2]);
            return [Math.abs(Math.round((x - 25) * 10)), Math.sign(y - 20)];
        };
        // To the right of it, clockwise is down.
        expect(step('first', 0.02)).toEqual([0, 1]);
        expect(step('second', 0.02)).toEqual([0, 1]);
        expect(step('second', -0.02)).toEqual([0, -1]);
    });

    describe('way', () => {
        const wind = (effect: object): GameSpec =>
            world(
                {},
                [
                    {
                        first: 'field',
                        second: 'ball',
                        effects: [{ ...push(0.1), side: 'second', ...effect }],
                    },
                ],
                {
                    kinds: [
                        { id: 'ball', radius: 1 },
                        { id: 'field', radius: 10 },
                    ],
                    spawns: [
                        { kind: 'ball', tick: 0, at: { x: 15, y: 20 } },
                        { kind: 'field', tick: 0, at: { x: 20, y: 20 } },
                    ],
                },
            );

        test('blows the same way on either side of the middle, however long it is', () => {
            const way = (x: number, y: number) => {
                const at = ballIn(run(wind({ way: { x, y } }), 3)[2]);
                return [at.x - 15, at.y - 20];
            };
            const [x, y] = way(1, 0);
            expect(x).toBeGreaterThan(0);
            expect(y).toBe(0);
            // Away from the middle it would go left.
            expect(way(50, 0)).toEqual([x, y]);
            const [across, down] = way(3, 4);
            expect(across).toBeCloseTo(x * 0.6);
            expect(down).toBeCloseTo(x * 0.8);
        });

        test('is refused without a direction, with around and in a command', () => {
            expect(() => run(wind({ way: { x: 0, y: 0 } }), 1)).toThrow('way');
            expect(() =>
                run(wind({ way: { x: 1, y: 0 }, around: true }), 1),
            ).toThrow('way');
            const order = {
                ...wind({}),
                commands: [
                    {
                        id: 'go',
                        target: 'ball',
                        effects: [
                            {
                                type: 'launch',
                                side: 'first',
                                speed: 1,
                                way: { x: 1, y: 0 },
                            },
                        ],
                    },
                ],
            } as GameSpec;
            expect(() => run(order, 1)).toThrow('way');
        });
    });

    test.each([
        ['pushes away', 0.01, -1],
        ['pulls when it is negative', -0.01, 1],
    ])('from another thing it %s', (_, speed, way) => {
        const spec = world(
            {},
            [{ first: 'ball', second: 'field', effects: [push(speed)] }],
            {
                kinds: [
                    { id: 'ball', radius: 1 },
                    { id: 'field', radius: 15 },
                ],
                spawns: [
                    { kind: 'ball', tick: 0, at: { x: 20, y: 10 } },
                    { kind: 'field', tick: 0, at: { x: 20, y: 20 } },
                ],
            },
        );
        const states = run(spec, 11);
        // It gains the same speed in each of the ten ticks before the last.
        expect(ballIn(states[10]).y - ballIn(states[9]).y).toBeCloseTo(
            way * 0.1,
        );
    });
});

describe('a contact with a speed', () => {
    const count = (counter: string) =>
        ({ type: 'add', counter, amount: 1 }) as const;
    const stop = { type: 'bounce', side: 'second', keep: 0 } as const;
    const rules = (first: 'soft' | 'hard'): Contact[] => {
        const pair = { first: 'post', second: 'ball' } as const;
        const soft: Contact = {
            ...pair,
            speed: { atMost: 0.5 },
            effects: [stop, count('soft')],
        };
        const hard: Contact = {
            ...pair,
            speed: { above: 0.5 },
            effects: [stop, count('hard')],
        };
        return first === 'soft' ? [soft, hard] : [hard, soft];
    };
    const touch = (y: number, first: 'soft' | 'hard') => {
        const spec = world({}, rules(first), {
            velocity: { x: 0, y },
            at: { x: 20, y: 17.75 },
        });
        const { soft, hard } = run(spec, 1)[0].counters;
        return { soft, hard };
    };

    test.each(['soft', 'hard'] as const)(
        'exactly one of two rules runs, with the %s one first',
        (first) => {
            expect(touch(0.3, first)).toEqual({ soft: 1, hard: 0 });
            expect(touch(0.5, first)).toEqual({ soft: 1, hard: 0 });
            expect(touch(0.6, first)).toEqual({ soft: 0, hard: 1 });
            // So fast that it passes the post within the tick.
            expect(touch(9, first)).toEqual({ soft: 0, hard: 1 });
        },
    );

    test('two things that move together meet gently', () => {
        const spec = world({}, rules('hard'), {
            spawns: ['ball', 'post'].map((kind) => ({
                kind,
                tick: 0,
                at: { x: 20, y: 5 },
                velocity: { x: 0, y: 3 },
            })),
        });
        expect(run(spec, 1)[0].counters).toMatchObject({ soft: 1, hard: 0 });
    });
});

const touching = (speed: Contact['speed']) =>
    world({}, [{ first: 'post', second: 'ball', speed, effects: [] }]);
test.each<[string, GameSpec, string]>([
    [
        'gravity that pulls nowhere',
        world({ gravity: { x: 0, y: 0 } }),
        'kinds[0].gravity',
    ],
    [
        'gravity that is too strong',
        world({ gravity: { x: 0, y: 1001 } }),
        'kinds[0].gravity',
    ],
    ['a speed without a limit', touching({}), 'contacts[0].speed'],
    ['a speed below 0', touching({ atMost: -1 }), 'contacts[0].speed.atMost'],
    [
        'limits that leave no speed',
        touching({ above: 1, atMost: 1 }),
        'contacts[0].speed.atMost',
    ],
    [
        'a pull that replaces the speed',
        world({}, [
            {
                first: 'post',
                second: 'ball',
                effects: [{ type: 'launch', side: 'second', speed: -1 }],
            },
        ]),
        'contacts[0].effects[0].speed',
    ],
])('rejects %s', (_, spec, path) => {
    expect(() => createSimulation(spec)).toThrow(path);
});

test('it never bounces higher off the edge of the arena, and counts as launched at rest', () => {
    for (const y of [5, 11.3, 20, 37.7, 38.9]) {
        const sim = createSimulation(
            world({ gravity: { x: 0, y: 0.02 }, edge: 'bounce' }, [], {
                at: { x: 5, y },
                timers: [
                    {
                        at: 1,
                        every: 1,
                        target: 'launched',
                        effects: [{ type: 'add', counter: 'soft', amount: 1 }],
                    },
                ],
            }),
        );
        let highest = 40;
        for (let i = 0; i < 2000; i++) {
            sim.step();
            const ball = sim.snapshot().entities.find((e) => e.id === 1);
            highest = Math.min(highest, ball?.at.y ?? 0);
        }
        expect(highest).toBeGreaterThanOrEqual(y - 1e-9);
        expect(sim.snapshot().counters.soft).toBeGreaterThanOrEqual(1999);
    }
});

describe('walking under gravity', () => {
    const ground = [
        { type: 'push', side: 'first' },
        { type: 'bounce', side: 'first', keep: 0 },
    ] as const;
    /** A walker over a row of posts that rises, then falls. */
    const hill = (ball: Partial<EntityKind>, from = 5): GameSpec => {
        const top = (x: number) => 20 + Math.abs(x - 20) * 0.6;
        return world(
            { gravity: { x: 0, y: 0.02 }, ...ball },
            [{ first: 'ball', second: 'post', effects: ground }],
            {
                spawns: [
                    {
                        kind: 'ball',
                        tick: 0,
                        at: { x: from, y: top(from) - 2 },
                    },
                    { kind: 'goal', tick: 0, at: { x: 35, y: 3 } },
                    ...Array.from({ length: 77 }, (_, i) => ({
                        kind: 'post',
                        tick: 0,
                        at: { x: 1 + i / 2, y: top(1 + i / 2) },
                    })),
                ],
                kinds: [
                    { id: 'ball', radius: 1, gravity: DOWN, ...ball },
                    { id: 'post', radius: 1 },
                    { id: 'goal', radius: 1 },
                ],
            },
        );
    };
    const walks = [
        ['seek', { type: 'seek', target: 'goal', range: 60, speed: 0.1 }],
        ['patrol', { type: 'patrol', speed: 0.1 }],
    ] as const;

    test.each(walks)(
        'a %s climbs a hill and stays on it going down',
        (_, rule) => {
            const states = run(
                hill({ movement: [{ ...rule, axis: 'x' }] }),
                250,
            );
            for (const state of states.slice(20)) {
                const { x, y } = ballIn(state);
                const above = 20 + Math.abs(x - 20) * 0.6 - y;
                expect(above).toBeGreaterThan(1.5);
                expect(above).toBeLessThan(3.2);
            }
            expect(ballIn(states[249]).x).toBeGreaterThan(26);
        },
    );

    test('a flight goes on along an axis when its walk stops', () => {
        const spec = world(
            {
                gravity: { x: 0, y: 0.02 },
                movement: [
                    {
                        type: 'seek',
                        target: 'post',
                        range: 12,
                        speed: 0.3,
                        axis: 'x',
                    },
                ],
            },
            [],
            {
                at: { x: 10, y: 14 },
                spawns: [
                    { kind: 'ball', tick: 0, at: { x: 10, y: 14 } },
                    { kind: 'post', tick: 0, at: { x: 20, y: 20 } },
                ],
                timers: [
                    {
                        at: 11,
                        target: 'post',
                        effects: [{ type: 'remove', side: 'first' }],
                    },
                ],
            },
        );
        const states = run(spec, 20);
        const step = ballIn(states[19]).x - ballIn(states[18]).x;
        expect(step).toBeCloseTo(0.3);
    });

    test('seek and flee along an axis keep their row without gravity', () => {
        for (const [type, x] of [
            ['seek', 14],
            ['flee', 6],
        ] as const) {
            const states = run(
                world(
                    {
                        movement: [
                            {
                                type,
                                target: 'post',
                                range: 40,
                                speed: 1,
                                axis: 'x',
                            },
                        ],
                    },
                    [],
                    { at: { x: 10, y: 5 } },
                ),
                4,
            );
            expect(ballIn(states[3])).toEqual({ x, y: 5 });
        }
    });

    test('an axis next to a route is refused', () => {
        const movement = [
            {
                type: 'seek',
                target: 'post',
                range: 9,
                speed: 1,
                axis: 'x',
                route: true,
            },
        ] as const;
        expect(() => createSimulation(world({ movement }))).toThrow('axis');
    });
});
