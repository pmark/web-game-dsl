import { createSimulation } from '../gamespec/simulation';
import {
    type EntityKind,
    type GameSpec,
    type Point,
    parseGameSpec,
} from '../gamespec/spec';
import { traceTicks } from '../gamespec/trace';

const base = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { hits: 0 },
    contacts: [],
    outcomes: [],
} satisfies Omit<GameSpec, 'kinds' | 'spawns'>;

const ignite = {
    first: 'hot',
    second: 'flammable',
    effects: [{ type: 'apply', side: 'second', status: 'burning' }],
} as const;
const place = (kind: string, x: number, y = 10, velocity?: Point) => ({
    kind,
    tick: 0,
    at: { x, y },
    ...(velocity && { velocity }),
});
const trace = (spec: GameSpec, ticks: number) =>
    traceTicks(createSimulation(spec), Array(ticks).fill(undefined));

describe('tags', () => {
    test('a rule that names a tag covers every kind with it, and no other', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'blade', radius: 5 },
                { id: 'imp', radius: 1, health: 2, tags: ['foe'] },
                { id: 'ogre', radius: 1, health: 3, tags: ['big', 'foe'] },
                { id: 'friend', radius: 1, health: 1 },
                // Damage passes over a tagged kind that has no health.
                { id: 'ghost', radius: 1, tags: ['foe'] },
            ],
            spawns: ['blade', 'imp', 'ogre', 'friend', 'ghost'].map((kind) =>
                place(kind, 10),
            ),
            contacts: [
                {
                    first: 'blade',
                    second: 'foe',
                    effects: [{ type: 'damage', side: 'second', amount: 1 }],
                },
            ],
        };
        expect(trace(spec, 4)).toEqual([
            '1: imp#2 hp 2→1, ogre#3 hp 3→2',
            '2: ogre#3 hp 2→1, -imp#2',
            '3: -ogre#3',
        ]);
    });

    test('seek and aim can target a tag', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'moth',
                    radius: 0.5,
                    movement: [
                        { type: 'seek', target: 'lit', range: 20, speed: 1 },
                    ],
                },
                {
                    id: 'tower',
                    radius: 0.5,
                    emitter: {
                        kind: 'dart',
                        cooldown: 1,
                        aim: { target: 'lit', range: 20, speed: 1 },
                    },
                },
                { id: 'dart', radius: 0.1, lifetime: 1 },
                { id: 'lamp', radius: 0.5, tags: ['lit'] },
                { id: 'rock', radius: 0.5 },
            ],
            spawns: [
                place('moth', 10),
                place('tower', 10, 5),
                place('rock', 9),
                place('lamp', 15),
            ],
        };
        const sim = createSimulation(spec);
        const { entities } = sim.step();
        expect(entities[0].at).toEqual({ x: 11, y: 10 });
        const dart = entities.find(({ kind }) => kind === 'dart');
        expect(dart).toBeDefined();
    });

    test('a pair that shares one tag is visited once', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'a', radius: 1, tags: ['thing'] },
                { id: 'b', radius: 1, tags: ['thing'] },
            ],
            spawns: [place('a', 10), place('b', 10)],
            contacts: [
                {
                    first: 'thing',
                    second: 'thing',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        };
        expect(trace(spec, 1)).toEqual(['1: hits 0→1']);
    });
});

describe('statuses', () => {
    const torch: EntityKind = { id: 'torch', radius: 1, tags: ['hot'] };
    const log: EntityKind = {
        id: 'log',
        radius: 1,
        health: 3,
        tags: ['flammable'],
    };
    const burning = {
        id: 'burning',
        duration: 5,
        tags: ['hot'],
        damage: { amount: 1, every: 2 },
    };

    test('fire spreads one touch per tick through a tag the status grants', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [burning],
            kinds: [torch, log],
            spawns: [
                place('torch', 2),
                place('log', 4),
                place('log', 6),
                place('log', 8),
                place('log', 12),
            ],
            contacts: [ignite],
        };
        const lines = trace(spec, 10);
        expect(lines).toEqual([
            '1: log#2 +burning',
            '2: log#3 +burning',
            '3: log#2 hp 3→2, log#4 +burning',
            '4: log#3 hp 3→2',
            '5: log#2 hp 2→1, log#4 hp 3→2',
            '6: log#3 hp 2→1',
            '7: log#4 hp 2→1, -log#2',
            '8: -log#3',
            '9: -log#4',
        ]);
        // The torch is out of reach of the last log, and the gap never closes.
        expect(lines.join()).not.toContain('log#5');
    });

    test('a status lasts its duration, and a renewal keeps its damage on beat', () => {
        const spec = (torchLife: number): GameSpec => ({
            ...base,
            statuses: [burning],
            kinds: [
                { ...torch, lifetime: torchLife },
                { ...log, health: 9 },
            ],
            spawns: [place('torch', 10), place('log', 10)],
            contacts: [ignite],
        });
        // One touch on tick 1.
        expect(trace(spec(2), 9)).toEqual([
            '1: log#2 +burning',
            '2: -torch#1',
            '3: log#2 hp 9→8',
            '5: log#2 hp 8→7',
            '6: log#2 -burning',
        ]);
        // Touched on ticks 1 to 4, so it ends 5 ticks after the last one.
        expect(trace(spec(5), 12)).toEqual([
            '1: log#2 +burning',
            '3: log#2 hp 9→8',
            '5: log#2 hp 8→7, -torch#1',
            '7: log#2 hp 7→6',
            '9: log#2 hp 6→5, log#2 -burning',
        ]);
    });

    test('a renewal on the last tick neither ends the status nor resets its beat', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [{ ...burning, duration: 1 }],
            kinds: [torch, { ...log, health: 9 }],
            spawns: [place('torch', 10), place('log', 10)],
            contacts: [ignite],
        };
        expect(trace(spec, 6)).toEqual([
            '1: log#2 +burning',
            '3: log#2 hp 9→8',
            '5: log#2 hp 8→7',
        ]);
    });

    test('status damage comes after proximity and skips what already left', () => {
        const spec = (
            effect: 'heal' | 'remove',
            ticks: number,
        ): readonly string[] =>
            trace(
                {
                    ...base,
                    statuses: [{ ...burning, damage: { amount: 1, every: 1 } }],
                    kinds: [
                        { ...torch, lifetime: 2 },
                        {
                            ...log,
                            health: 1,
                            drops: [
                                { on: 'defeat', kind: 'ash' },
                                { on: 'remove', kind: 'dust' },
                            ],
                        },
                        { id: 'ash', radius: 1 },
                        { id: 'dust', radius: 1 },
                        { id: 'hand', radius: 1 },
                    ],
                    spawns: [
                        place('torch', 10),
                        place('log', 10),
                        { ...place('hand', 10), tick: 2 },
                    ],
                    contacts: [ignite],
                    proximity: [
                        {
                            first: 'hand',
                            second: 'log',
                            range: 1,
                            enter: [
                                effect === 'heal'
                                    ? {
                                          type: 'heal',
                                          side: 'second',
                                          amount: 1,
                                      }
                                    : { type: 'remove', side: 'second' },
                            ],
                        },
                    ],
                },
                ticks,
            );
        // Removed first, so the fire can't turn it into a defeat.
        expect(spec('remove', 2)[1]).toBe(
            '2: +hand#3, +dust#4, -torch#1, -log#2',
        );
        // Healing comes first and is capped, so the fire still wins.
        expect(spec('heal', 2)[1]).toBe('2: +hand#3, +ash#4, -torch#1, -log#2');
    });

    test('heal passes over a tagged kind without health', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                { id: 'spring', radius: 1 },
                { id: 'rock', radius: 1, tags: ['thing'] },
                { ...log, tags: ['thing'] },
            ],
            spawns: [place('spring', 10), place('rock', 10)],
            contacts: [
                {
                    first: 'spring',
                    second: 'thing',
                    effects: [{ type: 'heal', side: 'second', amount: 1 }],
                },
            ],
        });
        expect(sim.step().entities[1]).not.toHaveProperty('health');
    });

    test('speed multiplies every movement rule but not launch velocity', () => {
        const walker = (
            id: string,
            movement: EntityKind['movement'],
        ): EntityKind => ({ id, radius: 0.5, tags: ['mover'], movement });
        const spec: GameSpec = {
            ...base,
            statuses: [
                { id: 'half', speed: 0.5 },
                { id: 'tenth', speed: 0.1 },
            ],
            kinds: [
                { id: 'field', radius: 9, lifetime: 2 },
                { id: 'post', radius: 0.5 },
                walker('hand', [{ type: 'pointer', speed: 2 }]),
                walker('guard', [{ type: 'patrol', axis: 'x', speed: 2 }]),
                walker('hunter', [
                    { type: 'seek', target: 'post', range: 40, speed: 2 },
                ]),
                walker('rabbit', [
                    { type: 'flee', target: 'post', range: 40, speed: 2 },
                ]),
                walker('stone', []),
            ],
            spawns: [
                place('field', 10),
                place('post', 10),
                place('hand', 6),
                place('guard', 6),
                place('hunter', 6),
                place('rabbit', 14),
                place('stone', 6, 10, { x: 2, y: 0 }),
            ],
            contacts: [
                {
                    first: 'field',
                    second: 'mover',
                    effects: [
                        { type: 'apply', side: 'second', status: 'half' },
                        { type: 'apply', side: 'second', status: 'tenth' },
                    ],
                },
            ],
        };
        const sim = createSimulation(spec);
        const xs = () =>
            Object.fromEntries(
                sim.snapshot().entities.map(({ kind, at }) => [kind, at.x]),
            );
        sim.step({ x: 19, y: 10 });
        const before = xs();
        sim.step();
        const after = xs();
        const moved = (kind: string) => after[kind] - before[kind];
        for (const kind of ['hand', 'guard', 'hunter', 'rabbit'])
            expect(moved(kind)).toBeCloseTo(0.1);
        expect(moved('stone')).toBe(2);
    });

    test('clears ends other statuses, and the later rule wins within a tick', () => {
        const spec = (order: readonly string[]): GameSpec => ({
            ...base,
            statuses: [burning, { id: 'wet', clears: ['burning'] }],
            kinds: [log, { id: 'spot', radius: 1 }],
            spawns: [place('log', 10), place('spot', 10)],
            contacts: order.map((status) => ({
                first: 'spot',
                second: 'log',
                effects: [{ type: 'apply', side: 'second', status } as const],
            })),
        });
        const held = (order: readonly string[]) =>
            createSimulation(spec(order)).step().entities[0].statuses;
        expect(held(['burning', 'wet'])).toEqual(['wet']);
        expect(held(['wet', 'burning'])).toEqual(['wet', 'burning']);
    });

    test("a status adds its drops after the kind's own, for the matching cause", () => {
        const spec: GameSpec = {
            ...base,
            statuses: [
                {
                    ...burning,
                    drops: [
                        { on: 'defeat', kind: 'smoke' },
                        { on: 'expire', kind: 'soot' },
                    ],
                },
            ],
            kinds: [
                torch,
                {
                    ...log,
                    health: 1,
                    drops: [{ on: 'defeat', kind: 'soot' }],
                },
                { id: 'smoke', radius: 1 },
                { id: 'soot', radius: 1 },
            ],
            spawns: [place('torch', 10), place('log', 10)],
            contacts: [ignite],
        };
        expect(trace(spec, 5)).toEqual([
            '1: log#2 +burning',
            '3: +soot#3, +smoke#4, -log#2',
        ]);
    });

    test('losing a tag ends a proximity pair without a leave, and regaining it enters again', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [{ id: 'lit', duration: 1, tags: ['glowing'] }],
            kinds: [
                { id: 'eye', radius: 0.5 },
                { id: 'bulb', radius: 0.5 },
                {
                    id: 'switch',
                    radius: 0.5,
                    emitter: { kind: 'pulse', cooldown: 4 },
                },
                { id: 'pulse', radius: 0.5, lifetime: 1 },
            ],
            spawns: [place('eye', 8), place('bulb', 10), place('switch', 10)],
            contacts: [
                {
                    first: 'pulse',
                    second: 'bulb',
                    effects: [{ type: 'apply', side: 'second', status: 'lit' }],
                },
            ],
            proximity: [
                {
                    first: 'eye',
                    second: 'glowing',
                    range: 5,
                    enter: [{ type: 'add', counter: 'hits', amount: 1 }],
                    leave: [{ type: 'add', counter: 'hits', amount: 100 }],
                },
            ],
        };
        const sim = createSimulation(spec);
        for (let i = 0; i < 10; i++) sim.step();
        expect(sim.snapshot().counters.hits).toBe(2);
    });

    test('reset clears statuses, and replays match', () => {
        const sim = createSimulation({
            ...base,
            statuses: [burning],
            kinds: [torch, log],
            spawns: [place('torch', 10), place('log', 10)],
            contacts: [ignite],
        });
        const run = () => Array.from({ length: 8 }, () => sim.step());
        const first = run();
        expect(first[0].entities[1].statuses).toEqual(['burning']);
        expect(sim.reset().entities[1]).not.toHaveProperty('statuses');
        expect(run()).toEqual(first);
    });
});

describe('spawn effect', () => {
    test('places a kind at the end of the tick, and it acts from the next one', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'dart', radius: 0.5 },
                { id: 'bell', radius: 0.5 },
                { id: 'note', radius: 0.5, lifetime: 2 },
            ],
            spawns: [place('dart', 8), place('bell', 9)],
            contacts: [
                {
                    first: 'dart',
                    second: 'bell',
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'spawn', side: 'second', kind: 'note' },
                    ],
                },
                {
                    first: 'note',
                    second: 'bell',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
        };
        const sim = createSimulation(spec);
        const { entities } = sim.step();
        expect(entities.at(-1)).toMatchObject({
            kind: 'note',
            at: { x: 9, y: 10 },
        });
        sim.reset();
        expect(traceTicks(sim, [undefined, undefined, undefined])).toEqual([
            '1: +note#3, -dart#1',
            '2: hits 0→1',
            '3: -note#3',
        ]);
    });
});

describe('limits', () => {
    const doubling: EntityKind = {
        id: 'cell',
        radius: 0.5,
        lifetime: 1,
        drops: [
            { on: 'expire', kind: 'cell' },
            { on: 'expire', kind: 'cell' },
        ],
    };
    const counts = (limits: GameSpec['limits'], ticks: number) => {
        const sim = createSimulation({
            ...base,
            ...(limits && { limits }),
            kinds: [doubling, { id: 'late', radius: 0.5 }],
            spawns: [place('cell', 10), { ...place('late', 10), tick: 5 }],
        });
        return Array.from({ length: ticks }, () => sim.step().entities.length);
    };

    test('entities caps growth but never a scheduled spawn', () => {
        expect(counts(undefined, 6)).toEqual([2, 4, 8, 16, 33, 65]);
        // The late arrival takes a place that a birth then can't have.
        expect(counts({ entities: 10 }, 6)).toEqual([2, 4, 8, 10, 10, 10]);
        expect(counts({ entities: 1 }, 6)).toEqual([1, 1, 1, 1, 1, 1]);
    });

    test('chain ends a line of births after that many generations', () => {
        expect(counts({ chain: 3 }, 6)).toEqual([2, 4, 8, 0, 1, 1]);
    });

    test('both limits apply to spawn effects, and entities to emitters', () => {
        const count = (kind: string, limits: GameSpec['limits']) => {
            const sim = createSimulation({
                ...base,
                limits,
                kinds: [
                    { id: 'wall', radius: 1, tags: ['still'] },
                    { id: 'seed', radius: 1 },
                    {
                        id: 'nozzle',
                        radius: 1,
                        emitter: { kind: 'drip', cooldown: 1 },
                    },
                    { id: 'drip', radius: 1 },
                ],
                spawns: [place('wall', 10), place(kind, 10)],
                contacts: [
                    {
                        first: 'wall',
                        second: 'seed',
                        effects: [
                            { type: 'spawn', side: 'second', kind: 'seed' },
                            { type: 'spawn', side: 'second', kind: 'seed' },
                            { type: 'remove', side: 'second' },
                        ],
                    },
                ],
            });
            for (let i = 0; i < 6; i++) sim.step();
            return sim.snapshot().entities.length;
        };
        // Seeds double every tick, next to the wall.
        expect(count('seed', {})).toBe(65);
        expect(count('seed', { entities: 10 })).toBe(10);
        expect(count('seed', { chain: 3 })).toBe(1);
        expect(count('nozzle', { entities: 4 })).toBe(4);
        expect(count('nozzle', {})).toBe(8);
    });

    test('shots carry the generation of whatever fired them', () => {
        const puffs = (chain: number) => {
            const sim = createSimulation({
                ...base,
                limits: { chain },
                kinds: [
                    {
                        id: 'crate',
                        radius: 0.5,
                        lifetime: 1,
                        drops: [{ on: 'expire', kind: 'turret' }],
                    },
                    {
                        id: 'turret',
                        radius: 0.5,
                        emitter: { kind: 'shot', cooldown: 1 },
                    },
                    {
                        id: 'shot',
                        radius: 0.5,
                        lifetime: 1,
                        drops: [{ on: 'expire', kind: 'puff' }],
                    },
                    { id: 'puff', radius: 0.5 },
                ],
                spawns: [place('crate', 10)],
            });
            for (let i = 0; i < 6; i++) sim.step();
            return sim.snapshot().entities.filter(({ kind }) => kind === 'puff')
                .length;
        };
        // The turret is one birth from the crate, so its shots' puffs are two.
        expect(puffs(1)).toBe(0);
        expect(puffs(2)).toBeGreaterThan(0);
    });
});

describe('links', () => {
    const post: EntityKind = { id: 'post', radius: 0.5 };
    const at = (sim: ReturnType<typeof createSimulation>, kind: string) =>
        sim
            .snapshot()
            .entities.filter((entity) => entity.kind === kind)
            .map(({ at }) => at);

    test('orbiters start evenly spaced and circle where the owner has moved to', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                {
                    id: 'hero',
                    radius: 0.5,
                    movement: [{ type: 'pointer', speed: 1 }],
                    carries: [{ kind: 'orb', count: 2 }],
                },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: 4 }],
                },
            ],
            spawns: [place('hero', 8)],
        });
        const [right, left] = at(sim, 'orb');
        expect(right).toEqual({ x: 11, y: 10 });
        expect(left.x).toBeCloseTo(5);
        // A quarter turn later, around x 9 rather than the old x 8.
        sim.step({ x: 12, y: 10 });
        const [below, above] = at(sim, 'orb');
        expect(below.x).toBeCloseTo(9);
        expect(below.y).toBeCloseTo(13);
        expect(above.x).toBeCloseTo(9);
        expect(above.y).toBeCloseTo(7);
    });

    test('a negative period turns the other way', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                { ...post, carries: [{ kind: 'orb' }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: -4 }],
                },
            ],
            spawns: [place('post', 10)],
        });
        sim.step();
        expect(at(sim, 'orb')[0].y).toBeCloseTo(7);
    });

    test('follow stops at its distance, and rules in order make a guard on a leash', () => {
        const guard = (foe: Point | undefined) => {
            const sim = createSimulation({
                ...base,
                kinds: [
                    {
                        id: 'hero',
                        radius: 0.5,
                        movement: [{ type: 'pointer', speed: 9 }],
                        carries: [{ kind: 'dog' }],
                    },
                    {
                        id: 'dog',
                        radius: 0.5,
                        movement: [
                            { type: 'follow', distance: 6, speed: 2 },
                            {
                                type: 'seek',
                                target: 'foe',
                                range: 4,
                                speed: 1,
                                around: 'owner',
                            },
                            { type: 'follow', distance: 2, speed: 1 },
                        ],
                    },
                    { id: 'foe', radius: 0.5 },
                ],
                spawns: [
                    place('hero', 2),
                    ...(foe ? [place('foe', foe.x, foe.y)] : []),
                ],
            });
            const xs = [];
            for (let i = 0; i < 12; i++) {
                sim.step({ x: 11, y: 10 });
                xs.push(at(sim, 'dog')[0].x);
            }
            return xs;
        };
        // Runs at 2 until it is within 6, walks at 1, and heels at 2.
        expect(guard(undefined)).toEqual([2, 4, 5, 6, 7, 8, 9, 9, 9, 9, 9, 9]);
        // 4 from the hero is in range, although the dog starts 13 away from it.
        expect(guard({ x: 15, y: 10 }).at(-1)).toBe(14);
        // Nearer to the dog on the way, but nobody the hero needs guarding from.
        expect(guard({ x: 6, y: 10 }).at(-1)).toBe(9);
    });

    test('a lost one returns to its place after the wait, in step with the rest', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { ...post, carries: [{ kind: 'orb', count: 2, return: 3 }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: 40 }],
                },
                { id: 'mine', radius: 0.5, lifetime: 2 },
            ],
            spawns: [place('post', 10), place('mine', 13)],
            contacts: [
                {
                    first: 'mine',
                    second: 'orb',
                    effects: [{ type: 'remove', side: 'second' }],
                },
            ],
        };
        expect(trace(spec, 8)).toEqual([
            '1: -orb#2',
            '2: -mine#4',
            '4: +orb#5',
        ]);
        const sim = createSimulation(spec);
        for (let i = 0; i < 9; i++) sim.step();
        const [first, second] = at(sim, 'orb');
        expect(first.x + second.x).toBeCloseTo(20);
        expect(first.y + second.y).toBeCloseTo(20);
    });

    test('a replacement fits the gap even if the owner came late and the rest were slowed', () => {
        const sim = createSimulation({
            ...base,
            statuses: [{ id: 'slow', speed: 0.5 }],
            kinds: [
                { ...post, carries: [{ kind: 'orb', count: 2, return: 3 }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 3, period: 16 }],
                },
                { id: 'fog', radius: 9 },
                { id: 'mine', radius: 0.5, lifetime: 2 },
            ],
            spawns: [
                { ...place('post', 10), tick: 5 },
                place('fog', 10),
                { ...place('mine', 7.5, 8.3), tick: 6 },
            ],
            contacts: [
                {
                    first: 'fog',
                    second: 'orb',
                    effects: [
                        { type: 'apply', side: 'second', status: 'slow' },
                    ],
                },
                {
                    first: 'mine',
                    second: 'orb',
                    effects: [{ type: 'remove', side: 'second' }],
                },
            ],
        });
        const counts = [];
        for (let i = 0; i < 11; i++) {
            sim.step();
            counts.push(at(sim, 'orb').length);
        }
        expect(counts).toEqual([0, 0, 0, 0, 2, 1, 1, 1, 2, 2, 2]);
        const [first, second] = at(sim, 'orb');
        // Opposite, but for the one tick before the fog slows the new one.
        expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeCloseTo(
            6,
            1,
        );
    });

    test('an orbiter born past the wall starts on its orbit', () => {
        const sim = createSimulation({
            ...base,
            kinds: [
                { ...post, carries: [{ kind: 'orb', count: 2 }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 4, period: 40 }],
                },
            ],
            spawns: [place('post', 1)],
        });
        expect(at(sim, 'orb')[1].x).toBeCloseTo(-3);
    });

    test('without a wait it never returns', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                { ...post, carries: [{ kind: 'spark' }] },
                { id: 'spark', radius: 0.5, lifetime: 1 },
            ],
            spawns: [place('post', 10)],
        };
        expect(trace(spec, 9)).toEqual(['1: -spark#2']);
    });

    test('what is carried leaves with its owner, all the way down, as a removal', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'ship',
                    radius: 0.5,
                    lifetime: 2,
                    carries: [{ kind: 'crew' }],
                },
                {
                    id: 'crew',
                    radius: 0.5,
                    carries: [{ kind: 'hat' }],
                    drops: [{ on: 'remove', kind: 'raft' }],
                },
                { id: 'hat', radius: 0.5 },
                { id: 'raft', radius: 0.5 },
            ],
            spawns: [place('ship', 10)],
        };
        expect(trace(spec, 3)).toEqual([
            '2: +raft#4, -ship#1, -crew#2, -hat#3',
        ]);
    });

    test('any kind can carry, statuses slow an orbit, and the entity limit holds', () => {
        const spec = (entities: number): GameSpec => ({
            ...base,
            limits: { entities },
            statuses: [{ id: 'slow', speed: 0.5 }],
            kinds: [
                { ...post, carries: [{ kind: 'orb', count: 5, return: 1 }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 2, period: 8 }],
                },
                { id: 'fog', radius: 9 },
            ],
            spawns: [place('post', 10), place('fog', 10)],
            contacts: [
                {
                    first: 'fog',
                    second: 'orb',
                    effects: [
                        { type: 'apply', side: 'second', status: 'slow' },
                    ],
                },
            ],
        });
        const sim = createSimulation(spec(4));
        // One place short of the cap goes to the scheduled fog.
        expect(at(sim, 'orb')).toHaveLength(3);
        sim.step();
        const before = at(sim, 'orb')[0];
        sim.step();
        const after = at(sim, 'orb')[0];
        const angle = (p: Point) => Math.atan2(p.y - 10, p.x - 10);
        expect(angle(after) - angle(before)).toBeCloseTo(Math.PI / 8);
        expect(at(sim, 'orb')).toHaveLength(3);
        expect(at(createSimulation(spec(20)), 'orb')).toHaveLength(5);
    });

    test.each([
        [
            'a kind that carries itself',
            [{ ...post, carries: [{ kind: 'post' }] }],
        ],
        [
            'a loop of carriers',
            [
                { ...post, carries: [{ kind: 'b' }] },
                { id: 'b', radius: 1, carries: [{ kind: 'post' }] },
            ],
        ],
        ['an unknown carried kind', [{ ...post, carries: [{ kind: 'x' }] }]],
        [
            'a count of zero',
            [
                { ...post, carries: [{ kind: 'b', count: 0 }] },
                { id: 'b', radius: 1 },
            ],
        ],
        [
            'a link rule on a kind nobody carries',
            [
                {
                    ...post,
                    movement: [{ type: 'follow', distance: 1, speed: 1 }],
                },
            ],
        ],
        [
            'an orbit that never turns',
            [
                { ...post, carries: [{ kind: 'b' }] },
                {
                    id: 'b',
                    radius: 1,
                    movement: [{ type: 'orbit', distance: 1, period: 0 }],
                },
            ],
        ],
        [
            'an orbit too fast to follow',
            [
                { ...post, carries: [{ kind: 'b' }] },
                {
                    id: 'b',
                    radius: 1,
                    movement: [{ type: 'orbit', distance: 1, period: 1e-320 }],
                },
            ],
        ],
        [
            'an orbit too wide to measure',
            [
                { ...post, carries: [{ kind: 'b' }] },
                {
                    id: 'b',
                    radius: 1,
                    movement: [{ type: 'orbit', distance: 1.7e308, period: 9 }],
                },
            ],
        ],
        [
            'more carried entities than a room can hold',
            [
                { ...post, carries: [{ kind: 'b', count: 1e10 }] },
                { id: 'b', radius: 1 },
            ],
        ],
    ])('rejects %s', (_, kinds) => {
        expect(() => parseGameSpec({ ...base, kinds, spawns: [] })).toThrow(
            /Invalid GameSpec/,
        );
    });
});

describe('validation', () => {
    const valid = {
        ...base,
        statuses: [{ id: 'burning', tags: ['hot'] }],
        kinds: [
            { id: 'log', radius: 1, tags: ['flammable'] },
            { id: 'rock', radius: 1 },
        ],
        spawns: [],
    };
    const effect = (value: object, second = 'flammable') => ({
        ...valid,
        contacts: [{ first: 'log', second, effects: [value] }],
    });

    test('accepts a tag from a kind or a status, wherever a selector goes', () => {
        expect(() =>
            parseGameSpec({
                ...valid,
                proximity: [{ first: 'hot', second: 'flammable', range: 1 }],
            }),
        ).not.toThrow();
    });

    test.each([
        ['an unknown tag', effect({ type: 'remove', side: 'first' }, 'wet')],
        [
            'a tag that repeats a kind name',
            {
                ...valid,
                kinds: [...valid.kinds, { id: 'x', radius: 1, tags: ['log'] }],
            },
        ],
        [
            'a status tag that repeats a kind name',
            { ...valid, statuses: [{ id: 'burning', tags: ['rock'] }] },
        ],
        [
            'an unknown status',
            effect({ type: 'apply', side: 'first', status: 'x' }),
        ],
        [
            'an unknown spawn',
            effect({ type: 'spawn', side: 'first', kind: 'x' }),
        ],
        [
            'a tag where a kind is needed',
            effect({ type: 'spawn', side: 'first', kind: 'hot' }),
        ],
        [
            'damage to a tag without any health',
            effect({ type: 'damage', side: 'second', amount: 1 }),
        ],
        [
            'a repeated status',
            { ...valid, statuses: [{ id: 'a' }, { id: 'a' }] },
        ],
        ['a negative speed', { ...valid, statuses: [{ id: 'a', speed: -1 }] }],
        [
            'an unknown clears',
            { ...valid, statuses: [{ id: 'a', clears: ['b'] }] },
        ],
        [
            'an unknown status drop',
            {
                ...valid,
                statuses: [{ id: 'a', drops: [{ on: 'remove', kind: 'x' }] }],
            },
        ],
        ['a limit of zero', { ...valid, limits: { entities: 0 } }],
        ['an unknown limit', { ...valid, limits: { depth: 2 } }],
    ])('rejects %s', (_, spec) => {
        expect(() => parseGameSpec(spec)).toThrow(/Invalid GameSpec/);
    });
});

describe('abilities from a status', () => {
    /** A hero who touches a pickup at tick 1 and holds `power` for 4 ticks. */
    const pickup = (power: object, more: readonly EntityKind[] = []) =>
        ({
            ...base,
            statuses: [{ id: 'power', duration: 4, ...power }],
            kinds: [
                { id: 'hero', radius: 1 },
                { id: 'gem', radius: 1 },
                ...more,
            ],
            spawns: [place('hero', 10), place('gem', 10)],
            contacts: [
                {
                    first: 'hero',
                    second: 'gem',
                    effects: [
                        { type: 'apply', side: 'first', status: 'power' },
                        { type: 'remove', side: 'second' },
                    ],
                },
            ],
        }) as GameSpec;

    test('an emitter starts its cooldown with the status and stops with it', () => {
        const spark = { id: 'spark', radius: 0.1, lifetime: 1 };
        expect(
            trace(
                pickup({ emitter: { kind: 'spark', cooldown: 2 } }, [spark]),
                9,
            ),
        ).toEqual([
            '1: hero#1 +power, -gem#2',
            '3: +spark#3',
            '4: -spark#3',
            '5: hero#1 -power, +spark#4',
            '6: -spark#4',
        ]);
    });

    test('it shoots beside the kind’s own emitter, and renewing keeps the beat', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [
                {
                    id: 'armed',
                    duration: 2,
                    emitter: { kind: 'fast', cooldown: 3 },
                },
            ],
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    emitter: { kind: 'slow', cooldown: 4 },
                },
                { id: 'aura', radius: 1 },
                { id: 'fast', radius: 0.1, lifetime: 1 },
                { id: 'slow', radius: 0.1, lifetime: 1 },
            ],
            spawns: [place('hero', 10), place('aura', 10)],
            contacts: [
                {
                    first: 'aura',
                    second: 'hero',
                    effects: [
                        { type: 'apply', side: 'second', status: 'armed' },
                    ],
                },
            ],
        };
        // The status began at 1, so its shots come at 4, 7 and 10.
        expect(
            trace(spec, 10).filter((line) => /\+(fast|slow)/.test(line)),
        ).toEqual([
            '4: +slow#3, +fast#4',
            '7: +fast#5',
            '8: +slow#6, -fast#5',
            '10: +fast#7',
        ]);
    });

    test('its movement overrules the kind’s, and the newest status goes first', () => {
        const push = (id: string, speed: number) => ({
            id,
            duration: id === 'long' ? 6 : 2,
            movement: [
                { type: 'seek', target: 'post', range: 40, speed } as const,
            ],
        });
        const sim = createSimulation({
            ...base,
            statuses: [push('long', 1), push('short', 2)],
            kinds: [
                {
                    id: 'walker',
                    radius: 0.5,
                    movement: [
                        { type: 'flee', target: 'post', range: 40, speed: 0.5 },
                    ],
                },
                { id: 'post', radius: 0.5 },
                { id: 'a', radius: 0.5, lifetime: 2 },
                { id: 'b', radius: 0.5, lifetime: 2 },
            ],
            spawns: [
                place('walker', 10),
                place('post', 0.5),
                place('a', 10),
                { ...place('b', 9), tick: 2 },
            ],
            contacts: [
                ['a', 'long'],
                ['b', 'short'],
            ].map(([first, status]) => ({
                first,
                second: 'walker',
                effects: [{ type: 'apply', side: 'second', status } as const],
            })),
        });
        const steps = [];
        let x = 10;
        for (let i = 0; i < 9; i++) {
            const now = sim.step().entities[0].at.x;
            steps.push(now - x);
            x = now;
        }
        expect(steps).toEqual([0.5, -1, -2, -2, -1, -1, -1, 0.5, 0.5]);
    });

    test('a granted patrol keeps its own heading and starts inside the arena', () => {
        const xs = (
            speed: number,
            kind: Partial<EntityKind>,
            x: number,
            velocity?: Point,
        ) => {
            const spec = pickup({
                movement: [{ type: 'patrol', axis: 'x', speed }],
            });
            const sim = createSimulation({
                ...spec,
                kinds: [{ id: 'hero', radius: 1, ...kind }, spec.kinds[1]],
                spawns: [place('hero', x, 10, velocity), place('gem', x)],
            });
            return Array.from({ length: 7 }, () => sim.step().entities[0].at.x);
        };
        // Right at 1, then left at 2 while the status lasts, then right again.
        const walk = { type: 'patrol', axis: 'x', speed: 1 } as const;
        expect(xs(-2, { movement: [walk] }, 10)).toEqual([
            11, 9, 7, 5, 3, 4, 5,
        ]);
        // A shot at 20 is past the wall at 19, so it starts from the wall.
        expect(xs(-2, {}, 19, { x: 1, y: 0 }).slice(0, 3)).toEqual([
            20, 17, 15,
        ]);
    });

    test('granted rules that can’t apply leave the kind’s own in charge', () => {
        const spec = pickup({
            movement: [
                { type: 'orbit', distance: 3, period: 8 },
                { type: 'follow', distance: 1, speed: 1 },
                {
                    type: 'seek',
                    target: 'tree',
                    range: 40,
                    speed: 2,
                    around: 'owner',
                },
                { type: 'seek', target: 'tree', range: 1, speed: 2 },
            ],
        });
        const sim = createSimulation({
            ...spec,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    movement: [{ type: 'patrol', axis: 'x', speed: 1 }],
                },
                spec.kinds[1],
                { id: 'tree', radius: 0.5 },
            ],
            spawns: [...spec.spawns, place('tree', 10, 2)],
        });
        const xs = Array.from({ length: 4 }, () => sim.step().entities[0].at.x);
        expect(xs).toEqual([11, 12, 13, 14]);
    });

    test('swapping statuses makes room for all the new one carries', () => {
        const orb: EntityKind = {
            id: 'orb',
            radius: 0.2,
            carries: [{ kind: 'moon', count: 2 }],
        };
        const carries = [{ kind: 'orb' }];
        const spec: GameSpec = {
            ...base,
            limits: { entities: 6 },
            statuses: [
                { id: 'fire', carries },
                { id: 'ice', carries, clears: ['fire'] },
            ],
            kinds: [
                { id: 'hero', radius: 1 },
                { id: 'a', radius: 1, lifetime: 2 },
                { id: 'b', radius: 1 },
                orb,
                { id: 'moon', radius: 0.1 },
            ],
            spawns: [
                place('hero', 10),
                place('a', 10),
                { ...place('b', 10), tick: 3 },
            ],
            contacts: [
                ['a', 'fire'],
                ['b', 'ice'],
            ].map(([first, status]) => ({
                first,
                second: 'hero',
                effects: [{ type: 'apply', side: 'second', status } as const],
            })),
        };
        const sim = createSimulation(spec);
        const moons = () =>
            sim.step().entities.filter(({ kind }) => kind === 'moon').length;
        expect([moons(), moons(), moons()]).toEqual([2, 2, 2]);
    });

    test('a helper due back as the status ends stays away', () => {
        const spec = pickup({ carries: [{ kind: 'orb', return: 3 }] }, [
            {
                id: 'orb',
                radius: 0.5,
                lifetime: 1,
                drops: [{ on: 'remove', kind: 'dust' }],
            },
            { id: 'dust', radius: 0.2 },
        ]);
        expect(trace(spec, 7)).toEqual([
            '1: hero#1 +power, +orb#3, -gem#2',
            '2: -orb#3',
            '5: hero#1 -power',
        ]);
    });

    test('helpers that a status sends into orbit are spaced evenly', () => {
        const spec = pickup({
            tags: ['held'],
            movement: [{ type: 'orbit', distance: 3, period: 8 }],
        });
        const sim = createSimulation({
            ...spec,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    carries: [{ kind: 'pet', count: 2 }],
                },
                spec.kinds[1],
                { id: 'pet', radius: 0.5 },
            ],
            contacts: [
                {
                    first: 'gem',
                    second: 'pet',
                    effects: [
                        { type: 'apply', side: 'second', status: 'power' },
                    ],
                },
            ],
        });
        sim.step();
        const pets = sim
            .step()
            .entities.filter(({ kind }) => kind === 'pet')
            .map(({ at }) => at);
        expect(pets[0].x + pets[1].x).toBeCloseTo(20);
        expect(Math.hypot(pets[0].x - 10, pets[0].y - 10)).toBeCloseTo(3);
    });

    test('what it carries arrives and leaves with it, and leaves drops', () => {
        const orb: EntityKind = {
            id: 'orb',
            radius: 0.5,
            movement: [{ type: 'orbit', distance: 3, period: 8 }],
            drops: [{ on: 'remove', kind: 'dust' }],
            carries: [{ kind: 'moon' }],
        };
        const spec = pickup({ carries: [{ kind: 'orb', count: 2 }] }, [
            orb,
            { id: 'moon', radius: 0.2 },
            { id: 'dust', radius: 0.2 },
        ]);
        expect(trace(spec, 7)).toEqual([
            '1: hero#1 +power, +orb#3, +moon#4, +orb#5, +moon#6, -gem#2',
            '5: hero#1 -power, +dust#7, +dust#8, -orb#3, -moon#4, -orb#5, -moon#6',
        ]);
        const sim = createSimulation(spec);
        for (let i = 0; i < 3; i++) sim.step();
        const orbs = sim
            .snapshot()
            .entities.filter(({ kind }) => kind === 'orb')
            .map(({ at }) => at);
        expect(orbs[0].y).toBeCloseTo(13);
        expect(orbs[1].y).toBeCloseTo(7);
    });

    test('it leaves what the kind carries alone, and replaces its own losses', () => {
        const spec: GameSpec = {
            ...pickup(
                { duration: 6, carries: [{ kind: 'spark', return: 2 }] },
                [
                    { id: 'spark', radius: 0.1, lifetime: 1 },
                    { id: 'pet', radius: 0.1 },
                ],
            ),
        };
        const kinds = spec.kinds.map((kind) =>
            kind.id === 'hero' ? { ...kind, carries: [{ kind: 'pet' }] } : kind,
        );
        expect(trace({ ...spec, kinds }, 12)).toEqual([
            '1: hero#1 +power, +spark#4, -gem#3',
            '2: -spark#4',
            '4: +spark#5',
            '5: -spark#5',
            '7: hero#1 -power',
        ]);
    });

    test('a status cleared and applied again in one tick starts its abilities afresh', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [
                { id: 'lit', carries: [{ kind: 'orb' }] },
                { id: 'wet', duration: 1, clears: ['lit'] },
            ],
            kinds: [
                { id: 'hero', radius: 1 },
                { id: 'rain', radius: 1, lifetime: 3 },
                { id: 'lamp', radius: 1 },
                { id: 'orb', radius: 0.1 },
            ],
            spawns: [
                place('hero', 10),
                place('lamp', 10),
                { ...place('rain', 10), tick: 2 },
            ],
            contacts: [
                ['rain', 'wet'],
                ['lamp', 'lit'],
            ].map(([first, status]) => ({
                first,
                second: 'hero',
                effects: [{ type: 'apply', side: 'second', status } as const],
            })),
        };
        const sim = createSimulation(spec);
        const orbs = [];
        for (let i = 0; i < 5; i++)
            orbs.push(
                sim
                    .step()
                    .entities.filter(({ kind }) => kind === 'orb')
                    .map(({ id }) => id),
            );
        expect(orbs).toEqual([[3], [5], [6], [7], [7]]);
    });

    test.each([
        ['an unknown emitted kind', { emitter: { kind: 'x', cooldown: 1 } }],
        ['an unknown carried kind', { carries: [{ kind: 'x' }] }],
        [
            'an unknown target',
            { movement: [{ type: 'seek', target: 'x', range: 1, speed: 1 }] },
        ],
        [
            'an unknown aim',
            {
                emitter: {
                    kind: 'gem',
                    cooldown: 1,
                    aim: { target: 'x', range: 1, speed: 1 },
                },
            },
        ],
    ])('rejects %s', (_, power) => {
        expect(() => parseGameSpec(pickup(power))).toThrow(/Invalid GameSpec/);
    });
});
