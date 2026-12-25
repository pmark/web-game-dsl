import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type {
    ContactEffect,
    EntityKind,
    GameSpec,
    Point,
} from '../gamespec/spec';

const still = {
    type: 'count',
    of: 'launched',
    comparison: 'at-most',
    value: 0,
} as const;

/** A 40 by 20 table with balls, posts and one rule between each pair. */
function table(
    spawns: readonly [string, number, number, Point?][],
    more: Partial<GameSpec> = {},
    ball: Partial<EntityKind> = {},
): GameSpec {
    const half = { share: 0.5 };
    return {
        version: 1,
        arena: { width: 40, height: 20 },
        counters: { shots: 0 },
        kinds: [
            { id: 'ball', radius: 1, edge: 'bounce', ...ball },
            { id: 'post', radius: 1 },
        ],
        spawns: spawns.map(([kind, x, y, velocity]) => ({
            kind,
            tick: 0,
            at: { x, y },
            ...(velocity && { velocity }),
        })),
        contacts: [
            {
                first: 'post',
                second: 'ball',
                effects: [{ type: 'bounce', side: 'second' }],
            },
            {
                first: 'ball',
                second: 'ball',
                effects: [
                    { type: 'bounce', side: 'first', ...half },
                    { type: 'bounce', side: 'second', ...half },
                ],
            },
        ],
        commands: [
            {
                id: 'flick',
                target: 'ball',
                effects: [
                    { type: 'launch', side: 'first', speed: 2 },
                    { type: 'add', counter: 'shots', amount: 1 },
                ],
            },
        ],
        outcomes: [],
        ...more,
    };
}

function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    let last = sim.snapshot();
    for (let i = 0; i < ticks; i++) last = sim.step();
    return last;
}
const at = ({ entities }: GameSnapshot, id: number) =>
    entities.find((entity) => entity.id === id)?.at ?? {
        x: Number.NaN,
        y: Number.NaN,
    };
/** How far each one moves in the tick after `ticks`. */
function speeds(spec: GameSpec, ticks: number) {
    const before = run(spec, ticks);
    const after = run(spec, ticks + 1);
    return after.entities.map(({ id }) => ({
        x: at(after, id).x - at(before, id).x,
        y: at(after, id).y - at(before, id).y,
    }));
}

describe('launch', () => {
    test('an order aims it, and a longer aim is no stronger', () => {
        const shoot = (aim: Point) => {
            const sim = createSimulation(table([['ball', 10, 10]]));
            sim.order({ command: 'flick', target: 1, aim });
            sim.step();
            return at(sim.step(), 1);
        };
        expect(shoot({ x: 0.5, y: 0 })).toEqual({ x: 11, y: 10 });
        expect(shoot({ x: 0, y: -1 })).toEqual({ x: 10, y: 8 });
        expect(shoot({ x: 30, y: 40 }).x).toBeCloseTo(11.2);
        expect(shoot({ x: 30, y: 40 }).y).toBeCloseTo(11.6);
    });

    test('without an aim the order does nothing and costs nothing', () => {
        const sim = createSimulation(table([['ball', 10, 10]]));
        const order = { command: 'flick', target: 1 };
        expect(sim.can(order)).toBe(false);
        expect(sim.can({ ...order, aim: { x: 0, y: 0 } })).toBe(false);
        expect(sim.can({ ...order, aim: { x: 0, y: 0.1 } })).toBe(true);
        sim.order(order);
        sim.step();
        const last = sim.step();
        expect(last.counters.shots).toBe(0);
        expect(at(last, 1)).toEqual({ x: 10, y: 10 });
        expect(() =>
            sim.order({ ...order, aim: { x: Number.NaN, y: 0 } }),
        ).toThrow('aim');
    });

    test('between two things it goes straight away from the other', () => {
        const bumper: ContactEffect = {
            type: 'launch',
            side: 'second',
            speed: 1.5,
        };
        const spec = table(
            [
                ['post', 10, 10],
                ['ball', 13, 10, { x: -0.5, y: 0 }],
            ],
            {
                contacts: [
                    { first: 'post', second: 'ball', effects: [bumper] },
                ],
            },
        );
        // It touches on tick 2 and leaves faster than it came.
        expect(speeds(spec, 3)[1]).toEqual({ x: 1.5, y: 0 });
    });
});

describe('friction and edge', () => {
    test('friction takes the same speed each tick, down to a full stop', () => {
        const spec = table(
            [['ball', 10, 10, { x: 1, y: 0 }]],
            {},
            { friction: 0.25 },
        );
        const places = [1, 2, 3, 4, 5].map((tick) => at(run(spec, tick), 1).x);
        expect(places).toEqual([11, 11.75, 12.25, 12.5, 12.5]);
    });

    test('rounding never keeps a stopped ball launched', () => {
        const spec = table(
            [['ball', 10, 10, { x: 0.3, y: 0 }]],
            { outcomes: [{ result: 'won', when: still }] },
            { friction: 0.03 },
        );
        expect(run(spec, 20).tick).toBe(10);
    });

    test('a surface multiplies the friction of what rolls over it', () => {
        const onto = (friction?: number) => {
            const spec = table(
                [
                    ['post', 10, 10],
                    ['ball', 9, 10, { x: 1, y: 0 }],
                ],
                {
                    statuses: [{ id: 'patch', duration: 1, friction }],
                    kinds: [
                        {
                            id: 'ball',
                            radius: 1,
                            edge: 'bounce',
                            friction: 0.1,
                        },
                        { id: 'post', radius: 3 },
                    ],
                    contacts: [
                        {
                            first: 'post',
                            second: 'ball',
                            effects: [
                                {
                                    type: 'apply',
                                    side: 'second',
                                    status: 'patch',
                                },
                            ],
                        },
                    ],
                },
            );
            const [, now] = speeds(spec, 3);
            return now.x;
        };
        // It touches on tick 1, so the friction of ticks 2 and 3 changes.
        expect(onto()).toBeCloseTo(0.7);
        expect(onto(3)).toBeCloseTo(0.3);
        expect(onto(0.1)).toBeCloseTo(0.88);
    });

    test('an edge turns it back, and a corner turns it twice', () => {
        const flat = table([['ball', 37.5, 10, { x: 1, y: 0 }]]);
        expect(at(run(flat, 2), 1).x).toBe(39);
        expect(at(run(flat, 3), 1).x).toBe(38);
        const corner = table([['ball', 38, 18, { x: 1, y: 1 }]]);
        expect(at(run(corner, 3), 1)).toEqual({ x: 37, y: 17 });
    });

    test('the launched tag tells when everything lies still', () => {
        const spec = table(
            [['ball', 10, 10]],
            {
                states: ['aim', 'roll'],
                commands: [
                    {
                        id: 'flick',
                        target: 'ball',
                        state: 'aim',
                        effects: [{ type: 'launch', side: 'first', speed: 1 }],
                    },
                ],
                transitions: [
                    {
                        from: 'aim',
                        to: 'roll',
                        when: { ...still, comparison: 'at-least', value: 1 },
                    },
                    { from: 'roll', to: 'aim', when: still },
                ],
            },
            { friction: 0.25 },
        );
        const sim = createSimulation(spec);
        const flick = { command: 'flick', target: 1, aim: { x: 1, y: 0 } };
        sim.order(flick);
        const states = [1, 2, 3, 4, 5].map(() => sim.step().state);
        expect(states).toEqual(['roll', 'roll', 'roll', 'roll', 'aim']);
        expect(sim.can(flick)).toBe(true);
    });
});

describe('bounce off a round shape', () => {
    test('head-on it comes straight back, and off-center it glances', () => {
        const straight = table([
            ['ball', 5, 10, { x: 1, y: 0 }],
            ['post', 10, 10],
        ]);
        expect(speeds(straight, 6)[0]).toEqual({ x: -1, y: 0 });
        const glance = table([
            ['ball', 5, 10, { x: 0.7, y: 0 }],
            // They meet with the post at 45 degrees below.
            ['post', 10, 10 + Math.SQRT2],
        ]);
        const [after] = speeds(glance, 8);
        expect(after.x).toBeCloseTo(0);
        expect(after.y).toBeCloseTo(-0.7);
    });

    test.each([0.3, 0.9, 1.7, 5])(
        'at a speed of %d the angle is where they first touched',
        (speed) => {
            const spec = table([
                ['ball', 5, 10, { x: speed, y: 0 }],
                ['post', 15, 10 + Math.SQRT2],
            ]);
            const [after] = speeds(spec, Math.ceil(8.6 / speed));
            expect(after.x).toBeCloseTo(0, 5);
            expect(after.y).toBeCloseTo(-speed, 5);
        },
    );

    test('equal shares trade speed, so a ball stops and the next one goes', () => {
        const spec = table([
            ['ball', 5, 10, { x: 1, y: 0 }],
            ['ball', 10, 10],
            ['ball', 15, 10],
        ]);
        const after = speeds(spec, 9);
        expect(after[0].x).toBeCloseTo(0);
        expect(after[1].x).toBeCloseTo(0);
        expect(after[2].x).toBeCloseTo(1);
    });

    test.each([
        [1, -1],
        [0.5, -0.5],
        [0, 0],
    ])('keep %d leaves %d of the speed', (keep, x) => {
        const spec = table(
            [
                ['ball', 5, 10, { x: 1, y: 0 }],
                ['post', 10, 10],
            ],
            {
                contacts: [
                    {
                        first: 'post',
                        second: 'ball',
                        effects: [{ type: 'bounce', side: 'second', keep }],
                    },
                ],
            },
        );
        expect(speeds(spec, 6)[0].x).toBeCloseTo(x);
    });

    test('a steered thing hits like a bat and is not thrown back', () => {
        const spec = table([['ball', 10, 10]], {
            kinds: [
                { id: 'ball', radius: 1, edge: 'bounce' },
                {
                    id: 'post',
                    radius: 1,
                    movement: [{ type: 'pointer', speed: 0.5 }],
                },
            ],
            spawns: [
                { kind: 'post', tick: 0, at: { x: 6, y: 10 } },
                { kind: 'ball', tick: 0, at: { x: 10, y: 10 } },
            ],
            contacts: [
                {
                    first: 'post',
                    second: 'ball',
                    effects: [
                        { type: 'bounce', side: 'first', share: 0.5 },
                        { type: 'bounce', side: 'second' },
                    ],
                },
            ],
        });
        const sim = createSimulation(spec);
        for (let i = 0; i < 6; i++) sim.step({ x: 20, y: 10 });
        sim.step(null);
        const before = sim.step();
        const after = sim.step();
        expect(at(after, 1)).toEqual(at(before, 1));
        expect(at(after, 2).x - at(before, 2).x).toBeGreaterThan(0.5);
    });

    test('a busy table never gains speed, and everything ends up still', () => {
        const spec = table(
            [
                ['ball', 5, 10.2, { x: 3, y: 0 }],
                ...[0, 1, 2, 3].flatMap((row) =>
                    Array.from(
                        { length: row + 1 },
                        (_, i): [string, number, number] => [
                            'ball',
                            20 + row * 1.8,
                            10 - row * 1.05 + i * 2.1,
                        ],
                    ),
                ),
                ['post', 34, 6],
                ['post', 12, 15],
            ],
            {},
            { friction: 0.03 },
        );
        const sim = createSimulation(spec);
        let before = sim.snapshot();
        let most = Number.POSITIVE_INFINITY;
        for (let tick = 0; tick < 400; tick++) {
            const now = sim.step();
            const energy = now.entities.reduce((sum, { id }) => {
                const x = at(now, id).x - at(before, id).x;
                const y = at(now, id).y - at(before, id).y;
                return sum + x * x + y * y;
            }, 0);
            // A tick cut short by a bounce can look slower than the next one.
            expect(energy).toBeLessThanOrEqual(9 + 1e-9);
            most = energy;
            before = now;
        }
        expect(most).toBe(0);
        for (const { at: spot } of before.entities) {
            expect(spot.x).toBeGreaterThanOrEqual(1);
            expect(spot.x).toBeLessThanOrEqual(39);
        }
    });
});

describe('hits that are easy to lose', () => {
    test('a ball by the edge is hit, though the edge turns the other back', () => {
        const spec = table([
            ['ball', 35.7, 11.5, { x: 1.7, y: 0 }],
            ['ball', 39, 10],
        ]);
        const [, after] = speeds(spec, 4);
        expect(after.y).toBeLessThan(-0.5);
    });

    test.each([
        ['with a push', 3.5, [{ type: 'push', side: 'second' } as const], 1],
        ['softly, with a push', 2.5, [{ type: 'push', side: 'second' }], 0.8],
        ['softly', 3.5, [], 0.3],
        ['next to the edge', 5.5, [], 1],
    ] satisfies [string, number, ContactEffect[], number][])(
        'a fast ball bounces back from a post: %s',
        (_, speed, more, keep) => {
            const spec = table(
                [
                    ['ball', 20.4, 10, { x: speed, y: 0 }],
                    ['post', 36.5, 10],
                ],
                {
                    contacts: [
                        {
                            first: 'post',
                            second: 'ball',
                            effects: [
                                ...more,
                                { type: 'bounce', side: 'second', keep },
                            ],
                        },
                    ],
                },
            );
            const sim = createSimulation(spec);
            for (let tick = 0; tick < 200; tick++)
                expect(at(sim.step(), 1).x).toBeLessThan(36.5);
        },
    );

    test('friction ends even a rattle between two posts', () => {
        const spec = table(
            [
                ['post', 10, 10],
                ['post', 14.3, 10],
                ['ball', 12, 10, { x: 0.4, y: 0 }],
            ],
            { outcomes: [{ result: 'won', when: still }] },
            { friction: 0.5 },
        );
        expect(run(spec, 10).status).toBe('won');
        for (let gap = 0; gap <= 0.1; gap += 0.01)
            for (let speed = 0.1; speed < 2; speed += 0.17)
                expect(
                    run(
                        table(
                            [
                                ['post', 10, 10],
                                ['post', 14 + gap, 10],
                                [
                                    'ball',
                                    12 + gap / 2,
                                    10,
                                    { x: speed, y: 0.01 },
                                ],
                            ],
                            { outcomes: [{ result: 'won', when: still }] },
                            { friction: 0.04 },
                        ),
                        400,
                    ).status,
                ).toBe('won');
    });

    test('a huge aim counts as 1, and a tiny one as none', () => {
        const sim = createSimulation(table([['ball', 10, 10]]));
        const order = { command: 'flick', target: 1 };
        expect(sim.can({ ...order, aim: { x: 1e-12, y: 0 } })).toBe(false);
        sim.order({ ...order, aim: { x: 1e200, y: 0 } });
        sim.step();
        expect(at(sim.step(), 1)).toEqual({ x: 12, y: 10 });
    });

    test('an order to launch something in an orbit costs nothing', () => {
        const spec = table([['post', 20, 10]], {
            kinds: [
                {
                    id: 'ball',
                    radius: 1,
                    movement: [{ type: 'orbit', distance: 4, period: 16 }],
                },
                { id: 'post', radius: 1, carries: [{ kind: 'ball' }] },
            ],
        });
        const sim = createSimulation(spec);
        sim.step();
        const aim = { x: 1, y: 0 };
        expect(sim.can({ command: 'flick', target: 2, aim })).toBe(false);
    });
});

test.each<[string, GameSpec, string]>([
    [
        'friction without an edge',
        table([], {}, { friction: 1, edge: undefined }),
        'kinds[0].edge',
    ],
    [
        'a timer that launches, because nothing aims it',
        table([], {
            timers: [
                {
                    at: 1,
                    target: 'ball',
                    effects: [{ type: 'launch', side: 'first', speed: 1 }],
                },
            ],
        }),
        'timers[0].effects[0].type',
    ],
    ...[0, 0.001, 101].map((friction): [string, GameSpec, string] => [
        `a status with a friction of ${friction}`,
        table([], { statuses: [{ id: 'ice', friction }] }),
        'statuses[0].friction',
    ]),
    ['a tag the engine uses', table([], {}, { tags: ['launched'] }), 'tags[0]'],
    ...(
        [
            { type: 'bounce', side: 'first', axis: 'x', keep: 0.5 },
            { type: 'bounce', side: 'first', share: 2 },
            { type: 'launch', side: 'first', speed: 0 },
        ] as const
    ).map((effect): [string, GameSpec, string] => [
        JSON.stringify(effect),
        table([], {
            contacts: [{ first: 'post', second: 'ball', effects: [effect] }],
        }),
        'contacts[0].effects[0].',
    ]),
])('rejects %s', (_, spec, path) => {
    expect(() => createSimulation(spec)).toThrow(path);
});
