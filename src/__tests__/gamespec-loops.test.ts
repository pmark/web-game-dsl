import { interpolate } from '../gamespec/interpolate';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type { Contact, EntityKind, GameSpec, Spawn } from '../gamespec/spec';
import { createTerrain, hills } from '../gamespec/terrain';
import { createView } from '../gamespec/view';

const WIDTH = 100;
const at = (kind: string, x: number, more: Partial<Spawn> = {}): Spawn => ({
    kind,
    tick: 0,
    at: { x, y: 10 },
    ...more,
});
/** A world that goes round `hero`, who flies to the right. */
function world(
    spawns: readonly Spawn[],
    { hero = {}, rock = {}, contacts = [] as Contact[] } = {},
): GameSpec {
    return {
        version: 1,
        arena: { width: WIDTH, height: 20, loops: 'hero' },
        counters: { hits: 0 },
        kinds: [
            { id: 'hero', radius: 1, ...hero } as EntityKind,
            { id: 'rock', radius: 1, ...rock } as EntityKind,
            { id: 'shot', radius: 0.3, lifetime: 20 },
        ],
        spawns,
        contacts,
        outcomes: [],
    };
}
const run = (spec: GameSpec, ticks: number) => {
    const sim = createSimulation(spec);
    return [sim.snapshot(), ...Array.from({ length: ticks }, () => sim.step())];
};
const find = ({ entities }: GameSnapshot, wanted: string) =>
    entities.find(({ kind }) => kind === wanted)?.at.x ?? Number.NaN;
const RIGHT = { velocity: { x: 2, y: 0 } };

test('flying on brings everything back around', () => {
    const states = run(world([at('hero', 90, RIGHT), at('rock', 20)]), 200);
    // The rock is 30 ahead across the seam from the start.
    expect(find(states[0], 'rock')).toBe(120);
    expect(find(states[200], 'hero')).toBe(490);
    for (const state of states)
        expect(
            Math.abs(find(state, 'rock') - find(state, 'hero')),
        ).toBeLessThanOrEqual(WIDTH / 2);
    const gaps = states.map((s) => find(s, 'rock') - find(s, 'hero'));
    expect(gaps[60]).toBe(gaps[10]);
});

test('things touch, chase and aim across the seam', () => {
    const touch: Contact = {
        first: 'hero',
        second: 'rock',
        effects: [{ type: 'add', counter: 'hits', amount: 1 }],
    };
    const near = world([at('hero', 99.5), at('rock', 0.5)], {
        contacts: [touch],
    });
    expect(run(near, 1)[1].counters.hits).toBe(1);

    const chase = world([at('hero', 95), at('rock', 5)], {
        rock: {
            movement: [{ type: 'seek', target: 'hero', range: 20, speed: 1 }],
        },
    });
    expect(find(run(chase, 6)[6], 'rock')).toBe(99);

    const shoot = world([at('hero', 95), at('rock', 5)], {
        hero: {
            emitter: {
                kind: 'shot',
                cooldown: 1,
                aim: { target: 'rock', range: 20, speed: 1 },
            },
        },
    });
    expect(find(run(shoot, 4)[4], 'shot')).toBe(98);
});

test('a patrol goes round and round', () => {
    const states = run(
        world([at('hero', 50), at('rock', 80)], {
            rock: { movement: [{ type: 'patrol', axis: 'x', speed: 1 }] },
        }),
        100,
    );
    expect(find(states[100], 'rock')).toBe(80);
    expect(find(states[40], 'rock')).toBe(20);
});

test('the world stays where it was when the player is gone', () => {
    const states = run(
        world([at('hero', 90, RIGHT), at('rock', 20)], {
            hero: { lifetime: 5 },
        }),
        10,
    );
    expect(find(states[10], 'rock')).toBe(120);
});

test('nothing is drawn crossing the world', () => {
    const states = run(world([at('hero', 50, RIGHT), at('rock', 1)]), 1);
    const [before, after] = states;
    expect([before, after].map((s) => find(s, 'rock'))).toEqual([1, 101]);
    const x = (around?: { width: number; height: number }) =>
        interpolate(before, after, 0.5, around).find(
            ({ kind }) => kind === 'rock',
        )?.at.x;
    expect(x({ width: WIDTH, height: 20 })).toBe(101);
    expect(x()).toBe(51);
});

test('with loopsY the world goes on past the top and bottom too', () => {
    const tall = (spawns: readonly Spawn[], more = {}): GameSpec => {
        const spec = world(spawns, more);
        return { ...spec, arena: { ...spec.arena, loopsY: true } };
    };
    const up = { velocity: { x: 0, y: -1 } };
    const states = run(
        tall([at('hero', 50, up), { ...at('rock', 50), at: { x: 50, y: 18 } }]),
        60,
    );
    const y = (s: GameSnapshot, wanted: string) =>
        s.entities.find(({ kind }) => kind === wanted)?.at.y ?? Number.NaN;
    expect(y(states[60], 'hero')).toBe(-50);
    for (const state of states)
        expect(
            Math.abs(y(state, 'rock') - y(state, 'hero')),
        ).toBeLessThanOrEqual(10);
    const patrol = [{ type: 'patrol', axis: 'y', speed: 1 }] as const;
    const round = run(
        tall([at('hero', 50), at('rock', 60)], { rock: { movement: patrol } }),
        20,
    );
    expect(y(round[20], 'rock')).toBe(10);
    // A view goes along.
    const view = createView(
        { width: 20, height: 10, follows: 'hero' },
        { width: WIDTH, height: 20, loops: 'hero', loopsY: true },
    );
    view.move(0, { x: 340, y: -70 });
    expect(view.now()).toMatchObject({ x: 340, y: -70 });
    // It keeps only what it shows.
    const thing = (x: number, y: number) => ({ at: { x, y }, radius: 1 });
    const [near, edge, far] = [
        thing(340, -70),
        thing(351, -70),
        thing(340, -50),
    ];
    expect(view.shows([near, edge, far])).toEqual([near, edge]);
    expect(view.shows([far], 10)).toEqual([far]);
    const spec = world([]);
    const { loops, ...arena } = spec.arena;
    expect(() =>
        createSimulation({ ...spec, arena: { ...arena, loopsY: true } }),
    ).toThrow('arena.loops');
});

test('a path is refused, and so is a flat at the seam', () => {
    const spec: GameSpec = {
        ...world([at('hero', 5)], {
            rock: { movement: [{ type: 'path', path: 'lane', speed: 1 }] },
        }),
        paths: [
            {
                id: 'lane',
                points: [
                    { x: 1, y: 1 },
                    { x: 9, y: 1 },
                ],
            },
        ],
    };
    expect(() => createSimulation(spec)).toThrow('no path');
    const land = (x: number) =>
        createTerrain(
            hills({
                seed: 1,
                width: 130,
                high: 20,
                low: 30,
                loops: true,
                flats: [{ x, half: 3 }],
            }),
            { loops: true },
        );
    expect(() => land(127)).toThrow('flat at 127');
    for (const x of [4, 60, 126]) expect(() => land(x)).not.toThrow();
});

test('a route is refused, and so is an unknown player', () => {
    expect(() =>
        createSimulation(
            world([], {
                hero: {
                    movement: [{ type: 'pointer', speed: 1, route: true }],
                },
            }),
        ),
    ).toThrow('route');
    const spec = world([]);
    expect(() =>
        createSimulation({
            ...spec,
            arena: { ...spec.arena, loops: 'nobody' },
        }),
    ).toThrow('arena.loops');
});

test('hills go round without a step or a gap', () => {
    for (let seed = 1; seed <= 20; seed++) {
        const line = createTerrain(
            hills({
                seed,
                width: 60,
                high: 13,
                low: 18,
                step: 10,
                loops: true,
            }),
            { loops: true },
        );
        for (const x of [0, 3, 31.7, 59])
            for (const lap of [-60, 60, 600])
                expect(line.at(x + lap)).toBeCloseTo(line.at(x));
        const crust = line.crust(1, 0.8);
        for (const one of crust) {
            // Each has a neighbor to its right that it overlaps.
            const gaps = crust.map(({ x, y }) => {
                const away = (x - one.x + 60) % 60;
                return away > 0 ? Math.hypot(away, y - one.y) : 99;
            });
            expect(Math.min(...gaps)).toBeLessThan(2);
        }
    }
    expect(() =>
        createTerrain(
            [
                { x: 0, y: 1 },
                { x: 5, y: 2 },
            ],
            { loops: true },
        ),
    ).toThrow('same height');
});

test('a view follows past the end of the world', () => {
    const view = createView(
        { width: 20, height: 20, follows: 'hero' },
        { width: WIDTH, height: 20, loops: 'hero' },
    );
    view.move(0, { x: 340, y: 10 });
    expect(view.now().x).toBe(340);
});

test('shots fly straight ahead, and turn with the shooter', () => {
    const emitter = { kind: 'shot', cooldown: 1, velocity: { x: 1, y: 0 } };
    const way = (vx: number, turns?: true) => {
        const states = run(
            world([at('hero', 50, { velocity: { x: vx, y: 0 } })], {
                hero: { emitter: { ...emitter, ...(turns && { turns }) } },
            }),
            3,
        );
        return find(states[3], 'shot') - find(states[2], 'shot');
    };
    expect([way(-0.1), way(-0.1, true), way(0.1, true)]).toEqual([1, -1, 1]);
    // A ready shot waits until something is near.
    const shots = (away: number) => {
        const near = { target: 'rock', range: 9 };
        const spec = world([at('hero', 50), at('rock', 50 + away)], {
            hero: { emitter: { ...emitter, near } },
        });
        return run(spec, 3)[3].entities.filter(({ kind }) => kind === 'shot')
            .length;
    };
    expect([shots(12), shots(9), shots(-9)]).toEqual([0, 3, 3]);
    const aim = { target: 'rock', range: 9, speed: 1 };
    expect(() =>
        createSimulation(world([], { hero: { emitter: { ...emitter, aim } } })),
    ).toThrow('aim');
});
