import { interpolate } from '../gamespec/interpolate';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import {
    type ContactEffect,
    type EntityKind,
    type GameSpec,
    type Point,
    type Status,
    parseGameSpec,
} from '../gamespec/spec';

const at = (x: number, y = 10): Point => ({ x, y });
const GIANT = { id: 'giant', duration: 5, size: 3 };

/** A hero who gets the first status on tick 1, from a timer. */
const game = ({
    kinds = [],
    spawns = [],
    statuses = [GIANT],
    hero = {},
    start = at(10),
    ...rest
}: Partial<GameSpec> & {
    hero?: Partial<EntityKind>;
    start?: Point;
    statuses?: readonly Status[];
}) =>
    createSimulation({
        version: 1,
        arena: { width: 20, height: 20 },
        counters: { hits: 0 },
        statuses,
        kinds: [{ id: 'hero', radius: 1, ...hero }, ...kinds],
        spawns: [{ kind: 'hero', tick: 0, at: start }, ...spawns],
        contacts: [],
        timers: [
            {
                at: 1,
                target: 'hero',
                effects: statuses.map(
                    ({ id }): ContactEffect => ({
                        type: 'apply',
                        side: 'first',
                        status: id,
                    }),
                ),
            },
        ],
        outcomes: [],
        ...rest,
    });
const heroIn = ({ entities }: GameSnapshot) => {
    const hero = entities.find(({ id }) => id === 1);
    if (!hero) throw new Error('The hero is gone');
    return hero;
};

test('the radius grows while the status lasts, and then goes back', () => {
    const sim = game({});
    const radii = Array.from({ length: 7 }, () => heroIn(sim.step()).radius);
    expect(radii).toEqual([3, 3, 3, 3, 3, 1, 1]);
    sim.step();
    expect(heroIn(sim.reset()).radius).toBe(1);
});

test('several multiply together, up to nearly the size of the arena', () => {
    const both = [GIANT, { id: 'small', size: 0.5 }];
    expect(heroIn(game({ statuses: both }).step()).radius).toBe(1.5);
    const huge = [
        { id: 'a', size: 10 },
        { id: 'b', size: 10 },
    ];
    const patrol = { type: 'patrol', axis: 'x', speed: 1 } as const;
    const sim = game({ statuses: huge, hero: { movement: [patrol] } });
    for (let tick = 0; tick < 30; tick++) {
        const { radius, at } = heroIn(sim.step());
        expect(radius).toBeCloseTo(9.8);
        expect(at.x).toBeGreaterThanOrEqual(radius);
        expect(at.x).toBeLessThanOrEqual(20 - radius);
    }
});

test('a giant touches what was out of reach, and a tiny one slips by', () => {
    const hits = (statuses: Status[], x: number) =>
        game({
            statuses,
            kinds: [{ id: 'bell', radius: 1 }],
            spawns: [{ kind: 'bell', tick: 0, at: at(x) }],
            contacts: [
                {
                    first: 'hero',
                    second: 'bell',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        });
    const count = (statuses: Status[], x: number) => {
        const sim = hits(statuses, x);
        for (let tick = 0; tick < 9; tick++) sim.step();
        return sim.snapshot().counters.hits;
    };
    // It works from the tick after it starts to the tick it ends on.
    expect(count([GIANT], 13.5)).toBe(5);
    expect(count([{ ...GIANT, size: 1 }], 13.5)).toBe(0);
    // Normal size touches on all nine ticks, and tiny only before and after.
    expect(count([{ ...GIANT, size: 1 }], 11.8)).toBe(9);
    expect(count([{ ...GIANT, size: 0.2 }], 11.8)).toBe(4);
});

test('growing at the edge keeps it inside, but leaves a shot that left', () => {
    expect(heroIn(game({ start: at(1, 19) }).step()).at).toEqual(at(3, 17));
    const sim = game({
        kinds: [{ id: 'shot', radius: 0.2 }],
        spawns: [{ kind: 'shot', tick: 0, at: at(19), velocity: at(2, 0) }],
        timers: [
            {
                at: 2,
                target: 'shot',
                effects: [{ type: 'apply', side: 'first', status: 'giant' }],
            },
        ],
    });
    sim.step();
    const shot = sim.step().entities.find(({ kind }) => kind === 'shot');
    expect(shot).toMatchObject({ at: at(23), radius: 0.2 * 3 });
});

test('a wall pushes out what grows into it', () => {
    const sim = game({
        kinds: [{ id: 'wall', radius: 1 }],
        spawns: [{ kind: 'wall', tick: 0, at: at(12) }],
        contacts: [
            {
                first: 'hero',
                second: 'wall',
                effects: [{ type: 'push', side: 'first' }],
            },
        ],
    });
    sim.step();
    expect(heroIn(sim.step()).at.x).toBeCloseTo(8);
});

test('a status keeps its size through becoming another kind', () => {
    const sim = game({
        kinds: [{ id: 'knight', radius: 2 }],
        commands: [
            {
                id: 'turn',
                target: 'hero',
                effects: [{ type: 'become', side: 'first', kind: 'knight' }],
            },
        ],
    });
    sim.step();
    sim.order({ command: 'turn', target: 1 });
    expect(heroIn(sim.step())).toMatchObject({ kind: 'knight', radius: 6 });
    for (let tick = 0; tick < 5; tick++) sim.step();
    expect(heroIn(sim.snapshot()).radius).toBe(2);
});

test('turning into a big kind while tiny moves it only as far as it must', () => {
    const sim = game({
        start: at(1),
        statuses: [{ id: 'tiny', size: 0.1 }],
        kinds: [{ id: 'ogre', radius: 5 }],
        commands: [
            {
                id: 'turn',
                target: 'hero',
                effects: [{ type: 'become', side: 'first', kind: 'ogre' }],
            },
        ],
    });
    sim.step();
    sim.order({ command: 'turn', target: 1 });
    expect(heroIn(sim.step())).toMatchObject({ radius: 0.5, at: at(1) });
});

test('what circles it moves along when it grows at the edge', () => {
    const shield = {
        id: 'shield',
        radius: 0.2,
        movement: [{ type: 'orbit', distance: 4, period: 1000 }],
    } as const;
    for (const early of [true, false]) {
        const carries = [{ kind: 'shield' }];
        const sim = game({
            start: at(1),
            hero: early ? { carries } : {},
            statuses: [early ? GIANT : { ...GIANT, carries }],
            kinds: [shield],
        });
        const grown = sim.step();
        expect(heroIn(grown).at.x).toBe(3);
        const orbiter = grown.entities.find(({ kind }) => kind === 'shield');
        expect(orbiter?.at.x).toBeCloseTo(7);
    }
});

test('something sized moves just as one born with that radius does', () => {
    // A bent path through bouncing, fast touches, walls and a clamped pointer.
    const run = (size: number, movement: EntityKind['movement'] = []) => {
        const big = { id: 'big', size };
        const ball = (radius: number) => ({
            radius: radius / size,
            edge: 'bounce' as const,
            friction: 0.02,
        });
        const sim = createSimulation({
            version: 1,
            arena: { width: 30, height: 30 },
            counters: { hits: 0 },
            statuses: [big],
            kinds: [
                { id: 'hero', ...ball(1), movement },
                { id: 'ball', ...ball(1.4) },
                { id: 'post', radius: 1.8 / size },
            ],
            spawns: [
                { kind: 'hero', tick: 0, at: at(15, 25) },
                { kind: 'ball', tick: 0, at: at(9, 12) },
                { kind: 'ball', tick: 0, at: at(21, 9) },
                { kind: 'post', tick: 0, at: at(15, 15) },
                { kind: 'post', tick: 0, at: at(6, 20) },
            ],
            commands: [
                {
                    id: 'flick',
                    target: 'hero',
                    effects: [{ type: 'launch', side: 'first', speed: 5 }],
                },
            ],
            contacts: (['ball', 'post'] as const).flatMap((second) =>
                (['hero', 'ball'] as const).map((first) => ({
                    first,
                    second,
                    effects: [
                        { type: 'bounce', side: 'first', keep: 0.9 },
                        { type: 'push', side: 'first' },
                        ...(second === 'ball'
                            ? ([
                                  { type: 'bounce', side: 'second' },
                                  { type: 'push', side: 'second' },
                              ] as const)
                            : []),
                        { type: 'add', counter: 'hits', amount: 1 },
                    ] satisfies ContactEffect[],
                })),
            ),
            timers: ['hero', 'ball', 'post'].map((target) => ({
                at: 1,
                target,
                effects: [{ type: 'apply', side: 'first', status: 'big' }],
            })),
            outcomes: [],
        });
        sim.step();
        const path = [];
        for (let tick = 0; tick < 240; tick++) {
            const turn = Math.floor(tick / 12) * 2.2;
            const way = { x: Math.cos(turn), y: Math.sin(turn) };
            if (tick % 12 === 0)
                sim.order({ command: 'flick', target: 1, aim: way });
            path.push(sim.step({ x: 15 + 30 * way.x, y: 15 + 30 * way.y }));
        }
        expect(path[239].counters.hits).toBeGreaterThan(5);
        return path.flatMap(({ entities }) => entities.map(({ at }) => at));
    };
    const pointer = [{ type: 'pointer', speed: 5 }] as const;
    for (const movement of [[], pointer]) {
        const plain = run(1, movement);
        for (const size of [0.5, 4])
            for (const [index, { x, y }] of run(size, movement).entries()) {
                expect(x).toBeCloseTo(plain[index].x, 6);
                expect(y).toBeCloseTo(plain[index].y, 6);
            }
    }
});

test('drawing grows it smoothly over the tick', () => {
    const sim = game({});
    const before = sim.snapshot();
    const [hero] = interpolate(before, sim.step(), 0.5);
    expect(hero.radius).toBe(2);
});

test.each([0, 0.05, 11, '2'])('a size of %p is refused', (size) => {
    expect(() =>
        parseGameSpec({
            version: 1,
            arena: { width: 9, height: 9 },
            counters: {},
            statuses: [{ id: 'giant', size }],
            kinds: [],
            spawns: [],
            contacts: [],
            outcomes: [],
        }),
    ).toThrow('statuses[0].size');
});
