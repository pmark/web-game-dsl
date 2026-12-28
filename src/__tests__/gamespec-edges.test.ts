import { createSimulation } from '../gamespec/simulation';
import type { EntityKind, GameSpec, Point } from '../gamespec/spec';
import { parseGameSpec } from '../gamespec/spec';
import { traceTicks } from '../gamespec/trace';

/** Behavior that line coverage counts as tested, but that could break unnoticed. */

const base = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { hits: 0 },
    contacts: [],
    outcomes: [],
} satisfies Omit<GameSpec, 'kinds' | 'spawns'>;

const place = (kind: string, x: number, y = 10, velocity?: Point) => ({
    kind,
    tick: 0,
    at: { x, y },
    ...(velocity && { velocity }),
});
const trace = (spec: GameSpec, ticks: number) =>
    traceTicks(createSimulation(spec), Array(ticks).fill(undefined));

/** Where the first entity of `kind` is after each tick. */
function path(spec: GameSpec, kind: string, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => {
        const found = sim.step().entities.find((e) => e.kind === kind);
        return found && [found.at.x, found.at.y];
    });
}

/** A gem that gives the hero touching it a status, then disappears. */
const gem = { id: 'gem', radius: 1 };
const pickUp = {
    first: 'hero',
    second: 'gem',
    effects: [
        { type: 'apply', side: 'first', status: 'power' },
        { type: 'remove', side: 'second' },
    ],
} as const;

describe('movement', () => {
    test.each([
        ['x', 1, [8, 9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3]],
        ['x', -1, [6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7]],
        ['y', 1, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 18, 17]],
        ['y', -1, [6, 5, 4, 3, 2, 1, 2, 3]],
    ] as const)(
        'patrol on %s at speed %d keeps going after it turns, by the wall of its own axis',
        (axis, speed, expected) => {
            const spec: GameSpec = {
                ...base,
                arena: { width: 10, height: 20 },
                kinds: [
                    {
                        id: 'guard',
                        radius: 1,
                        movement: [{ type: 'patrol', axis, speed }],
                    },
                ],
                spawns: [
                    axis === 'x' ? place('guard', 7, 5) : place('guard', 5, 7),
                ],
            };
            const index = axis === 'x' ? 0 : 1;
            expect(
                path(spec, 'guard', expected.length).map((at) => at?.[index]),
            ).toEqual(expected);
        },
    );

    test('a patrol granted again starts in its own direction, not the last one', () => {
        const spec: GameSpec = {
            ...base,
            arena: { width: 10, height: 20 },
            statuses: [
                {
                    id: 'power',
                    duration: 3,
                    movement: [{ type: 'patrol', axis: 'x', speed: 1 }],
                },
            ],
            kinds: [{ id: 'hero', radius: 1 }, gem],
            spawns: [
                place('hero', 8),
                place('gem', 8),
                { ...place('gem', 7), tick: 7 },
            ],
            contacts: [pickUp],
        };
        expect(path(spec, 'hero', 9).map((at) => at?.[0])).toEqual([
            8, 9, 8, 7, 7, 7, 7, 8, 9,
        ]);
    });

    test('something exactly on top of its threat flees along positive x', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'finch',
                    radius: 1,
                    movement: [
                        { type: 'flee', target: 'hawk', range: 3, speed: 2 },
                    ],
                },
                { id: 'hawk', radius: 1 },
            ],
            spawns: [place('finch', 10), place('hawk', 10)],
        };
        expect(path(spec, 'finch', 1)).toEqual([[12, 10]]);
    });

    test('chasing a shot that left the arena stops at the wall', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'dog',
                    radius: 1,
                    movement: [
                        { type: 'seek', target: 'ball', range: 99, speed: 5 },
                    ],
                },
                { id: 'ball', radius: 1 },
            ],
            spawns: [place('dog', 15), place('ball', 18, 10, { x: 5, y: 0 })],
        };
        expect(path(spec, 'dog', 3)).toEqual([
            [18, 10],
            [19, 10],
            [19, 10],
        ]);
    });

    test('a companion wider than its owner is born inside the arena', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'hero', radius: 1, carries: [{ kind: 'bear' }] },
                { id: 'bear', radius: 4 },
            ],
            spawns: [place('hero', 1, 19)],
        };
        const bear = createSimulation(spec).snapshot().entities[1];
        expect(bear.at).toEqual({ x: 4, y: 16 });
    });

    test('slowing halves flee and follow, just as it halves seek', () => {
        const slowed = (kind: Partial<EntityKind>): GameSpec => ({
            ...base,
            statuses: [{ id: 'power', speed: 0.5 }],
            kinds: [
                { id: 'hero', radius: 1, ...kind },
                gem,
                { id: 'hawk', radius: 1, movement: [] },
                {
                    id: 'ship',
                    radius: 1,
                    movement: [{ type: 'patrol', axis: 'x', speed: 4 }],
                    carries: [{ kind: 'hero' }],
                },
            ],
            spawns: [],
            contacts: [pickUp],
        });
        const flee: GameSpec = {
            ...slowed({
                movement: [
                    { type: 'flee', target: 'hawk', range: 99, speed: 2 },
                ],
            }),
            spawns: [place('hero', 8), place('gem', 10), place('hawk', 5)],
        };
        expect(path(flee, 'hero', 3).map((at) => at?.[0])).toEqual([
            10, 11, 12,
        ]);

        const follow: GameSpec = {
            ...slowed({
                movement: [{ type: 'follow', distance: 1, speed: 2 }],
            }),
            spawns: [place('ship', 5), place('gem', 5)],
        };
        // Rules read positions from before the move, so it sets off a tick late.
        expect(path(follow, 'hero', 3).map((at) => at?.[0])).toEqual([5, 6, 7]);
    });

    test('a pointer that is not a number is refused and changes nothing', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    movement: [{ type: 'pointer', speed: 1 }],
                },
            ],
            spawns: [place('hero', 10)],
        });
        const before = sim.snapshot();
        for (const input of [
            { x: Number.NaN, y: 1 },
            { x: 1, y: Number.POSITIVE_INFINITY },
        ])
            expect(() => sim.step(input)).toThrow('Pointer coordinates');
        expect(sim.snapshot()).toEqual(before);
        expect(sim.step().entities).toEqual(before.entities);
    });
});

describe('effects', () => {
    test.each([
        ['x', 1],
        ['x', -1],
        ['y', 1],
        ['y', -1],
    ] as const)('bounce on %s works when heading %d', (axis, way) => {
        const along = (amount: number): Point =>
            axis === 'x' ? { x: amount, y: 0 } : { x: 0, y: amount };
        const at = along(way * 4);
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'ball', radius: 1 },
                { id: 'wall', radius: 1 },
            ],
            spawns: [
                place('ball', 10, 10, along(way)),
                place('wall', 10 + at.x, 10 + at.y),
            ],
            contacts: [
                {
                    first: 'ball',
                    second: 'wall',
                    effects: [{ type: 'bounce', side: 'first', axis }],
                },
            ],
        };
        const index = axis === 'x' ? 0 : 1;
        expect(
            path(spec, 'ball', 5).map((point) => (point?.[index] ?? 0) - 10),
        ).toEqual([1, 2, 1, 0, -1].map((step) => step * way + 0));
    });

    test('a contact gated by a state does nothing in the others', () => {
        const spec: GameSpec = {
            ...base,
            states: ['shut', 'open'],
            kinds: [
                { id: 'hero', radius: 1 },
                { id: 'door', radius: 1 },
            ],
            spawns: [place('hero', 10), place('door', 10)],
            contacts: [
                {
                    first: 'hero',
                    second: 'door',
                    state: 'open',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
            transitions: [{ to: 'open', when: { type: 'tick', atLeast: 3 } }],
        };
        expect(trace(spec, 5)).toEqual([
            '3: state shut→open',
            '4: hits 0→1',
            '5: hits 1→2',
        ]);
    });

    test('spawning from a side with health leaves its health alone', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'hero', radius: 1, health: 3 },
                { id: 'vent', radius: 1, lifetime: 2 },
                { id: 'puff', radius: 1 },
            ],
            spawns: [place('hero', 10), place('vent', 10)],
            contacts: [
                {
                    first: 'vent',
                    second: 'hero',
                    effects: [{ type: 'spawn', side: 'second', kind: 'puff' }],
                },
            ],
        };
        expect(trace(spec, 2)).toEqual(['1: +puff#3', '2: -vent#2']);
    });

    test('each spawn effect adds exactly one to the chain', () => {
        const spec: GameSpec = {
            ...base,
            limits: { chain: 3 },
            kinds: [
                { id: 'cell', radius: 1, lifetime: 2 },
                { id: 'dish', radius: 1 },
            ],
            spawns: [place('dish', 10), place('cell', 10)],
            contacts: [
                {
                    first: 'cell',
                    second: 'dish',
                    effects: [{ type: 'spawn', side: 'first', kind: 'cell' }],
                },
            ],
        };
        expect(trace(spec, 7)).toEqual([
            '1: +cell#3',
            '2: +cell#4, -cell#2',
            '3: +cell#5, -cell#3',
            '4: -cell#4',
            '5: -cell#5',
        ]);
    });
});

describe('statuses', () => {
    test.each([1, 2, 3])(
        'damage counts from tick %d, when the status began',
        (began) => {
            const spec: GameSpec = {
                ...base,
                statuses: [{ id: 'power', damage: { amount: 1, every: 3 } }],
                kinds: [{ id: 'hero', radius: 1, health: 9 }, gem],
                spawns: [
                    place('hero', 10),
                    { ...place('gem', 10), tick: began },
                ],
                contacts: [pickUp],
            };
            expect(trace(spec, began + 6)).toEqual([
                `${began}: hero#1 +power`,
                `${began + 3}: hero#1 hp 9→8`,
                `${began + 6}: hero#1 hp 8→7`,
            ]);
        },
    );

    test('an entity defeated on the tick its status runs out still leaves its drops', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [
                {
                    id: 'power',
                    duration: 2,
                    damage: { amount: 1, every: 2 },
                    drops: [{ on: 'defeat', kind: 'soot' }],
                },
            ],
            kinds: [
                { id: 'hero', radius: 1, health: 1 },
                gem,
                { id: 'soot', radius: 1 },
            ],
            spawns: [place('hero', 10), place('gem', 10)],
            contacts: [pickUp],
        };
        expect(trace(spec, 3)).toEqual([
            '1: hero#1 +power, -gem#2',
            '3: +soot#3, -hero#1',
        ]);
    });

    test('a status given in an entity’s last tick grants nothing', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [{ id: 'power', carries: [{ kind: 'orb' }] }],
            kinds: [
                { id: 'hero', radius: 1 },
                gem,
                {
                    id: 'orb',
                    radius: 1,
                    drops: [{ on: 'remove', kind: 'dust' }],
                },
                { id: 'dust', radius: 1 },
            ],
            spawns: [place('hero', 10), place('gem', 10)],
            contacts: [
                {
                    ...pickUp,
                    effects: [
                        ...pickUp.effects,
                        { type: 'remove', side: 'first' },
                    ],
                },
            ],
        };
        expect(trace(spec, 2)).toEqual(['1: -hero#1, -gem#2']);
    });
});

describe('links', () => {
    test('a carried entity defeated in the same tick as its owner leaves its defeat drops', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'ship',
                    radius: 1,
                    health: 1,
                    tags: ['hull'],
                    carries: [{ kind: 'crew' }],
                },
                {
                    id: 'crew',
                    radius: 1,
                    health: 1,
                    tags: ['hull'],
                    drops: [
                        { on: 'defeat', kind: 'bones' },
                        { on: 'remove', kind: 'boat' },
                    ],
                },
                { id: 'bones', radius: 1 },
                { id: 'boat', radius: 1 },
                { id: 'reef', radius: 1 },
            ],
            spawns: [place('ship', 10), place('reef', 10)],
            contacts: [
                {
                    first: 'reef',
                    second: 'hull',
                    effects: [{ type: 'damage', side: 'second', amount: 1 }],
                },
            ],
        };
        expect(trace(spec, 1)).toEqual(['1: +bones#4, -ship#1, -crew#2']);
    });

    test('what an expiring owner carries still acts in that tick, then leaves', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'ship',
                    radius: 1,
                    lifetime: 2,
                    carries: [{ kind: 'gun' }],
                },
                {
                    id: 'gun',
                    radius: 1,
                    emitter: { kind: 'shot', cooldown: 2 },
                },
                { id: 'shot', radius: 0.5 },
                { id: 'rock', radius: 1 },
            ],
            spawns: [place('ship', 10), { ...place('rock', 10), tick: 2 }],
            contacts: [
                {
                    first: 'gun',
                    second: 'rock',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        };
        expect(trace(spec, 4)).toEqual([
            '2: +rock#3, +shot#4, -ship#1, -gun#2, hits 0→1',
        ]);
    });

    test('what a newborn carries does not count as another birth in the chain', () => {
        const spec: GameSpec = {
            ...base,
            limits: { chain: 1 },
            kinds: [
                {
                    id: 'egg',
                    radius: 1,
                    lifetime: 1,
                    drops: [{ on: 'expire', kind: 'chick' }],
                },
                { id: 'chick', radius: 1, carries: [{ kind: 'hat' }] },
                { id: 'hat', radius: 0.5 },
            ],
            spawns: [place('egg', 10)],
        };
        expect(trace(spec, 1)).toEqual(['1: +chick#2, +hat#3, -egg#1']);
    });

    test('replacements fit their gaps after the first orbiter was lost', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    carries: [{ kind: 'orb', count: 3, return: 2 }],
                },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 4, period: 12 }],
                },
                { id: 'mine', radius: 0.5 },
            ],
            // On the first orb's spot after one tick.
            spawns: [
                place('hero', 10),
                place(
                    'mine',
                    10 + 4 * Math.cos(Math.PI / 6),
                    10 + 4 * Math.sin(Math.PI / 6),
                ),
            ],
            contacts: [
                {
                    first: 'mine',
                    second: 'orb',
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'remove', side: 'second' },
                    ],
                },
            ],
        };
        const sim = createSimulation(spec);
        for (let i = 0; i < 6; i++) sim.step();
        const orbs = sim.snapshot().entities.filter((e) => e.kind === 'orb');
        expect(orbs.map(({ id }) => id)).toEqual([3, 4, 6]);
        // Three points evenly spaced on a circle are all equally far apart.
        for (const [a, b] of [
            [0, 1],
            [1, 2],
            [2, 0],
        ])
            expect(
                Math.hypot(
                    orbs[a].at.x - orbs[b].at.x,
                    orbs[a].at.y - orbs[b].at.y,
                ),
            ).toBeCloseTo(4 * Math.sqrt(3));
    });
});

describe('validation', () => {
    const valid = {
        ...base,
        kinds: [{ id: 'hero', radius: 1 }],
        spawns: [place('hero', 10)],
    };
    const hero = (fields: object) => ({
        ...valid,
        kinds: [{ id: 'hero', radius: 1, ...fields }],
    });
    const spawnAt = (x: number, y: number) => ({
        ...valid,
        spawns: [place('hero', x, y)],
    });
    const status = (fields: object) => ({
        ...valid,
        statuses: [{ id: 'slow', ...fields }],
    });
    const orbiting = (rule: object, count = 1) => ({
        ...valid,
        kinds: [
            { id: 'hero', radius: 1, carries: [{ kind: 'orb', count }] },
            {
                id: 'orb',
                radius: 1,
                movement: [{ type: 'orbit', distance: 1, period: 9, ...rule }],
            },
        ],
    });

    test.each([
        ['spawns touching the left and top walls', spawnAt(1, 1)],
        ['spawns touching the right and bottom walls', spawnAt(19, 19)],
        ['a status that stops movement', status({ speed: 0 })],
        ['a status at top speed', status({ speed: 10 })],
        ['the widest orbit', orbiting({ distance: 1_000_000 })],
        ['the fastest orbit', orbiting({ period: 1 })],
        ['the fastest orbit the other way', orbiting({ period: -1 })],
        ['the most carried', orbiting({}, 100)],
        ['data without a prototype', Object.assign(Object.create(null), valid)],
    ])('accepts %s', (_, spec) => {
        expect(() => createSimulation(spec)).not.toThrow();
    });

    test.each([
        ['nothing', null, 'spec'],
        ['a class instance', new Date(), 'spec'],
        ['a list as a record', { ...valid, counters: [] }, 'counters'],
        ['a record as a list', { ...valid, spawns: {} }, 'spawns'],
        [
            'a getter',
            {
                ...valid,
                get arena() {
                    return base.arena;
                },
            },
            'spec',
        ],
        ['a symbol key', { ...valid, [Symbol('x')]: 1 }, 'spec'],
        ['a list with a hole', { ...valid, spawns: Array(1) }, 'spawns'],
        [
            'a list with a named entry',
            { ...valid, spawns: Object.assign([], { extra: 1 }) },
            'spawns',
        ],
        [
            'a list with a getter',
            {
                ...valid,
                spawns: Object.defineProperty([], 0, {
                    get: () => place('hero', 10),
                    enumerable: true,
                }),
            },
            'spawns[0]',
        ],
        ['a blank name', hero({ id: ' ' }), 'kinds[0].id'],
        ['a name that is a number', hero({ id: 7 }), 'kinds[0].id'],
        [
            'a radius that fills the arena',
            hero({ radius: 10 }),
            'kinds[0].radius',
        ],
        [
            'a patrol that never moves',
            hero({ movement: [{ type: 'patrol', axis: 'x', speed: 0 }] }),
            'kinds[0].movement[0].speed',
        ],
        ['a spawn past the left wall', spawnAt(0.9, 10), 'spawns[0].at'],
        ['a spawn past the right wall', spawnAt(19.1, 10), 'spawns[0].at'],
        ['a spawn past the top wall', spawnAt(10, 0.9), 'spawns[0].at'],
        ['a spawn past the bottom wall', spawnAt(10, 19.1), 'spawns[0].at'],
        [
            'a spawn of an unknown kind',
            { ...valid, spawns: [place('ghost', 10)] },
            'spawns[0].kind',
        ],
        [
            'a status faster than 10',
            status({ speed: 10.1 }),
            'statuses[0].speed',
        ],
        ['a status below 0', status({ speed: -0.1 }), 'statuses[0].speed'],
        [
            'an orbit too wide',
            orbiting({ distance: 1_000_001 }),
            'kinds[1].movement[0].distance',
        ],
        [
            'an orbit too fast',
            orbiting({ period: 0.9 }),
            'kinds[1].movement[0].period',
        ],
        ['too many carried', orbiting({}, 101), 'kinds[0].carries[0].count'],
        [
            'a guard with no owner',
            hero({
                movement: [
                    {
                        type: 'seek',
                        target: 'hero',
                        range: 1,
                        speed: 1,
                        around: 'owner',
                    },
                ],
            }),
            'kinds[0].movement[0]',
        ],
        [
            'an effect with a field from another',
            {
                ...valid,
                contacts: [
                    {
                        first: 'hero',
                        second: 'hero',
                        effects: [{ type: 'remove', side: 'first', amount: 1 }],
                    },
                ],
            },
            'contacts[0].effects[0].amount',
        ],
        [
            'a transition that waits for a state',
            {
                ...valid,
                states: ['a', 'b'],
                transitions: [{ to: 'b', when: { type: 'state', state: 'a' } }],
            },
            'transitions[0].when.type',
        ],
    ])('rejects %s and says where', (_, spec, where) => {
        expect(() => parseGameSpec(spec)).toThrow(
            `Invalid GameSpec at ${where}:`,
        );
    });

    test('rejects an arena too large to measure', () => {
        expect(() =>
            parseGameSpec({ ...valid, arena: { width: 2 ** 53, height: 20 } }),
        ).toThrow('Invalid GameSpec at arena');
    });
});

describe('a stick', () => {
    const steered = (rule: object = {}, more: Partial<GameSpec> = {}) =>
        createSimulation({
            version: 1,
            arena: { width: 20, height: 20 },
            counters: {},
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    movement: [{ type: 'pointer', speed: 1, ...rule }],
                },
            ],
            spawns: [{ kind: 'hero', tick: 0, at: { x: 10, y: 18.5 } }],
            contacts: [],
            outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 99 } }],
            ...more,
        } as GameSpec);
    const at = (sim: ReturnType<typeof steered>, x: number, y: number) =>
        sim.step({ way: { x, y } }).entities[0].at;

    test('moves at a part of the speed, slides along an edge, and rests', () => {
        const sim = steered();
        expect(at(sim, 0.5, 0)).toEqual({ x: 10.5, y: 18.5 });
        // The way down is blocked after half a unit, and the way along isn't.
        expect(at(sim, 0.6, 0.8)).toEqual({ x: 11.1, y: 19 });
        expect(at(sim, 0.6, 0.8).x).toBeCloseTo(11.7);
        expect(at(sim, 0, 0).x).toBeCloseTo(11.7);
        // Never faster than the rule says, and it goes on until told otherwise.
        expect(at(sim, -5, 0).x).toBeCloseTo(10.7);
        expect(sim.step().entities[0].at.x).toBeCloseTo(9.7);
        expect(() => at(sim, Number.NaN, 0)).toThrow(TypeError);
    });

    test('keeps to an axis, and goes over the seam of a world that loops', () => {
        expect(at(steered({ axis: 'x' }), 0.6, -0.8)).toEqual({
            x: 10.6,
            y: 18.5,
        });
        const round = steered(
            {},
            {
                arena: { width: 20, height: 20, loops: 'hero' },
                spawns: [{ kind: 'hero', tick: 0, at: { x: 19.5, y: 10 } }],
            },
        );
        expect(at(round, 1, 0).x).toBe(20.5);
    });
});
