import { createSimulation } from '../gamespec/simulation.js';
import type { GameSpec, Point } from '../gamespec/spec.js';

const emptyArena = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: {},
    kinds: [],
    spawns: [],
    contacts: [],
    outcomes: [],
} as const satisfies GameSpec;

const collection: GameSpec = {
    ...emptyArena,
    counters: { points: 0 },
    kinds: [
        { id: 'cursor', radius: 1, movement: [{ type: 'pointer', speed: 2 }] },
        { id: 'token', radius: 1 },
        { id: 'penalty', radius: 1 },
    ],
    spawns: [
        { kind: 'cursor', tick: 0, at: { x: 2, y: 2 } },
        { kind: 'token', tick: 0, at: { x: 8, y: 2 } },
        { kind: 'penalty', tick: 0, at: { x: 2, y: 6 } },
    ],
    contacts: [
        {
            first: 'cursor',
            second: 'token',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'points', amount: 1 },
            ],
        },
        {
            first: 'cursor',
            second: 'penalty',
            effects: [
                { type: 'add', counter: 'points', amount: -1 },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'points',
                comparison: 'at-least',
                value: 1,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 2 } },
    ],
};

const relay: GameSpec = {
    ...emptyArena,
    counters: { integrity: 1, cleared: 0 },
    kinds: [
        { id: 'relay', radius: 1, emitter: { kind: 'pulse', cooldown: 2 } },
        {
            id: 'pulse',
            radius: 1,
            movement: [
                { type: 'seek', target: 'drifter', range: 20, speed: 3 },
            ],
        },
        {
            id: 'drifter',
            radius: 1,
            movement: [{ type: 'seek', target: 'relay', range: 20, speed: 1 }],
        },
    ],
    spawns: [
        { kind: 'relay', tick: 0, at: { x: 3, y: 5 } },
        { kind: 'drifter', tick: 2, at: { x: 10, y: 5 } },
        { kind: 'drifter', tick: 4, at: { x: 10, y: 5 } },
    ],
    contacts: [
        {
            first: 'pulse',
            second: 'drifter',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'cleared', amount: 1 },
            ],
        },
        {
            first: 'drifter',
            second: 'relay',
            effects: [
                { type: 'add', counter: 'integrity', amount: -1 },
                { type: 'remove', side: 'first' },
            ],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'integrity',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'cleared',
                comparison: 'at-least',
                value: 2,
            },
        },
    ],
};

test('pointer traces score tangent contacts once and resolve win before a same-tick timeout', () => {
    const sim = createSimulation(JSON.parse(JSON.stringify(collection)));
    const start = sim.snapshot();
    const winTrace: (Point | undefined)[] = [{ x: 8, y: 2 }, undefined];
    const win = winTrace.map(sim.step);
    expect(
        win.map((state) => [
            state.tick,
            state.entities[0].at.x,
            state.counters.points,
            state.status,
        ]),
    ).toEqual([
        [1, 4, 0, 'running'],
        [2, 6, 1, 'won'],
    ]);
    expect(win[1].entities.map(({ id }) => id)).toEqual([1, 3]);
    expect(sim.step({ x: 2, y: 6 })).toEqual(win[1]);
    expect(sim.reset()).toEqual(start);
    expect(sim.step()).toEqual({ ...start, tick: 1 });
    expect(sim.step({ x: 2, y: 6 })).toMatchObject({
        tick: 2,
        status: 'lost',
        counters: { points: -1 },
    });
    sim.reset();
    expect(winTrace.map(sim.step)).toEqual(win);
});

test('fixed-tick relay traces agree across simulations and replay with fresh clocks and IDs', () => {
    const sim = createSimulation(relay);
    const start = sim.snapshot();
    const trace = () => Array.from({ length: 5 }, () => sim.step());
    const states = trace();
    expect(
        states.map((state) =>
            state.entities.map(({ id, kind, at }) => [id, kind, at.x]),
        ),
    ).toEqual([
        [[1, 'relay', 3]],
        [
            [1, 'relay', 3],
            [2, 'drifter', 9],
            [3, 'pulse', 3],
        ],
        [[1, 'relay', 3]],
        [
            [1, 'relay', 3],
            [4, 'drifter', 9],
            [5, 'pulse', 3],
        ],
        [[1, 'relay', 3]],
    ]);
    expect(states[4]).toMatchObject({
        tick: 5,
        status: 'won',
        counters: { cleared: 2, integrity: 1 },
    });
    const independent = createSimulation(relay);
    expect(states.map(() => independent.step())).toEqual(states);
    expect(sim.reset()).toEqual(start);
    expect(trace()).toEqual(states);
});

test('changing only the emitter cooldown changes the result', () => {
    const kinds = relay.kinds.map((kind) =>
        kind.emitter
            ? { ...kind, emitter: { ...kind.emitter, cooldown: 8 } }
            : kind,
    );
    const sim = createSimulation({ ...relay, kinds });
    const states = Array.from({ length: 6 }, () => sim.step());
    expect(states[5]).toMatchObject({
        tick: 6,
        status: 'lost',
        counters: { cleared: 0, integrity: 0 },
    });
});

test('flee, seek and reflecting patrol use only the first applicable rule', () => {
    const sim = createSimulation({
        ...emptyArena,
        kinds: [
            { id: 'marker', radius: 1 },
            {
                id: 'rover',
                radius: 1,
                movement: [
                    { type: 'flee', target: 'marker', speed: 1, range: 2 },
                    { type: 'seek', target: 'marker', speed: 1, range: 4 },
                    { type: 'patrol', axis: 'y', speed: -3 },
                ],
            },
        ],
        spawns: [
            { kind: 'rover', tick: 0, at: { x: 10, y: 2 } },
            { kind: 'marker', tick: 2, at: { x: 7, y: 3 } },
            { kind: 'marker', tick: 4, at: { x: 13, y: 3 } },
        ],
    } satisfies GameSpec);
    expect(Array.from({ length: 4 }, () => sim.step().entities[0].at)).toEqual([
        { x: 10, y: 3 }, // Reflect at the lower edge.
        { x: 9, y: 3 }, // Seek applies before patrol.
        { x: 10, y: 3 }, // Flee applies before seek.
        { x: 9, y: 3 }, // The earlier spawn wins the distance tie.
    ]);
});

test('contact rule order and immediate removal settle competing overlaps', () => {
    const kinds = relay.kinds.map(({ id, radius }) => ({ id, radius }));
    const spawns = ['relay', 'pulse', 'drifter', 'drifter'].map((kind) => ({
        kind,
        tick: 0,
        at: { x: 4, y: 4 },
    }));
    const spec = { ...relay, kinds, spawns };
    const intercept = createSimulation(spec).step();
    expect(intercept.counters).toEqual({ cleared: 1, integrity: 0 });
    expect(intercept.entities.map(({ id }) => id)).toEqual([1]);
    const breach = createSimulation({
        ...spec,
        contacts: [...spec.contacts].reverse(),
    }).step();
    expect(breach.counters).toEqual({ cleared: 0, integrity: -1 });
    expect(breach.entities.map(({ id }) => id)).toEqual([1, 2]);
});

test('snapshot and input mutations cannot leak into the running simulation', () => {
    const data = { ...collection, outcomes: [], counters: { points: 0 } };
    const sim = createSimulation(data);
    const pointer = { x: 100, y: 2 };
    const state = sim.step(pointer);
    pointer.x = 2;
    data.counters.points = 99;
    Object.assign(state.entities[0].at, { x: 15 });
    expect(sim.step()).toMatchObject({
        counters: { points: 1 },
        entities: [{ at: { x: 6 } }, { kind: 'penalty' }],
    });
    expect(sim.step(null)).toMatchObject({
        counters: { points: 1 },
        entities: [{ at: { x: 6 } }, { kind: 'penalty' }],
    });
    for (let tick = 0; tick < 7; tick++) sim.step({ x: 100, y: 2 });
    expect(sim.snapshot().entities[0].at.x).toBe(19);
    expect(sim.reset().counters.points).toBe(0);
});

test('aimed emitters wait at readiness and pick the nearest target in range', () => {
    const sim = createSimulation({
        ...relay,
        kinds: [
            {
                id: 'relay',
                radius: 1,
                emitter: {
                    kind: 'pulse',
                    cooldown: 2,
                    aim: { target: 'drifter', range: 8, speed: 2 },
                },
            },
            { id: 'pulse', radius: 1, lifetime: 3 },
            { id: 'drifter', radius: 1 },
        ],
        spawns: [
            { kind: 'relay', tick: 0, at: { x: 2, y: 5 } },
            { kind: 'drifter', tick: 1, at: { x: 17, y: 5 } },
            { kind: 'drifter', tick: 4, at: { x: 9, y: 5 } },
            { kind: 'drifter', tick: 4, at: { x: 6, y: 5 } },
        ],
    } satisfies GameSpec);

    const trace = () => Array.from({ length: 5 }, () => sim.step());
    const states = trace();
    expect(states[2].entities.map(({ kind }) => kind)).toEqual([
        'relay',
        'drifter',
    ]);
    expect(states[3].entities.at(-1)).toMatchObject({
        kind: 'pulse',
        at: { x: 2, y: 5 },
    });
    expect(states[4].counters.cleared).toBe(1);
    expect(states[4].entities.map(({ id }) => id)).toEqual([1, 2, 3]);
    sim.reset();
    expect(trace()).toEqual(states);
});

test('a projectile expires before resolving contacts on its deadline tick', () => {
    const sim = createSimulation({
        ...relay,
        kinds: [
            {
                id: 'relay',
                radius: 1,
                emitter: {
                    kind: 'pulse',
                    cooldown: 1,
                    aim: { target: 'drifter', range: 10, speed: 3 },
                },
            },
            { id: 'pulse', radius: 1, lifetime: 2 },
            { id: 'drifter', radius: 1 },
        ],
        spawns: [
            { kind: 'relay', tick: 0, at: { x: 3, y: 5 } },
            { kind: 'drifter', tick: 0, at: { x: 9, y: 5 } },
        ],
    } satisfies GameSpec);

    sim.step();
    expect(sim.step().entities.find(({ id }) => id === 3)?.at.x).toBe(6);
    const expired = sim.step();
    expect(expired.counters.cleared).toBe(0);
    expect(expired.entities.map(({ id }) => id)).toEqual([1, 2, 4, 5]);
});

test.each([
    ['version', { ...relay, version: 2 }],
    [
        'arena.width',
        {
            ...relay,
            arena: { ...relay.arena, width: Number.POSITIVE_INFINITY },
        },
    ],
    ['kinds[3].id', { ...relay, kinds: [...relay.kinds, relay.kinds[0]] }],
    [
        'kinds[0].emitter.cooldown',
        {
            ...relay,
            kinds: [
                {
                    id: 'relay',
                    radius: 1,
                    emitter: { kind: 'pulse', cooldown: 0 },
                },
            ],
        },
    ],
    [
        'kinds[1].movement[0].target',
        { ...relay, kinds: relay.kinds.slice(0, 2) },
    ],
    [
        'spawns[0].tick',
        { ...relay, spawns: [{ ...relay.spawns[0], tick: 0.5 }] },
    ],
    [
        'spawns[0].at',
        { ...relay, spawns: [{ ...relay.spawns[0], at: { x: 0, y: 8 } }] },
    ],
    [
        'contacts[0].effects[0].counter',
        {
            ...relay,
            contacts: [
                {
                    ...relay.contacts[0],
                    effects: [{ type: 'add', counter: 'toString', amount: 1 }],
                },
            ],
        },
    ],
    [
        'outcomes[0].when.type',
        { ...relay, outcomes: [{ result: 'won', when: { type: 'custom' } }] },
    ],
    ['spec.update', { ...relay, update: () => 1 }],
])('rejects invalid data at %s', (path, data) => {
    expect(() => createSimulation(data)).toThrow(
        `Invalid GameSpec at ${path}:`,
    );
});
