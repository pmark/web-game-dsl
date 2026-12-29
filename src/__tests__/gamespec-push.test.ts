import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type {
    ContactEffect,
    EntityKind,
    GameSpec,
    Point,
    Push,
} from '../gamespec/spec';

const push = (side: Push['side'], more: Partial<Push> = {}): Push => ({
    type: 'push',
    side,
    ...more,
});

/** A 20 by 20 arena with one contact rule between `a` and `b`. */
function scene(
    effects: readonly ContactEffect[],
    a: Partial<EntityKind>,
    b: Partial<EntityKind>,
    places: readonly [string, number, number, Point?][],
    more: Partial<GameSpec> = {},
): GameSpec {
    return {
        version: 1,
        arena: { width: 20, height: 20 },
        counters: { hits: 0 },
        kinds: [
            { id: 'a', radius: 1, ...a },
            { id: 'b', radius: 1, ...b },
        ],
        spawns: places.map(([kind, x, y, velocity]) => ({
            kind,
            tick: 0,
            at: { x, y },
            ...(velocity && { velocity }),
        })),
        contacts: [{ first: 'a', second: 'b', effects }],
        outcomes: [],
        ...more,
    };
}

function run(spec: GameSpec, ticks: number, input?: Point) {
    const sim = createSimulation(spec);
    let last = sim.snapshot();
    for (let i = 0; i < ticks; i++) last = sim.step(input);
    return last;
}
const at = ({ entities }: GameSnapshot, id: number) =>
    entities.find((entity) => entity.id === id)?.at;
const gap = (one?: Point, two?: Point) =>
    one && two ? Math.hypot(one.x - two.x, one.y - two.y) : Number.NaN;

const pointer = [{ type: 'pointer', speed: 0.5 }] as const;

describe('push', () => {
    test('something that never gives way is a wall', () => {
        const spec = scene([push('first')], { movement: pointer }, {}, [
            ['a', 5, 10],
            ['b', 10, 10],
        ]);
        const end = run(spec, 40, { x: 18, y: 10 });
        expect(at(end, 1)).toEqual({ x: 8, y: 10 });
        expect(at(end, 2)).toEqual({ x: 10, y: 10 });
        // Aimed off-center, it slides around instead.
        expect(at(run(spec, 60, { x: 18, y: 11 }), 1)).toEqual({
            x: 18,
            y: 11,
        });
    });

    test('something that gives way is shoved along', () => {
        const spec = scene([push('second')], { movement: pointer }, {}, [
            ['a', 5, 10],
            ['b', 8, 10],
        ]);
        const end = run(spec, 10, { x: 9, y: 10 });
        expect(at(end, 1)).toEqual({ x: 9, y: 10 });
        expect(at(end, 2)).toEqual({ x: 11, y: 10 });
    });

    test('two shares of a half part them evenly in one tick', () => {
        const half = { share: 0.5 };
        const spec = scene(
            [push('first', half), push('second', half)],
            {},
            {},
            [
                ['a', 10, 10],
                ['b', 11, 10],
            ],
        );
        const end = run(spec, 1);
        expect(at(end, 1)).toEqual({ x: 9.5, y: 10 });
        expect(at(end, 2)).toEqual({ x: 11.5, y: 10 });
        expect(run(spec, 2).entities).toEqual(end.entities);
    });

    test('things in the same place part, the earlier one to the left', () => {
        const half = { share: 0.5 };
        const spec = scene(
            [push('first', half), push('second', half)],
            {},
            {},
            [
                ['b', 10, 10],
                ['a', 10, 10],
            ],
        );
        const end = run(
            {
                ...spec,
                contacts: [{ ...spec.contacts[0], second: 'a', first: 'b' }],
            },
            1,
        );
        expect(at(end, 1)).toEqual({ x: 9, y: 10 });
        expect(at(end, 2)).toEqual({ x: 11, y: 10 });
    });

    test('two walls that overlap do not push twice as far', () => {
        const spec = scene([push('first')], { movement: pointer }, {}, [
            ['a', 10, 7],
            ['b', 9.99, 10],
            ['b', 10.01, 10],
        ]);
        const end = run(spec, 20, { x: 10, y: 9 });
        expect(at(end, 1)?.y).toBeCloseTo(8, 2);
    });

    test('a shot knocks back what it hits, even as it is used up', () => {
        const spec = scene(
            [
                { type: 'remove', side: 'first' },
                push('second', { share: 0, distance: 2 }),
            ],
            { radius: 0.5 },
            {},
            [
                ['a', 5, 10, { x: 1, y: 0 }],
                ['b', 8, 10],
            ],
        );
        const end = run(spec, 5);
        expect(end.entities).toHaveLength(1);
        expect(at(end, 2)).toEqual({ x: 10, y: 10 });
    });

    test('a negative distance pulls, but never past the center', () => {
        const spec = scene(
            [push('second', { share: 0, distance: -0.75 })],
            { radius: 5 },
            {},
            [
                ['a', 10, 10],
                ['b', 14, 10],
            ],
        );
        expect(at(run(spec, 2), 2)).toEqual({ x: 12.5, y: 10 });
        expect(at(run(spec, 20), 2)).toEqual({ x: 10, y: 10 });
    });

    test('proximity can push once, like a blast wave', () => {
        const spec = scene([], {}, {}, [
            ['a', 10, 10],
            ['b', 13, 10],
        ]);
        const end = run(
            {
                ...spec,
                proximity: [
                    {
                        first: 'a',
                        second: 'b',
                        range: 4,
                        enter: [push('second', { distance: 0.5 })],
                    },
                ],
            },
            5,
        );
        expect(at(end, 2)).toEqual({ x: 13.5, y: 10 });
    });

    test('other rules in the tick still see where things touched', () => {
        const spec = scene([push('second')], {}, { health: 5 }, [
            ['a', 10, 10],
            ['b', 11, 10],
        ]);
        const end = run(
            {
                ...spec,
                contacts: [
                    ...spec.contacts,
                    {
                        first: 'a',
                        second: 'b',
                        effects: [
                            { type: 'damage', side: 'second', amount: 1 },
                        ],
                    },
                ],
            },
            1,
        );
        expect(end.entities[1]).toMatchObject({ health: 4, at: { x: 12 } });
    });

    test('a push stops at the edge, but leaves alone what is outside', () => {
        const wall = scene([push('second', { distance: 9 })], {}, {}, [
            ['a', 16, 10],
            ['b', 17, 10],
        ]);
        expect(at(run(wall, 1), 2)).toEqual({ x: 19, y: 10 });
        const flown = scene([push('second')], { radius: 3 }, {}, [
            ['a', 17, 10],
            ['b', 18, 10, { x: 2.5, y: 0 }],
        ]);
        expect(at(run(flown, 1), 2)).toEqual({ x: 20.5, y: 10 });
    });

    test('a push at the edge neither throws a shot out nor farther out', () => {
        const spec = scene(
            [push('second', { share: 0, distance: 10 })],
            { radius: 3 },
            {},
            [
                ['a', 17, 4],
                ['b', 19, 2, { x: 0.1, y: 0 }],
            ],
        );
        expect(at(run(spec, 1), 2)).toEqual({ x: 19.1, y: 1 });
    });

    test.each([
        [{ share: 0.25 }, 11.25],
        [{ share: 0.5 }, 11.5],
        [{}, 12],
    ])('%j gives way by that much of the overlap', (more, x) => {
        const spec = scene([push('second', more)], {}, {}, [
            ['a', 10, 10],
            ['b', 11, 10],
        ]);
        expect(at(run(spec, 1), 2)?.x).toBeCloseTo(x);
    });

    test('two full shares only part them', () => {
        const spec = scene([push('first'), push('second')], {}, {}, [
            ['a', 10, 10],
            ['b', 11, 10],
        ]);
        const end = run(spec, 1);
        expect(at(end, 1)).toEqual({ x: 9.5, y: 10 });
        expect(at(end, 2)).toEqual({ x: 11.5, y: 10 });
    });

    test('an orbit born this tick keeps its shape too', () => {
        const spec: GameSpec = {
            ...scene([], {}, {}, [
                ['gate', 10, 10],
                ['wall', 9, 10],
            ]),
            kinds: [
                { id: 'gate', radius: 1, emitter: { kind: 'b', cooldown: 1 } },
                { id: 'wall', radius: 1 },
                { id: 'b', radius: 1, carries: [{ kind: 'shield' }] },
                {
                    id: 'shield',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: 4 }],
                },
            ],
            contacts: [
                {
                    first: 'wall',
                    second: 'b',
                    effects: [push('second', { distance: 3 })],
                },
            ],
        };
        const { entities } = run(spec, 1);
        expect(entities[2].at).toEqual({ x: 14, y: 10 });
        expect(entities[3].at).toEqual({ x: 17, y: 10 });
    });

    test.each([0.5, 1.5, 3])(
        'knockback of %d never gets through a wall, even in a crowd',
        (distance) => {
            const walls = Array.from({ length: 9 }, (_, i) => i).flatMap(
                (i): [string, number, number][] => [
                    ['wall', 6 + i, 6],
                    ['wall', 6 + i, 14],
                    ['wall', 6, 6 + i],
                    ['wall', 14, 6 + i],
                ],
            );
            const spec: GameSpec = {
                ...scene([], {}, {}, [
                    ...walls,
                    ['hero', 10, 10],
                    ['bug', 8, 8],
                    ['bug', 12, 8],
                    ['bug', 8, 12],
                    ['bug', 12, 12],
                    ['bug', 10, 8],
                ]),
                kinds: [
                    { id: 'wall', radius: 0.5 },
                    {
                        id: 'hero',
                        radius: 0.38,
                        tags: ['body'],
                        movement: [{ type: 'pointer', speed: 0.4 }],
                    },
                    {
                        id: 'bug',
                        radius: 0.38,
                        tags: ['body'],
                        movement: [
                            {
                                type: 'seek',
                                target: 'hero',
                                range: 40,
                                speed: 0.15,
                            },
                        ],
                    },
                ],
                contacts: [
                    {
                        first: 'wall',
                        second: 'body',
                        effects: [push('second')],
                    },
                    {
                        first: 'bug',
                        second: 'bug',
                        effects: [
                            push('first', { share: 0.5 }),
                            push('second', { share: 0.5 }),
                        ],
                    },
                    {
                        first: 'hero',
                        second: 'bug',
                        effects: [push('second', { distance })],
                    },
                ],
            };
            const sim = createSimulation(spec);
            for (let tick = 0; tick < 3000; tick++) {
                const { entities } = sim.step({
                    x: 10 + 4 * Math.sin(tick / 9),
                    y: 10 + 4 * Math.cos(tick / 13),
                });
                for (const { kind, at: spot } of entities) {
                    if (kind === 'wall') continue;
                    for (const place of [spot.x, spot.y]) {
                        expect(place).toBeGreaterThan(6);
                        expect(place).toBeLessThan(14);
                    }
                }
            }
        },
    );

    /** A walker at (11, 10), knocked right by shots, with posts at x = 12. */
    const knock = (
        posts: readonly number[],
        shots: number,
        distance: number,
        post: Partial<Push> = {},
    ) =>
        at(
            run(
                {
                    ...scene([], {}, {}, [
                        ['walker', 11, 10],
                        ...posts.map((y): [string, number, number] => [
                            'post',
                            12,
                            y,
                        ]),
                        ...Array.from(
                            { length: shots },
                            (): [string, number, number] => ['shot', 10.2, 10],
                        ),
                    ]),
                    kinds: [
                        { id: 'walker', radius: 0.5 },
                        { id: 'post', radius: 0.5 },
                        { id: 'shot', radius: 0.4 },
                    ],
                    contacts: [
                        {
                            first: 'walker',
                            second: 'post',
                            effects: [push('first', post)],
                        },
                        {
                            first: 'shot',
                            second: 'walker',
                            effects: [
                                { type: 'remove', side: 'first' },
                                push('second', { share: 0, distance }),
                            ],
                        },
                    ],
                },
                1,
            ),
            1,
        );
    const wall = Array.from({ length: 21 }, (_, i) => 5 + i / 2);

    test.each([1, 3, 5, 20])('%d shots at once stop at a wall', (shots) => {
        expect(knock(wall, shots, 2)?.x).toBeCloseTo(11, 5);
    });

    test.each([
        [0.5, false],
        [0.9, false],
        [1.1, true],
    ])('knockback through a gap %d of its width wide: %s', (gapSize, fits) => {
        const posts = [10 - 0.5 - gapSize / 2, 10 + 0.5 + gapSize / 2];
        const x = knock(posts, 1, 5)?.x ?? Number.NaN;
        if (fits) expect(x).toBeCloseTo(16);
        else expect(x).toBeLessThan(12);
    });

    test('a wall that knocks back is still a wall', () => {
        const x = knock([10], 1, 3, { distance: 0.01 })?.x;
        expect(x).toBeLessThanOrEqual(11.0001);
    });

    test('a pull brings something solid until they touch', () => {
        const spec = scene([push('second', { distance: -3 })], {}, {}, [
            ['a', 10, 10],
            ['b', 11, 10],
        ]);
        expect(at(run(spec, 1), 2)?.x).toBeCloseTo(12);
    });

    test('what is knocked back stops at a wall only while the state has one', () => {
        const spec = scene([], { radius: 0.5 }, { radius: 0.5 }, [
            ['a', 5, 10],
            ['b', 6, 10],
            ['wall', 8, 10],
        ]);
        const end = (state: string) =>
            at(
                run(
                    {
                        ...spec,
                        kinds: [...spec.kinds, { id: 'wall', radius: 0.5 }],
                        states: ['shut', 'open'],
                        contacts: [
                            {
                                first: 'a',
                                second: 'b',
                                effects: [push('second', { distance: 4 })],
                            },
                            {
                                first: 'wall',
                                second: 'b',
                                state,
                                effects: [push('second')],
                            },
                        ],
                    },
                    1,
                ),
                2,
            )?.x;
        expect(end('shut')).toBeCloseTo(7);
        expect(end('open')).toBeCloseTo(10);
    });

    test('a push moves a launched thing without turning it', () => {
        const spec = scene([push('second')], {}, {}, [
            ['a', 10, 10],
            ['b', 10, 12.5, { x: 0, y: -1 }],
        ]);
        const sim = createSimulation(spec);
        expect(at(sim.step(), 2)).toEqual({ x: 10, y: 12 });
        expect(at(sim.step(), 2)).toEqual({ x: 10, y: 12 });
    });

    test('an orbit keeps its shape, and what circles can still push', () => {
        const spec: GameSpec = {
            ...scene([push('second')], {}, {}, [
                ['wall', 10, 10],
                ['b', 11, 10],
                ['a', 12.5, 13],
            ]),
            kinds: [
                { id: 'wall', radius: 1 },
                { id: 'a', radius: 1 },
                { id: 'b', radius: 1, carries: [{ kind: 'shield' }] },
                {
                    id: 'shield',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: 4 }],
                },
            ],
            contacts: [
                { first: 'wall', second: 'b', effects: [push('second')] },
                {
                    first: 'shield',
                    second: 'a',
                    effects: [push('second'), push('first')],
                },
            ],
        };
        const sim = createSimulation(spec);
        for (let i = 0; i < 6; i++) {
            const now = sim.step();
            const [owner, shield] = ['b', 'shield'].map(
                (kind) => now.entities.find((e) => e.kind === kind)?.at,
            );
            expect(owner).toEqual({ x: 12, y: 10 });
            expect(gap(owner, shield)).toBeCloseTo(3);
        }
        const loose = sim.snapshot().entities.find((e) => e.kind === 'a')?.at;
        expect(loose).not.toEqual({ x: 12.5, y: 13 });
    });

    test('a status can decide who gives way', () => {
        const spec = scene([], { movement: pointer }, {}, [
            ['a', 5, 10],
            ['b', 8, 10],
        ]);
        const shove = (statuses: GameSpec['spawns']) =>
            run(
                {
                    ...spec,
                    statuses: [{ id: 'frozen', tags: ['loose'] }],
                    kinds: [...spec.kinds, { id: 'ice', radius: 0.5 }],
                    spawns: [...spec.spawns, ...statuses],
                    contacts: [
                        {
                            first: 'a',
                            second: 'loose',
                            effects: [push('second')],
                        },
                        {
                            first: 'ice',
                            second: 'b',
                            effects: [
                                {
                                    type: 'apply',
                                    side: 'second',
                                    status: 'frozen',
                                },
                            ],
                        },
                    ],
                },
                20,
                { x: 9, y: 10 },
            );
        expect(at(shove([]), 2)).toEqual({ x: 8, y: 10 });
        expect(
            at(shove([{ kind: 'ice', tick: 0, at: { x: 8, y: 10 } }]), 2),
        ).toEqual({ x: 11, y: 10 });
    });

    test('something knocked into a thing by a wall does not push it through', () => {
        const spec: GameSpec = {
            ...scene([], {}, {}, [
                ...Array.from(
                    { length: 48 },
                    (_, i): [string, number, number] => [
                        'wall',
                        15,
                        0.4 + i * 0.4,
                    ],
                ),
                ['hero', 13.08, 10],
                ['bug', 14.09, 10],
                ['shot', 12.5, 10],
            ]),
            kinds: [
                { id: 'wall', radius: 0.4 },
                { id: 'hero', radius: 0.5, tags: ['body'] },
                { id: 'bug', radius: 0.5, tags: ['body'] },
                { id: 'shot', radius: 0.2 },
            ],
            contacts: [
                { first: 'wall', second: 'body', effects: [push('second')] },
                { first: 'hero', second: 'bug', effects: [push('second')] },
                {
                    first: 'shot',
                    second: 'hero',
                    effects: [
                        { type: 'remove', side: 'first' },
                        push('second', { share: 0, distance: 3 }),
                    ],
                },
            ],
        };
        const sim = createSimulation(spec);
        for (let tick = 0; tick < 30; tick++)
            for (const { kind, at: spot } of sim.step().entities)
                if (kind !== 'wall') expect(spot.x).toBeLessThan(14.5);
    });

    test.each([
        ['a corner', [11.7, 9.5, 10.7, 11], [10, 10], [9.4, 10]],
        ['a slanted gap', [12, 9.3, 12.1, 11.2], [10.7, 9.9], [10.2, 9.6]],
    ])('knockback into %s leaves nothing inside a wall', (_, w, from, shot) => {
        const posts = [
            { x: w[0], y: w[1] },
            { x: w[2], y: w[3] },
        ];
        const spec = scene([push('second')], { radius: 0.5 }, { radius: 0.5 }, [
            ['a', w[0], w[1]],
            ['a', w[2], w[3]],
            ['b', from[0], from[1]],
            ['shot', shot[0], shot[1]],
        ]);
        const end = run(
            {
                ...spec,
                kinds: [...spec.kinds, { id: 'shot', radius: 0.2 }],
                contacts: [
                    ...spec.contacts,
                    {
                        first: 'shot',
                        second: 'b',
                        effects: [
                            { type: 'remove', side: 'first' },
                            push('second', { share: 0, distance: 4 }),
                        ],
                    },
                ],
            },
            1,
        );
        for (const post of posts)
            expect(gap(at(end, 3), post)).toBeGreaterThan(1 - 1e-6);
        expect(at(end, 3)?.x).toBeLessThan(12);
    });

    /** A shot knocks `b` 10 far, up and to the right, near the right edge. */
    const thrown = (more: [string, number, number][]) => {
        const spec = scene([push('second')], { radius: 0.5 }, { radius: 0.5 }, [
            ['b', 16, 10],
            ['shot', 15.5, 9.8],
            ...more,
        ]);
        const shot = { type: 'remove', side: 'first' } as const;
        return run(
            {
                ...spec,
                kinds: [...spec.kinds, { id: 'shot', radius: 0.2 }],
                contacts: [
                    ...spec.contacts,
                    {
                        first: 'shot',
                        second: 'b',
                        effects: [
                            shot,
                            push('second', { share: 0, distance: 10 }),
                        ],
                    },
                ],
            },
            1,
        );
    };

    test('knockback flies straight to the edge, then on along it', () => {
        const end = thrown([]);
        expect(at(end, 1)?.x).toBeCloseTo(19.5);
        expect(at(end, 1)?.y).toBeCloseTo(
            10 + (10 * 0.2) / Math.hypot(0.5, 0.2),
        );
    });

    test('knockback near the edge still hits what is in its way', () => {
        const end = thrown([['a', 19, 10.9]]);
        expect(gap(at(end, 1), at(end, 3))).toBeCloseTo(1);
        expect(at(end, 1)?.x).toBeLessThan(19);
    });

    test('a shield does not stop its own carrier from being knocked', () => {
        const spec: GameSpec = {
            ...scene([], {}, {}, [
                ['knight', 10, 10],
                ['shot', 9.4, 10],
            ]),
            kinds: [
                { id: 'knight', radius: 0.5, carries: [{ kind: 'shield' }] },
                {
                    id: 'shield',
                    radius: 0.4,
                    movement: [{ type: 'orbit', distance: 1.2, period: 60 }],
                },
                { id: 'shot', radius: 0.2 },
            ],
            contacts: [
                { first: 'knight', second: 'shield', effects: [push('first')] },
                {
                    first: 'shot',
                    second: 'knight',
                    effects: [
                        { type: 'remove', side: 'first' },
                        push('second', { share: 0, distance: 3 }),
                    ],
                },
            ],
        };
        expect(at(run(spec, 1), 1)).toEqual({ x: 13, y: 10 });
    });

    test('two pulls together stop at the center too', () => {
        const spec = scene(
            [push('second', { share: 0, distance: -0.9 })],
            { radius: 3 },
            {},
            [
                ['a', 10, 10],
                ['a', 10, 10],
                ['b', 11, 10],
            ],
        );
        expect(at(run(spec, 1), 3)).toEqual({ x: 10, y: 10 });
        expect(at(run(spec, 9), 3)).toEqual({ x: 10, y: 10 });
    });

    test('a crowd spreads out around its target and settles', () => {
        const half = { share: 0.5 };
        const spec: GameSpec = {
            ...scene([], {}, {}, []),
            kinds: [
                { id: 'hero', radius: 1 },
                {
                    id: 'imp',
                    radius: 0.5,
                    movement: [
                        {
                            type: 'seek',
                            target: 'hero',
                            range: 40,
                            speed: 0.15,
                        },
                    ],
                },
            ],
            spawns: [
                { kind: 'hero', tick: 0, at: { x: 10, y: 10 } },
                ...Array.from({ length: 40 }, (_, i) => ({
                    kind: 'imp',
                    tick: 0,
                    at: { x: 1 + (i % 10) * 2, y: i < 20 ? 1 : 19 },
                })),
            ],
            contacts: [
                {
                    first: 'imp',
                    second: 'imp',
                    effects: [push('first', half), push('second', half)],
                },
                { first: 'imp', second: 'hero', effects: [push('first')] },
            ],
        };
        const sim = createSimulation(spec);
        for (let i = 0; i < 200; i++) sim.step();
        const before = sim.snapshot();
        const after = sim.step();
        const imps = after.entities.slice(1);
        let closest = Number.POSITIVE_INFINITY;
        for (const [i, one] of imps.entries())
            for (const two of imps.slice(i + 1))
                closest = Math.min(closest, gap(one.at, two.at));
        // A crowd is soft, but nobody stands inside anybody else.
        expect(closest).toBeGreaterThan(0.6);
        const moved = imps.map(({ id, at: to }) => gap(at(before, id), to));
        // They walk 0.15 a tick, so on average they are nearly at rest.
        const mean = moved.reduce((sum, far) => sum + far, 0) / moved.length;
        expect(mean).toBeLessThan(0.05);
        // The same run again, and after a reset, ends in the same places.
        sim.reset();
        for (let i = 0; i < 201; i++) sim.step();
        expect(sim.snapshot()).toEqual(after);
        expect(run(spec, 201)).toEqual(after);
    });

    test.each([
        ['share', { share: 1.5 }, 'effects[0].share'],
        ['share', { share: -1 }, 'effects[0].share'],
        ['distance', { distance: Number.NaN }, 'effects[0].distance'],
        ['distance', { distance: 1e9 }, 'effects[0].distance'],
        ['push', { share: 0 }, 'effects[0]'],
        ['field', { amount: 1 } as object, 'effects[0].amount'],
    ])('rejects a wrong %s: %j', (_, wrong, path) => {
        expect(() =>
            createSimulation(scene([push('first', wrong)], {}, {}, [])),
        ).toThrow(`contacts[0].${path}`);
    });
});

describe('a wall of circles', () => {
    /** A row of rocks along y = 10, with something to pick up behind it. */
    const row = (speed: number, contacts: GameSpec['contacts']): GameSpec => ({
        version: 1,
        arena: { width: 20, height: 20 },
        counters: { touches: 0, taken: 0 },
        kinds: [
            { id: 'rock', radius: 0.5 },
            { id: 'gem', radius: 0.35 },
            {
                id: 'hero',
                radius: 0.34,
                movement: [{ type: 'pointer', speed }],
            },
        ],
        spawns: [
            ...Array.from({ length: 20 }, (_, x) => ({
                kind: 'rock',
                tick: 0,
                at: { x: x + 0.5, y: 10 },
            })),
            { kind: 'gem', tick: 0, at: { x: 10, y: 9.2 } },
            { kind: 'hero', tick: 0, at: { x: 10, y: 15 } },
        ],
        contacts,
        outcomes: [],
    });
    const solid: GameSpec['contacts'] = [
        {
            first: 'hero',
            second: 'rock',
            effects: [
                { type: 'push', side: 'first' },
                { type: 'add', counter: 'touches', amount: 1 },
            ],
        },
        {
            first: 'hero',
            second: 'gem',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'taken', amount: 1 },
            ],
        },
    ];

    // The two radii add up to 0.84, and 0.83 is a jetting diver in Fathom.
    test.each([0.2, 0.46, 0.7, 0.83, 0.9, 1.5, 4])(
        'holds at a speed of %d, whichever way it is leaned on',
        (speed) => {
            for (let x = 0; x <= 20; x += 0.7) {
                const sim = createSimulation(row(speed, solid));
                for (let tick = 0; tick < 60; tick++)
                    sim.step({ x: tick < 30 ? x : 20 - x, y: tick % 9 });
                const { entities, counters } = sim.snapshot();
                const { at } = entities[entities.length - 1];
                expect(at.y).toBeGreaterThan(10.5);
                expect(counters.touches).toBeGreaterThan(0);
                expect(counters.taken).toBe(0);
            }
        },
    );

    test('never sticks to a rock that a long step runs into', () => {
        for (let aside = 0.05; aside < 0.4; aside += 0.001) {
            const sim = createSimulation({
                version: 1,
                arena: { width: 40, height: 40 },
                counters: {},
                kinds: [
                    { id: 'rock', radius: 0.5 },
                    {
                        id: 'hero',
                        radius: 0.5,
                        movement: [{ type: 'pointer', speed: 3 }],
                    },
                ],
                spawns: [
                    { kind: 'rock', tick: 0, at: { x: 20, y: 20 } },
                    { kind: 'hero', tick: 0, at: { x: 18.6, y: 20 - aside } },
                ],
                contacts: [
                    {
                        first: 'hero',
                        second: 'rock',
                        effects: [{ type: 'push', side: 'first' }],
                    },
                ],
                outcomes: [],
            });
            const { at } = sim.step({ x: 39, y: 20 - aside }).entities[1];
            // What is left of the step carries on along the rock.
            const until = 1.4 - Math.sqrt(1 - aside * aside);
            const slid = (3 - until) * aside;
            const from = { x: 18.6 + until, y: 20 - aside };
            expect(Math.hypot(at.x - from.x, at.y - from.y)).toBeCloseTo(slid);
        }
    });

    test('lets a slanted path slide along it', () => {
        const sim = createSimulation(row(0.83, solid));
        for (let tick = 0; tick < 30; tick++) sim.step({ x: 19, y: 9.9 });
        const { entities } = sim.snapshot();
        expect(entities[entities.length - 1].at.x).toBeGreaterThan(17);
    });
});

describe('a push with a way', () => {
    const wind = (more: Partial<Push>) =>
        scene(
            [push('second', { share: 0, distance: 0.5, ...more })],
            { radius: 9 },
            { movement: [{ type: 'pointer', speed: 0.2 }] },
            [
                ['a', 10, 10],
                ['b', 14, 6],
            ],
        );

    test('carries a steered hero along, wherever the wind comes from', () => {
        const sim = createSimulation(wind({ way: { x: -3, y: 0 } }));
        for (let tick = 0; tick < 4; tick++) sim.step({ way: { x: 0, y: 1 } });
        const { at } = sim.snapshot().entities[1];
        expect(at.x).toBeCloseTo(12);
        expect(at.y).toBeCloseTo(6.8);
    });

    test('needs a direction and a distance', () => {
        expect(() => createSimulation(wind({ way: { x: 0, y: 0 } }))).toThrow(
            'a direction',
        );
        expect(() =>
            createSimulation(
                wind({ share: 1, distance: 0, way: { x: 1, y: 0 } }),
            ),
        ).toThrow('above 0 for a push with a way');
    });
});
