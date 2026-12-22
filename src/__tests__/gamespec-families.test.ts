import {
    chainReactionExample,
    collectionExample,
    courierExample,
    defenseExample,
    kitchenSinkExample,
    kitchenSinkPlayPath,
    playPathInputs,
} from '../gamespec/examples.js';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation.js';
import type { GameSpec, Point } from '../gamespec/spec.js';
import { traceTicks } from '../gamespec/trace.js';

const base = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: {},
    kinds: [],
    spawns: [],
    contacts: [],
    outcomes: [],
} as const satisfies GameSpec;

type Sim = ReturnType<typeof createSimulation>;

const run = (sim: Sim, ticks: number, input?: Point | null) =>
    Array.from({ length: ticks }, (_, index) =>
        sim.step(index === 0 ? input : undefined),
    );

const at = (state: GameSnapshot, id: number) =>
    state.entities.find((entity) => entity.id === id)?.at;

const hold = (point: Point, ticks: number) => [
    point,
    ...Array.from({ length: ticks - 1 }, () => undefined),
];

/** Replays from reset and from a fresh simulation, expecting identical states. */
function expectReplay(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    const start = sim.snapshot();
    const states = run(sim, ticks);
    expect(sim.reset()).toEqual(start);
    expect(run(sim, ticks)).toEqual(states);
    expect(run(createSimulation(spec), ticks)).toEqual(states);
    return states;
}

describe('movement and steering', () => {
    test('flee applies before patrol only while the threat is in range', () => {
        const spec = {
            ...base,
            kinds: [
                { id: 'hawk', radius: 1 },
                {
                    id: 'finch',
                    radius: 1,
                    movement: [
                        { type: 'flee', target: 'hawk', range: 3, speed: 2 },
                        { type: 'patrol', axis: 'x', speed: 1 },
                    ],
                },
            ],
            spawns: [
                { kind: 'hawk', tick: 0, at: { x: 9, y: 9 } },
                { kind: 'finch', tick: 0, at: { x: 7, y: 12 } },
            ],
        } as const satisfies GameSpec;
        const states = expectReplay(spec, 4);
        expect(states.map((state) => at(state, 2))).toEqual([
            { x: 8, y: 12 }, // Hawk at distance sqrt(13): patrol.
            { x: 9, y: 12 }, // Distance sqrt(10): patrol.
            { x: 9, y: 14 }, // Distance 3 is inclusive: flee straight down.
            { x: 10, y: 14 }, // Distance 5: patrol resumes along x.
        ]);
    });

    test('every steering rule stays inside the arena', () => {
        const spec = {
            ...base,
            arena: { width: 12, height: 8 },
            kinds: [
                {
                    id: 'cursor',
                    radius: 1,
                    movement: [{ type: 'pointer', speed: 5 }],
                },
                {
                    id: 'runner',
                    radius: 1.5,
                    movement: [
                        { type: 'flee', target: 'cursor', range: 30, speed: 4 },
                    ],
                },
                {
                    id: 'chaser',
                    radius: 1,
                    movement: [
                        { type: 'seek', target: 'cursor', range: 30, speed: 7 },
                    ],
                },
                {
                    id: 'guard',
                    radius: 2,
                    movement: [{ type: 'patrol', axis: 'x', speed: 5 }],
                },
            ],
            spawns: [
                { kind: 'cursor', tick: 0, at: { x: 6, y: 4 } },
                { kind: 'runner', tick: 0, at: { x: 9, y: 4 } },
                { kind: 'chaser', tick: 0, at: { x: 2, y: 2 } },
                { kind: 'guard', tick: 0, at: { x: 6, y: 4 } },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        const inputs = [{ x: -50, y: 40 }, { x: 60, y: -9 }, undefined];
        for (let tick = 0; tick < 30; tick++) {
            const state = sim.step(inputs[tick % 3]);
            for (const { at, radius } of state.entities) {
                expect(at.x).toBeGreaterThanOrEqual(radius);
                expect(at.x).toBeLessThanOrEqual(12 - radius);
                expect(at.y).toBeGreaterThanOrEqual(radius);
                expect(at.y).toBeLessThanOrEqual(8 - radius);
            }
        }
    });

    test('v1 aimed flight is not clamped at the arena edge', () => {
        // Existing v1 fields only: this must match the merged baseline.
        const spec = {
            ...base,
            arena: { width: 10, height: 10 },
            counters: { hits: 0 },
            kinds: [
                {
                    id: 'tower',
                    radius: 1,
                    emitter: {
                        kind: 'bolt',
                        cooldown: 1,
                        aim: { target: 'mark', range: 5, speed: 4 },
                    },
                },
                { id: 'bolt', radius: 0.5 },
                { id: 'mark', radius: 0.5 },
            ],
            spawns: [
                { kind: 'tower', tick: 0, at: { x: 8, y: 5 } },
                { kind: 'mark', tick: 0, at: { x: 9.5, y: 5 } },
            ],
            contacts: [
                {
                    first: 'bolt',
                    second: 'mark',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
            outcomes: [
                {
                    result: 'won',
                    when: {
                        type: 'counter',
                        counter: 'hits',
                        comparison: 'at-least',
                        value: 1,
                    },
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        expect(sim.step()).toMatchObject({
            status: 'running',
            counters: { hits: 0 },
        });
        const two = sim.step();
        // The first bolt flies from x=8 to x=12, past the edge and the mark, as in v1.
        expect(at(two, 3)).toEqual({ x: 12, y: 5 });
        expect(two).toMatchObject({ status: 'running', counters: { hits: 0 } });
    });

    const tie = {
        ...base,
        kinds: [
            { id: 'post', radius: 1 },
            {
                id: 'scout',
                radius: 1,
                movement: [
                    { type: 'seek', target: 'post', range: 9, speed: 1 },
                ],
            },
        ],
        spawns: [
            { kind: 'scout', tick: 0, at: { x: 10, y: 10 } },
            { kind: 'post', tick: 0, at: { x: 2, y: 10 } }, // Farther, in range.
            { kind: 'post', tick: 0, at: { x: 10, y: 14 } }, // Tied nearest.
            { kind: 'post', tick: 0, at: { x: 14, y: 10 } }, // Tied nearest.
            { kind: 'post', tick: 0, at: { x: 19, y: 19 } }, // Out of range.
        ],
    } as const satisfies GameSpec;

    test('nearest stays the default and breaks distance ties by spawn order', () => {
        const states = expectReplay(tie, 2);
        expect(states.map((state) => at(state, 1))).toEqual([
            { x: 10, y: 11 }, // Post 3 spawned before post 4.
            { x: 10, y: 12 },
        ]);
        const explicit = createSimulation({
            ...tie,
            kinds: [
                tie.kinds[0],
                {
                    ...tie.kinds[1],
                    movement: [
                        { ...tie.kinds[1].movement[0], select: 'nearest' },
                    ],
                },
            ],
        });
        expect(run(explicit, 2)).toEqual(states);
    });

    test('first selects the earliest eligible spawn, skipping out-of-range and removed targets', () => {
        const first = {
            ...tie,
            kinds: [
                tie.kinds[0],
                {
                    ...tie.kinds[1],
                    movement: [
                        { ...tie.kinds[1].movement[0], select: 'first' },
                    ],
                },
                { id: 'sweeper', radius: 1 },
            ],
            spawns: [
                tie.spawns[0],
                tie.spawns[4], // Earliest post, but out of range.
                ...tie.spawns.slice(1, 4),
                { kind: 'sweeper', tick: 2, at: { x: 2, y: 10 } },
            ],
            contacts: [
                {
                    first: 'sweeper',
                    second: 'post',
                    effects: [{ type: 'remove', side: 'second' }],
                },
            ],
        } as const satisfies GameSpec;
        const states = expectReplay(first, 3);
        expect(states.map((state) => at(state, 1))).toEqual([
            { x: 9, y: 10 }, // Post 3 at x=2 is the first eligible spawn.
            { x: 8, y: 10 },
            // Post 3 was swept on tick 2; post 4 at (10, 14) is next.
            { x: 8 + 1 / Math.sqrt(5), y: 10 + 2 / Math.sqrt(5) },
        ]);
    });

    test('aimed emitters honor the first policy', () => {
        const spec = {
            ...base,
            counters: { far: 0, near: 0 },
            kinds: [
                {
                    id: 'tower',
                    radius: 1,
                    emitter: {
                        kind: 'bolt',
                        cooldown: 1,
                        aim: {
                            target: 'raider',
                            range: 12,
                            speed: 2,
                            select: 'first',
                        },
                    },
                },
                { id: 'bolt', radius: 0.5, lifetime: 6 },
                { id: 'raider', radius: 1 },
            ],
            spawns: [
                { kind: 'tower', tick: 0, at: { x: 2, y: 10 } },
                { kind: 'raider', tick: 0, at: { x: 12, y: 10 } },
                { kind: 'raider', tick: 0, at: { x: 2, y: 4 } },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        sim.step();
        expect(at(sim.step(), 4)).toEqual({ x: 4, y: 10 }); // Toward raider 2.
        const nearest = createSimulation({
            ...spec,
            kinds: spec.kinds.map((kind) =>
                kind.id === 'tower'
                    ? {
                          ...kind,
                          emitter: {
                              ...kind.emitter,
                              aim: { ...kind.emitter.aim, select: 'nearest' },
                          },
                      }
                    : kind,
            ),
        });
        nearest.step();
        expect(at(nearest.step(), 4)).toEqual({ x: 2, y: 8 }); // Toward raider 3.
    });
});

describe('contact and proximity', () => {
    const walk = {
        ...base,
        counters: { enters: 0, leaves: 0, touches: 0 },
        kinds: [
            { id: 'walker', radius: 0.5 },
            { id: 'lamp', radius: 0.5 },
        ],
        spawns: [
            {
                kind: 'walker',
                tick: 0,
                at: { x: 2, y: 10 },
                velocity: { x: 1, y: 0 },
            },
            { kind: 'lamp', tick: 0, at: { x: 8, y: 10 } },
        ],
        contacts: [
            {
                first: 'walker',
                second: 'lamp',
                effects: [{ type: 'add', counter: 'touches', amount: 1 }],
            },
        ],
        proximity: [
            {
                first: 'walker',
                second: 'lamp',
                range: 3,
                enter: [{ type: 'add', counter: 'enters', amount: 1 }],
                leave: [{ type: 'add', counter: 'leaves', amount: 1 }],
            },
        ],
    } as const satisfies GameSpec;

    test('outside, boundary, inside and outside emit one enter and one leave', () => {
        const sim = createSimulation(walk);
        expect(traceTicks(sim, Array(11).fill(undefined))).toEqual([
            '3: enters 0→1', // Distance 3 is on the inclusive boundary.
            '5: touches 0→1', // Distance 1 touches; contacts still repeat.
            '6: touches 1→2',
            '7: touches 2→3',
            '10: leaves 0→1', // Distance 4 is outside.
        ]);
        expect(sim.snapshot().counters).toEqual({
            enters: 1,
            leaves: 1,
            touches: 3,
        });
        expectReplay(walk, 11);
    });

    test('same-kind proximity pairs once and visits pairs in spawn order', () => {
        const bees = {
            ...base,
            counters: { pairs: 0 },
            kinds: [{ id: 'bee', radius: 0.5 }],
            spawns: [
                { kind: 'bee', tick: 0, at: { x: 5, y: 5 } },
                { kind: 'bee', tick: 1, at: { x: 6, y: 5 } },
                { kind: 'bee', tick: 1, at: { x: 5, y: 6 } },
            ],
            proximity: [
                {
                    first: 'bee',
                    second: 'bee',
                    range: 2,
                    enter: [{ type: 'add', counter: 'pairs', amount: 1 }],
                },
            ],
        } as const satisfies GameSpec;
        // Three bees form three unordered pairs, each entering once.
        const states = expectReplay(bees, 3);
        expect(states.map(({ counters }) => counters.pairs)).toEqual([3, 3, 3]);

        // Removing the pair's first bee on enter exposes the visit order:
        // (1,2) removes 1, then (2,3) removes 2, leaving bee 3.
        const culling = {
            ...bees,
            proximity: [
                {
                    ...bees.proximity[0],
                    enter: [
                        ...bees.proximity[0].enter,
                        { type: 'remove', side: 'first' },
                    ],
                },
            ],
        } as const satisfies GameSpec;
        const [state] = expectReplay(culling, 1);
        expect(state.counters.pairs).toBe(2);
        expect(state.entities.map(({ id }) => id)).toEqual([3]);
    });

    test('removal drops tracked pairs without a leave, and reset re-arms enter', () => {
        const spec = {
            ...walk,
            kinds: [...walk.kinds, { id: 'snuffer', radius: 0.5 }],
            spawns: [
                ...walk.spawns,
                { kind: 'snuffer', tick: 4, at: { x: 8, y: 10 } },
            ],
            contacts: [
                {
                    first: 'snuffer',
                    second: 'lamp',
                    effects: [{ type: 'remove', side: 'second' }],
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        const trace = () => traceTicks(sim, Array(11).fill(undefined));
        const first = trace();
        expect(first).toEqual([
            '3: enters 0→1',
            '4: +snuffer#3, -lamp#2', // Removed while inside: no leave.
        ]);
        sim.reset();
        expect(trace()).toEqual(first); // Fresh IDs enter again after reset.
    });
});

describe('effects', () => {
    test('health clamps healing, applies effects in order, and removes once', () => {
        const spec = {
            ...base,
            counters: { hits: 0 },
            kinds: [
                { id: 'hero', radius: 1, health: 5 },
                { id: 'thorn', radius: 1 },
                { id: 'salve', radius: 1 },
                { id: 'imp', radius: 1, health: 1 },
                { id: 'dart', radius: 0.5 },
            ],
            spawns: [
                { kind: 'hero', tick: 0, at: { x: 4, y: 4 } },
                { kind: 'thorn', tick: 1, at: { x: 4, y: 5 } },
                { kind: 'salve', tick: 2, at: { x: 5, y: 4 } },
                { kind: 'imp', tick: 3, at: { x: 15, y: 15 } },
                { kind: 'dart', tick: 3, at: { x: 15, y: 15 } },
                { kind: 'dart', tick: 3, at: { x: 15, y: 15 } },
            ],
            contacts: [
                {
                    first: 'hero',
                    second: 'thorn',
                    effects: [
                        { type: 'damage', side: 'first', amount: 2 },
                        { type: 'remove', side: 'second' },
                    ],
                },
                {
                    first: 'hero',
                    second: 'salve',
                    effects: [
                        { type: 'heal', side: 'first', amount: 3 },
                        { type: 'remove', side: 'second' },
                    ],
                },
                {
                    first: 'dart',
                    second: 'imp',
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'damage', side: 'second', amount: 1 },
                        { type: 'damage', side: 'second', amount: 1 },
                        { type: 'add', counter: 'hits', amount: 1 },
                    ],
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        expect(sim.snapshot().entities[0]).toMatchObject({ health: 5 });
        // Thorn, salve, imp and dart 5 are born and removed within one tick,
        // so no snapshot (or trace line) ever lists them.
        expect(traceTicks(sim, Array(4).fill(undefined))).toEqual([
            '1: hero#1 hp 5→3',
            '2: hero#1 hp 3→5', // 3 + 3 clamps to 5.
            // The lethal contact removes the imp once; dart 6 never hits it.
            '3: +dart#6, hits 0→1',
        ]);
        expect(sim.snapshot().entities.map(({ id }) => id)).toEqual([1, 6]);
        expect(sim.snapshot().entities[1]).not.toHaveProperty('health');
        expectReplay(spec, 4);

        const reversed = createSimulation({
            ...spec,
            contacts: [
                {
                    ...spec.contacts[1],
                    second: 'thorn',
                    effects: [
                        { type: 'heal', side: 'first', amount: 3 },
                        { type: 'damage', side: 'first', amount: 2 },
                    ],
                },
            ],
        });
        // Heal first clamps at full health, then damage applies.
        expect(reversed.step().entities[0]).toMatchObject({ health: 3 });
    });

    test('bounce reflects incoming velocity once during persistent overlap', () => {
        const spec = {
            ...base,
            kinds: [
                { id: 'ball', radius: 1 },
                { id: 'wall', radius: 3 },
            ],
            spawns: [
                {
                    kind: 'ball',
                    tick: 0,
                    at: { x: 8, y: 10 }, // Born overlapping, moving inward.
                    velocity: { x: 1, y: 0.5 },
                },
                { kind: 'wall', tick: 0, at: { x: 10, y: 10 } },
            ],
            contacts: [
                {
                    first: 'ball',
                    second: 'wall',
                    effects: [{ type: 'bounce', side: 'first', axis: 'x' }],
                },
            ],
        } as const satisfies GameSpec;
        const states = expectReplay(spec, 5);
        expect(states.map((state) => at(state, 1))).toEqual([
            { x: 9, y: 10.5 }, // Incoming overlap: reflect x only.
            { x: 8, y: 11 }, // Still overlapping, moving away: no toggle.
            { x: 7, y: 11.5 }, // Still overlapping: no toggle.
            { x: 6, y: 12 },
            { x: 5, y: 12.5 },
        ]);
    });

    test('damage and heal require a kind with health', () => {
        expect(() =>
            createSimulation({
                ...base,
                kinds: [{ id: 'rock', radius: 1 }],
                contacts: [
                    {
                        first: 'rock',
                        second: 'rock',
                        effects: [{ type: 'heal', side: 'first', amount: 1 }],
                    },
                ],
            }),
        ).toThrow('Invalid GameSpec at contacts[0].effects[0].side:');
    });
});

describe('timers, cooldowns, spawning and expiry', () => {
    test('one-shot and repeating timers fire on schedule and replay after reset', () => {
        const spec = {
            ...base,
            counters: { once: 0, pulse: 0 },
            timers: [
                {
                    at: 3,
                    effects: [{ type: 'add', counter: 'once', amount: 1 }],
                },
                {
                    at: 2,
                    every: 3,
                    effects: [{ type: 'add', counter: 'pulse', amount: 1 }],
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        const trace = traceTicks(sim, Array(9).fill(undefined));
        expect(trace).toEqual([
            '2: pulse 0→1',
            '3: once 0→1',
            '5: pulse 1→2',
            '8: pulse 2→3',
        ]);
        sim.reset();
        expect(traceTicks(sim, Array(9).fill(undefined))).toEqual(trace);
    });

    test('an aimed emitter holds its cooldown until a target is in range', () => {
        const spec = {
            ...base,
            kinds: [
                {
                    id: 'turret',
                    radius: 1,
                    emitter: {
                        kind: 'shot',
                        cooldown: 2,
                        aim: { target: 'mark', range: 6, speed: 1 },
                    },
                },
                { id: 'shot', radius: 0.5, lifetime: 1 },
                {
                    id: 'mark',
                    radius: 1,
                    movement: [{ type: 'patrol', axis: 'x', speed: -2 }],
                },
            ],
            spawns: [
                { kind: 'turret', tick: 0, at: { x: 2, y: 2 } },
                { kind: 'mark', tick: 0, at: { x: 16, y: 2 } },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        expect(traceTicks(sim, Array(9).fill(undefined))).toEqual([
            // Ready at tick 2, but the mark reaches x=8 (range 6) on tick 4.
            '4: +shot#3',
            '5: -shot#3',
            '6: +shot#4', // Next shot one cooldown after firing.
            '7: -shot#4',
            '8: +shot#5',
            '9: -shot#5',
        ]);
        expectReplay(spec, 9);
    });

    test('a tick places births, moves, expires, emits, then resolves contacts', () => {
        const spec = {
            ...base,
            counters: { hit: 0, struck: 0 },
            kinds: [
                {
                    id: 'drone',
                    radius: 1,
                    lifetime: 2,
                    movement: [{ type: 'patrol', axis: 'x', speed: 1 }],
                    emitter: { kind: 'spark', cooldown: 2 },
                },
                { id: 'spark', radius: 1 },
                { id: 'pad', radius: 1 },
            ],
            spawns: [
                { kind: 'drone', tick: 0, at: { x: 2, y: 2 } },
                { kind: 'pad', tick: 0, at: { x: 6, y: 2 } },
                { kind: 'drone', tick: 1, at: { x: 10, y: 10 } },
                { kind: 'pad', tick: 1, at: { x: 12, y: 10 } },
            ],
            contacts: [
                {
                    first: 'drone',
                    second: 'pad',
                    effects: [{ type: 'add', counter: 'hit', amount: 1 }],
                },
                {
                    first: 'spark',
                    second: 'pad',
                    effects: [{ type: 'add', counter: 'struck', amount: 1 }],
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        const one = sim.step();
        // The tick-1 drone was born, then moved, then touched its pad.
        expect(at(one, 3)).toEqual({ x: 11, y: 10 });
        expect(one.counters).toEqual({ hit: 1, struck: 0 });
        const two = sim.step();
        // Drone 1 reaches its pad and its emission tick as it expires: no hit, no spark.
        expect(two.entities.map(({ kind }) => kind)).toEqual([
            'pad',
            'drone',
            'pad',
        ]);
        expect(two.counters).toEqual({ hit: 2, struck: 0 });
        const three = sim.step();
        // Drone 3 expires at tick 3, the same tick it would emit.
        expect(three.entities.map(({ kind }) => kind)).toEqual(['pad', 'pad']);
        expect(three.counters).toEqual({ hit: 2, struck: 0 });
    });
});

describe('drops', () => {
    const kinds = [
        {
            id: 'crate',
            radius: 1,
            health: 1,
            lifetime: 3,
            drops: [
                { on: 'defeat', kind: 'loot' },
                { on: 'expire', kind: 'dust' },
                { on: 'remove', kind: 'ghost' },
            ],
        },
        { id: 'loot', radius: 1 },
        { id: 'dust', radius: 1 },
        { id: 'ghost', radius: 1 },
        { id: 'spike', radius: 1 },
        { id: 'hook', radius: 1 },
    ] as const satisfies GameSpec['kinds'];
    const damage = { type: 'damage', side: 'second', amount: 1 } as const;
    const remove = { type: 'remove', side: 'second' } as const;

    test('each cause of removal places only its own drops', () => {
        const spec = {
            ...base,
            kinds,
            spawns: [
                { kind: 'crate', tick: 0, at: { x: 2, y: 2 } },
                { kind: 'crate', tick: 0, at: { x: 10, y: 2 } },
                { kind: 'crate', tick: 0, at: { x: 18, y: 2 } },
                { kind: 'spike', tick: 1, at: { x: 2, y: 2 } },
                { kind: 'hook', tick: 2, at: { x: 10, y: 2 } },
            ],
            contacts: [
                { first: 'spike', second: 'crate', effects: [damage] },
                { first: 'hook', second: 'crate', effects: [remove] },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        expect(traceTicks(sim, Array(4).fill(undefined))).toEqual([
            '1: +spike#4, +loot#5, -crate#1',
            '2: +hook#6, +ghost#7, -crate#2',
            '3: +dust#8, -crate#3',
        ]);
        expect(at(sim.snapshot(), 5)).toEqual({ x: 2, y: 2 });
        expectReplay(spec, 4);
    });

    test('the first cause in a tick decides the drops, and they are placed once', () => {
        for (const [effects, drop] of [
            [[damage, remove, damage], 'loot'],
            [[remove, damage], 'ghost'],
        ] as const) {
            const sim = createSimulation({
                ...base,
                kinds,
                spawns: [
                    { kind: 'crate', tick: 0, at: { x: 2, y: 2 } },
                    { kind: 'spike', tick: 0, at: { x: 2, y: 2 } },
                    { kind: 'spike', tick: 0, at: { x: 2, y: 2 } },
                ],
                contacts: [{ first: 'spike', second: 'crate', effects }],
            });
            expect(sim.step().entities.map(({ kind }) => kind)).toEqual([
                'spike',
                'spike',
                drop,
            ]);
        }
    });

    test('drops apply offset and velocity, start inside the arena, and act from the next tick', () => {
        const spec = {
            ...base,
            counters: { touches: 0 },
            kinds: [
                {
                    id: 'pod',
                    radius: 1,
                    lifetime: 1,
                    drops: [
                        {
                            on: 'expire',
                            kind: 'seed',
                            offset: { x: 2, y: -1 },
                            velocity: { x: 1, y: 0 },
                        },
                        {
                            on: 'expire',
                            kind: 'seed',
                            offset: { x: -30, y: 0 },
                        },
                    ],
                },
                { id: 'seed', radius: 1 },
                { id: 'pad', radius: 1 },
            ],
            spawns: [
                { kind: 'pod', tick: 0, at: { x: 5, y: 5 } },
                { kind: 'pad', tick: 0, at: { x: 7, y: 4 } },
            ],
            contacts: [
                {
                    first: 'seed',
                    second: 'pad',
                    effects: [{ type: 'add', counter: 'touches', amount: 1 }],
                },
            ],
        } as const satisfies GameSpec;
        const [one, two] = expectReplay(spec, 2);
        expect(at(one, 3)).toEqual({ x: 7, y: 4 });
        expect(at(one, 4)).toEqual({ x: 1, y: 5 });
        expect(one.counters.touches).toBe(0); // Overlapping, but just born.
        expect(at(two, 3)).toEqual({ x: 8, y: 4 });
        expect(two.counters.touches).toBe(1);
    });

    test('a cycle of drops advances one generation per tick', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                {
                    id: 'spark',
                    radius: 1,
                    lifetime: 1,
                    drops: [{ on: 'expire', kind: 'spark' }],
                },
            ],
            spawns: [{ kind: 'spark', tick: 0, at: { x: 5, y: 5 } }],
        });
        expect(traceTicks(sim, Array(3).fill(undefined))).toEqual([
            '1: +spark#2, -spark#1',
            '2: +spark#3, -spark#2',
            '3: +spark#4, -spark#3',
        ]);
    });

    test('drops need a declared kind and a cause that can happen', () => {
        const parse = (drop: unknown, fields = {}) =>
            createSimulation({
                ...base,
                kinds: [{ id: 'rock', radius: 1, drops: [drop], ...fields }],
            });
        const path = 'Invalid GameSpec at kinds[0].drops[0]';
        expect(() => parse({ on: 'remove', kind: 'dust' })).toThrow(
            `${path}.kind:`,
        );
        for (const on of ['defeat', 'expire', 'vanish'])
            expect(() => parse({ on, kind: 'rock' })).toThrow(`${path}.on:`);
        expect(() =>
            parse({ on: 'remove', kind: 'rock', offset: { x: 1 } }),
        ).toThrow(`${path}.offset.y:`);
        expect(() => parse({ on: 'remove', kind: 'rock', odds: 1 })).toThrow(
            `${path}.odds:`,
        );
        expect(() =>
            parse({ on: 'defeat', kind: 'rock' }, { health: 1 }),
        ).not.toThrow();
        expect(() =>
            parse({ on: 'expire', kind: 'rock' }, { lifetime: 1 }),
        ).not.toThrow();
    });
});

describe('counters, state and transitions', () => {
    const machine = {
        ...base,
        counters: { score: 0 },
        states: ['idle', 'alert', 'chase', 'calm'],
        kinds: [
            { id: 'eye', radius: 1 },
            { id: 'gem', radius: 1 },
        ],
        spawns: [
            { kind: 'eye', tick: 0, at: { x: 5, y: 5 } },
            { kind: 'gem', tick: 2, at: { x: 5, y: 5 } },
            { kind: 'gem', tick: 3, at: { x: 5, y: 5 } },
        ],
        contacts: [
            {
                first: 'eye',
                second: 'gem',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 1 },
                ],
            },
        ],
        transitions: [
            {
                from: 'idle',
                to: 'alert',
                when: {
                    type: 'counter',
                    counter: 'score',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            {
                from: 'idle',
                to: 'calm',
                when: { type: 'tick', atLeast: 1 },
            },
            {
                from: 'alert',
                to: 'chase',
                when: {
                    type: 'counter',
                    counter: 'score',
                    comparison: 'at-least',
                    value: 1,
                },
            },
        ],
    } as const satisfies GameSpec;

    test('the first matching transition wins and at most one fires per tick', () => {
        const sim = createSimulation({
            ...machine,
            transitions: machine.transitions
                .slice(0, 1)
                .concat(machine.transitions.slice(2)),
        });
        expect(sim.snapshot().state).toBe('idle');
        expect(traceTicks(sim, Array(4).fill(undefined))).toEqual([
            // Each gem is born and collected within one tick.
            '2: score 0→1, state idle→alert',
            '3: score 1→2, state alert→chase', // No chaining on tick 2.
        ]);
        const competing = createSimulation(machine);
        // Both idle transitions match by tick 2; spec order picks alert, but
        // on tick 1 only the tick condition holds.
        expect(competing.step().state).toBe('calm');
        const reordered = createSimulation({
            ...machine,
            transitions: [machine.transitions[1], machine.transitions[0]],
        });
        expect(run(reordered, 2).map(({ state }) => state)).toEqual([
            'calm',
            'calm',
        ]);
        const tied = createSimulation({
            ...machine,
            transitions: [
                machine.transitions[0],
                {
                    ...machine.transitions[1],
                    when: { type: 'tick', atLeast: 2 },
                },
            ],
        });
        expect(run(tied, 2).map(({ state }) => state)).toEqual([
            'idle',
            'alert', // Both match on tick 2; the earlier rule wins.
        ]);
        expectReplay(machine, 4);
    });

    test('effects resolve before transitions, which resolve before outcomes, then stay terminal', () => {
        const spec = {
            ...machine,
            counters: { score: 0, beat: 0 },
            contacts: [
                { ...machine.contacts[0], state: 'idle' },
                {
                    first: 'eye',
                    second: 'gem',
                    state: 'alert',
                    effects: [{ type: 'add', counter: 'score', amount: 10 }],
                },
            ],
            timers: [
                {
                    at: 1,
                    every: 1,
                    effects: [{ type: 'add', counter: 'beat', amount: 1 }],
                },
            ],
            transitions: [machine.transitions[0]],
            outcomes: [
                { result: 'won', when: { type: 'state', state: 'alert' } },
                {
                    result: 'lost',
                    when: {
                        type: 'counter',
                        counter: 'score',
                        comparison: 'at-least',
                        value: 1,
                    },
                },
            ],
        } as const satisfies GameSpec;
        const sim = createSimulation(spec);
        const states = run(sim, 2);
        // The idle-gated contact scores, the transition enters alert, and the
        // state outcome listed first wins over the counter outcome.
        expect(states[1]).toMatchObject({
            tick: 2,
            status: 'won',
            state: 'alert',
            counters: { score: 1, beat: 2 },
        });
        expect(states[1].entities.map(({ kind }) => kind)).toEqual(['eye']);
        // Terminal: no further contacts, timers, transitions or ticks.
        expect(sim.step()).toEqual(states[1]);
        expect(sim.step({ x: 1, y: 1 })).toEqual(states[1]);
        expect(sim.reset()).toMatchObject({ state: 'idle', status: 'running' });
        expect(run(sim, 2)).toEqual(states);
    });

    test('state-gated contacts read the state from the start of the tick', () => {
        const sim = createSimulation({
            ...machine,
            spawns: machine.spawns.slice(0, 2),
            contacts: [
                { ...machine.contacts[0], state: 'idle' },
                {
                    first: 'eye',
                    second: 'gem',
                    state: 'alert',
                    effects: [{ type: 'add', counter: 'score', amount: 10 }],
                },
            ],
            transitions: [machine.transitions[0]],
        });
        const [, two] = run(sim, 2);
        expect(two).toMatchObject({ state: 'alert', counters: { score: 1 } });
    });

    test('specs without states keep the original snapshot shape', () => {
        const state = createSimulation(base).step();
        expect(state).toEqual({
            tick: 1,
            status: 'running',
            counters: {},
            entities: [],
        });
    });
});

describe('documented examples', () => {
    test('collection: patrol, inclusive proximity, flee and pickups', () => {
        const sim = createSimulation(collectionExample);
        const inputs = [
            ...hold({ x: 14, y: 10 }, 5),
            ...hold({ x: 6, y: 16 }, 5),
        ];
        expect(traceTicks(sim, inputs)).toEqual([
            '1: -coin#2, coins 0→1',
            '4: near 0→1',
            '5: near 1→0', // The sprite fled to distance sqrt(29).
            '9: -coin#3, coins 1→2, won',
        ]);
        sim.reset();
        const states = inputs.map((input) => sim.step(input));
        expect(states.map((state) => at(state, 4))).toEqual([
            { x: 13, y: 6 },
            { x: 12, y: 6 },
            { x: 11, y: 6 },
            { x: 10, y: 6 },
            { x: 10, y: 5 }, // The cursor was 4 away: flee up instead of patrol.
            { x: 9, y: 5 },
            { x: 8, y: 5 },
            { x: 7, y: 5 },
            { x: 6, y: 5 },
            { x: 6, y: 5 }, // Terminal.
        ]);
    });

    test('defense: first-in-range aiming, health, cooldown and a repeating timer', () => {
        const sim = createSimulation(defenseExample);
        expect(traceTicks(sim, Array(12).fill(undefined))).toEqual([
            '1: +raider#3, +raider#4, wave 0→1',
            '2: +bolt#5',
            '3: raider#3 hp 2→1, -bolt#5, hits 0→1',
            '4: +bolt#6',
            '5: -raider#3, -bolt#6, hits 1→2, wave 1→2',
            '6: +bolt#7',
            '8: raider#4 hp 2→1, +bolt#8, -bolt#7, hits 2→3',
            '9: wave 2→3',
            '10: +bolt#9, -raider#4, -bolt#8, hits 3→4, won',
        ]);
    });

    test('courier: counter-driven states gate delivery before a one-shot deadline', () => {
        const onTime = createSimulation(courierExample);
        expect(
            traceTicks(onTime, [
                { x: 8, y: 6 },
                undefined,
                { x: 14, y: 6 },
                undefined,
            ]),
        ).toEqual([
            '2: -parcel#2, carried 0→1, state pickup→deliver',
            '4: delivered 0→1, state deliver→done, won',
        ]);
        const late = createSimulation(courierExample);
        expect(
            traceTicks(late, [
                { x: 14, y: 6 }, // Touching the dropoff first scores nothing.
                undefined,
                undefined,
                { x: 8, y: 6 },
                undefined,
                undefined,
            ]),
        ).toEqual([
            '2: -parcel#2, carried 0→1, state pickup→deliver',
            '6: late 0→1, lost',
        ]);
    });

    test('chain reaction: one bolt sets off kegs, splits a slime, and leaves gems', () => {
        const sim = createSimulation(chainReactionExample);
        expect(traceTicks(sim, Array(37).fill(undefined))).toEqual([
            '31: +bolt#7',
            '34: +blast#8, -keg#2, -bolt#7',
            '35: +blast#9, -keg#3',
            '36: +slimelet#10, +slimelet#11, -slime#6, -blast#8',
            '37: -blast#9',
        ]);
        // Chase the first gem, or else the first slimelet, until the run ends.
        let state = sim.snapshot();
        while (state.status === 'running') {
            const { entities } = state;
            const goal =
                entities.find(({ kind }) => kind === 'gem') ??
                entities.find(({ kind }) => kind === 'slimelet');
            state = sim.step(goal?.at ?? null);
        }
        expect(state).toMatchObject({
            status: 'won',
            counters: { gems: 6, hurt: 0 },
        });
        // Standing still never catches the fleeing slimelets.
        sim.reset();
        for (let tick = 0; tick < 720; tick++) state = sim.step();
        expect(state).toMatchObject({ status: 'lost', counters: { gems: 0 } });
    });

    test('kitchen sink: the scripted play path shows all seven families', () => {
        const sim = createSimulation(kitchenSinkExample);
        const path = playPathInputs(kitchenSinkPlayPath);
        const trace = traceTicks(sim, path);
        expect(trace).toEqual([
            '10: beacon 0→1',
            '12: +core#13, beat 0→1',
            '17: beacon 1→0',
            '18: +bolt#14',
            '24: beat 1→2',
            '31: player#1 hp 5→3, -ember#4',
            '33: drone#11 hp 3→2, -bolt#14',
            '36: +core#15, +bolt#16, beat 2→3',
            '46: player#1 hp 3→5, -herb#5',
            '48: beat 3→4',
            '51: drone#11 hp 2→1, -bolt#16',
            '54: +bolt#17',
            '60: +core#18, beat 4→5',
            '68: -core#18, cores 0→1',
            '69: -drone#11, -bolt#17',
            '72: +bolt#19, beat 5→6',
            '80: drone#12 hp 3→2, -bolt#19',
            '84: -core#13, beat 6→7',
            '90: +bolt#20',
            '91: -core#15, cores 1→2',
            '96: +core#21, beat 7→8',
            '98: drone#12 hp 2→1, -bolt#20',
            '104: -core#21, cores 2→3, state collect→armed',
            '108: +bolt#22, beat 8→9',
            '116: -drone#12, -bolt#22',
            '120: beat 9→10',
            '132: +core#23, beat 10→11',
            '143: beacon 0→1',
            '144: beat 11→12',
            '155: beacon 1→0',
            '156: beat 12→13',
            '157: escaped 0→1, state armed→clear, won',
        ]);
        // The ball has bounced between its bumpers without leaving the lane.
        sim.reset();
        const xs = path.map((input) => {
            const state = sim.step(input);
            return (
                state.entities.find(({ kind }) => kind === 'ball')?.at.x ?? 0
            );
        });
        expect(Math.min(...xs)).toBeGreaterThanOrEqual(17.5);
        expect(Math.max(...xs)).toBeLessThanOrEqual(28.5);
        expect(xs.slice(0, 20).some((x, i) => i > 0 && x < xs[i - 1])).toBe(
            true,
        );
    });
});

test.each([
    [
        'kinds[0].movement[0].select',
        {
            ...base,
            kinds: [
                {
                    id: 'a',
                    radius: 1,
                    movement: [
                        {
                            type: 'seek',
                            target: 'a',
                            range: 1,
                            speed: 1,
                            select: 'random',
                        },
                    ],
                },
            ],
        },
    ],
    ['states', { ...base, states: [] }],
    ['states[1]', { ...base, states: ['a', 'a'] }],
    [
        'transitions[0].to',
        {
            ...base,
            states: ['a'],
            transitions: [{ to: 'b', when: { type: 'tick', atLeast: 1 } }],
        },
    ],
    [
        'transitions[0].when.type',
        {
            ...base,
            states: ['a'],
            transitions: [{ to: 'a', when: { type: 'state', state: 'a' } }],
        },
    ],
    [
        'contacts[0].state',
        {
            ...base,
            kinds: [{ id: 'a', radius: 1 }],
            contacts: [{ first: 'a', second: 'a', state: 'x', effects: [] }],
        },
    ],
    [
        'proximity[0].range',
        {
            ...base,
            kinds: [{ id: 'a', radius: 1 }],
            proximity: [{ first: 'a', second: 'a', range: 0 }],
        },
    ],
    [
        'timers[0].every',
        {
            ...base,
            timers: [{ at: 1, every: 0, effects: [] }],
        },
    ],
    [
        'timers[0].effects[0].type',
        {
            ...base,
            kinds: [{ id: 'a', radius: 1 }],
            timers: [{ at: 1, effects: [{ type: 'remove', side: 'first' }] }],
        },
    ],
    [
        'contacts[0].effects[0].axis',
        {
            ...base,
            kinds: [{ id: 'a', radius: 1 }],
            contacts: [
                {
                    first: 'a',
                    second: 'a',
                    effects: [{ type: 'bounce', side: 'first', axis: 'z' }],
                },
            ],
        },
    ],
    [
        'spawns[0].velocity.x',
        {
            ...base,
            kinds: [{ id: 'a', radius: 1 }],
            spawns: [
                {
                    kind: 'a',
                    tick: 0,
                    at: { x: 5, y: 5 },
                    velocity: { x: 'fast', y: 0 },
                },
            ],
        },
    ],
    [
        'outcomes[0].when.state',
        {
            ...base,
            outcomes: [{ result: 'won', when: { type: 'state', state: 'x' } }],
        },
    ],
])('rejects invalid family data at %s', (path, data) => {
    expect(() => createSimulation(data)).toThrow(
        `Invalid GameSpec at ${path}:`,
    );
});
