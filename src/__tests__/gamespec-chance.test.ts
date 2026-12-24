import { randomFrom } from '../gamespec/random';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type { EntityKind, GameSpec, Point } from '../gamespec/spec';

const base = {
    version: 1,
    arena: { width: 40, height: 20 },
    counters: { hits: 0 },
    contacts: [],
    outcomes: [],
} satisfies Omit<GameSpec, 'kinds' | 'spawns'>;

/** One gate that emits a coin every tick. */
const gate = (
    emitter: Partial<NonNullable<EntityKind['emitter']>>,
    more: Partial<GameSpec> = {},
): GameSpec => ({
    ...base,
    kinds: [
        {
            id: 'gate',
            radius: 1,
            emitter: { kind: 'coin', cooldown: 1, ...emitter },
        },
        { id: 'coin', radius: 0.5 },
    ],
    spawns: [{ kind: 'gate', tick: 0, at: { x: 20, y: 10 } }],
    ...more,
});

function run(spec: GameSpec, ticks: number, input?: Point): GameSnapshot {
    const sim = createSimulation(spec);
    for (let i = 0; i < ticks; i++) sim.step(input);
    return sim.snapshot();
}
const count = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted).length;

test('names keep streams apart, and numbers spread evenly', () => {
    const first = (seed: number, ...names: (string | number)[]) =>
        randomFrom(seed, ...names).next();
    expect(first(1, 'a')).toBe(first(1, 'a'));
    expect(first(1, 'a')).not.toBe(first(1, 'b'));
    expect(first(1, 'a')).not.toBe(first(2, 'a'));
    const tenths = Array(10).fill(0);
    for (let tick = 0; tick < 10_000; tick++)
        tenths[Math.floor(first(0, 'chance', 3, tick, 7) * 10)]++;
    for (const share of tenths) {
        expect(share).toBeGreaterThan(850);
        expect(share).toBeLessThan(1150);
    }
});

describe('chance', () => {
    test('an emitter fires about as often as it says', () => {
        const made = count(run(gate({ chance: 0.25 }), 1000), 'coin');
        expect(made).toBeGreaterThan(200);
        expect(made).toBeLessThan(300);
        expect(count(run(gate({ chance: 0 }), 50), 'coin')).toBe(0);
        expect(count(run(gate({ chance: 1 }), 50), 'coin')).toBe(50);
    });

    test('one seed gives one run, also after a reset, and another differs', () => {
        const spec = gate({ chance: 0.5, place: 'anywhere' });
        const end = run(spec, 60);
        expect(run(spec, 60)).toEqual(end);
        expect(run({ ...spec, seed: 0 }, 60)).toEqual(end);
        expect(run({ ...spec, seed: 1 }, 60)).not.toEqual(end);
        const sim = createSimulation(spec);
        for (let i = 0; i < 60; i++) sim.step();
        sim.reset();
        for (let i = 0; i < 60; i++) sim.step();
        expect(sim.snapshot()).toEqual(end);
    });

    test('each drop rolls by itself', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'crate',
                    radius: 1,
                    lifetime: 1,
                    drops: [
                        { on: 'expire', kind: 'gem', chance: 0.5 },
                        { on: 'expire', kind: 'nail', chance: 0.5 },
                    ],
                },
                { id: 'gem', radius: 0.5 },
                { id: 'nail', radius: 0.5 },
            ],
            spawns: Array.from({ length: 400 }, () => ({
                kind: 'crate',
                tick: 0,
                at: { x: 5, y: 5 },
            })),
        };
        const end = run(spec, 1);
        for (const kind of ['gem', 'nail']) {
            expect(count(end, kind)).toBeGreaterThan(160);
            expect(count(end, kind)).toBeLessThan(240);
        }
        // Not the same crates each time, or both would always come together.
        const spots = end.entities.map(({ kind }) => kind).join(' ');
        expect(spots).toMatch(/gem gem/);
        expect(spots).toMatch(/gem nail/);
        expect(spots).toMatch(/nail nail/);
    });

    test('each effect rolls by itself, for a critical hit', () => {
        const spec: GameSpec = {
            ...base,
            counters: { hits: 0, crits: 0 },
            kinds: [
                { id: 'blade', radius: 1 },
                { id: 'imp', radius: 1 },
            ],
            spawns: ['blade', 'imp'].map((kind) => ({
                kind,
                tick: 0,
                at: { x: 5, y: 5 },
            })),
            contacts: [
                {
                    first: 'blade',
                    second: 'imp',
                    effects: [
                        { type: 'add', counter: 'hits', amount: 1 },
                        {
                            type: 'add',
                            counter: 'crits',
                            amount: 1,
                            chance: 0.2,
                        },
                    ],
                },
            ],
        };
        const { hits, crits } = run(spec, 1000).counters;
        expect(hits).toBe(1000);
        expect(crits).toBeGreaterThan(150);
        expect(crits).toBeLessThan(250);
    });
});

test.each([
    [undefined, 10],
    [0, 16],
])('a push with a chance of %p stops knockback at x = %d', (chance, x) => {
    const spec: GameSpec = {
        ...base,
        kinds: ['bat', 'ball', 'post'].map((id) => ({ id, radius: 0.5 })),
        spawns: [
            { kind: 'bat', tick: 0, at: { x: 5.5, y: 10 } },
            { kind: 'ball', tick: 0, at: { x: 6, y: 10 } },
            { kind: 'post', tick: 0, at: { x: 11, y: 10 } },
        ],
        contacts: [
            {
                first: 'bat',
                second: 'ball',
                effects: [
                    { type: 'push', side: 'second', share: 0, distance: 10 },
                ],
            },
            {
                first: 'post',
                second: 'ball',
                effects: [
                    {
                        type: 'push',
                        side: 'second',
                        ...(chance !== undefined && { chance }),
                    },
                ],
            },
        ],
    };
    expect(run(spec, 1).entities[1].at.x).toBeCloseTo(x);
});

describe('place', () => {
    const coins = (spec: GameSpec) =>
        run(spec, 600)
            .entities.filter(({ kind }) => kind === 'coin')
            .map(({ at }) => at);

    test('edge uses all four sides, just inside', () => {
        const found = coins(gate({ place: 'edge' }));
        const sides = [
            found.filter(({ x }) => x === 0.5),
            found.filter(({ x }) => x === 39.5),
            found.filter(({ y }) => y === 0.5),
            found.filter(({ y }) => y === 19.5),
        ].map(({ length }) => length);
        expect(sides[0] + sides[1] + sides[2] + sides[3]).toBe(600);
        // The long sides are twice as long, so they get about twice as many.
        expect(Math.min(...sides)).toBeGreaterThan(70);
        expect(sides[2] + sides[3]).toBeGreaterThan(
            1.5 * (sides[0] + sides[1]),
        );
    });

    test('anywhere fills the arena and stays inside', () => {
        const found = coins(gate({ place: 'anywhere' }));
        for (const { x, y } of found) {
            expect(x).toBeGreaterThanOrEqual(0.5);
            expect(x).toBeLessThanOrEqual(39.5);
            expect(y).toBeGreaterThanOrEqual(0.5);
            expect(y).toBeLessThanOrEqual(19.5);
        }
        for (const left of [true, false])
            for (const top of [true, false])
                expect(
                    found.filter(
                        ({ x, y }) => x < 20 === left && y < 10 === top,
                    ).length,
                ).toBeGreaterThan(110);
    });

    test('whether it fires says nothing about where', () => {
        const found = coins(gate({ place: 'anywhere', chance: 0.2 }));
        expect(Math.max(...found.map(({ x }) => x))).toBeGreaterThan(35);
        expect(Math.min(...found.map(({ x }) => x))).toBeLessThan(5);
    });

    test('an aimed launch heads for the target from where it starts', () => {
        const spec = gate({
            place: 'edge',
            aim: { target: 'gate', range: 1, speed: 1 },
        });
        const aimed: GameSpec = {
            ...spec,
            spawns: [...spec.spawns, ...spec.spawns],
        };
        const sim = createSimulation(aimed);
        const start = sim.step().entities.find(({ kind }) => kind === 'coin');
        const next = sim.step().entities.find(({ id }) => id === start?.id);
        const far = (at?: Point) =>
            at ? Math.hypot(at.x - 20, at.y - 10) : Number.NaN;
        expect(far(start?.at) - far(next?.at)).toBeCloseTo(1);
    });
});

test('a spec without chance is the same whatever its seed', () => {
    const spec = gate({ aim: { target: 'gate', range: 1, speed: 1 } });
    expect(run({ ...spec, seed: 9 }, 20)).toEqual(run(spec, 20));
});

test.each<[string, GameSpec, string]>([
    ['chance above 1', gate({ chance: 1.1 }), 'kinds[0].emitter.chance'],
    ['chance below 0', gate({ chance: -0.1 }), 'kinds[0].emitter.chance'],
    ['place', gate({ place: 'top' as 'edge' }), 'kinds[0].emitter.place'],
    ['seed', gate({}, { seed: 1.5 }), 'seed'],
    [
        'effect chance',
        gate(
            {},
            {
                contacts: [
                    {
                        first: 'gate',
                        second: 'coin',
                        effects: [{ type: 'remove', side: 'first', chance: 2 }],
                    },
                ],
            },
        ),
        'contacts[0].effects[0].chance',
    ],
    [
        'timer with a chance',
        gate(
            {},
            {
                timers: [
                    {
                        at: 1,
                        effects: [
                            {
                                type: 'add',
                                counter: 'hits',
                                amount: 1,
                                chance: 0.5,
                            } as never,
                        ],
                    },
                ],
            },
        ),
        'timers[0].effects[0].chance',
    ],
])('rejects a wrong %s', (_, spec, path) => {
    expect(() => createSimulation(spec)).toThrow(path);
});
