import { type Order, createSimulation } from '../gamespec/simulation';
import {
    type ContactEffect,
    type EntityKind,
    type GameSpec,
    parseGameSpec,
} from '../gamespec/spec';
import { describeChanges } from '../gamespec/trace';

const at = { x: 10, y: 10 };
const become = (kind: string): ContactEffect => ({
    type: 'become',
    side: 'first',
    kind,
});

/** A pad that can be built on, upgraded and sold again. */
const towers: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { gold: 12 },
    states: ['plan', 'fight'],
    statuses: [{ id: 'wet' }, { id: 'lit', carries: [{ kind: 'moon' }] }],
    kinds: [
        { id: 'pad', radius: 1 },
        {
            id: 'tower',
            radius: 1,
            health: 4,
            tags: ['built'],
            emitter: { kind: 'shot', cooldown: 3 },
        },
        {
            id: 'fort',
            radius: 1,
            health: 10,
            tags: ['built'],
            carries: [{ kind: 'guard' }],
        },
        { id: 'shot', radius: 0.1, lifetime: 1 },
        { id: 'guard', radius: 0.1 },
        { id: 'moon', radius: 0.1 },
        { id: 'rock', radius: 1 },
    ],
    spawns: [{ kind: 'pad', tick: 0, at }],
    contacts: [],
    commands: [
        {
            id: 'build',
            target: 'pad',
            cost: { counter: 'gold', amount: 5 },
            effects: [become('tower')],
        },
        {
            id: 'upgrade',
            target: 'tower',
            cost: { counter: 'gold', amount: 6 },
            effects: [become('fort')],
        },
        {
            id: 'sell',
            target: 'built',
            effects: [
                become('pad'),
                { type: 'add', counter: 'gold', amount: 3 },
            ],
        },
        {
            id: 'retreat',
            target: 'built',
            state: 'fight',
            effects: [{ type: 'remove', side: 'first' }],
        },
    ],
    outcomes: [],
};

/** Plays the orders of each tick and describes what changed. */
function trace(spec: GameSpec, turns: readonly (readonly Order[])[]) {
    const sim = createSimulation(spec);
    let before = sim.snapshot();
    return turns.flatMap((orders) => {
        orders.forEach(sim.order);
        const after = sim.step();
        const changes = describeChanges(before, after);
        before = after;
        return changes.length ? [`${after.tick}: ${changes.join(', ')}`] : [];
    });
}
const to = (command: string, target = 1): Order => ({ command, target });

test('build, upgrade and sell keep one entity, and each has its price', () => {
    expect(
        trace(towers, [
            [to('build')],
            [],
            [to('upgrade')],
            [to('sell')],
            [to('sell')],
        ]),
    ).toEqual([
        '1: pad#1→tower, tower#1 hp undefined→4, gold 12→7',
        '3: tower#1→fort, fort#1 hp 4→10, +guard#2, gold 7→1',
        '4: fort#1→pad, pad#1 hp 10→undefined, -guard#2, gold 1→4',
    ]);
});

test('an order that can’t work costs nothing, and `can` says so first', () => {
    const sim = createSimulation(towers);
    expect(sim.can(to('build'))).toBe(true);
    // The wrong kind, nobody, the wrong state.
    expect(sim.can(to('upgrade'))).toBe(false);
    expect(sim.can(to('build', 99))).toBe(false);
    expect(sim.can(to('retreat'))).toBe(false);
    expect(
        trace({ ...towers, counters: { gold: 4 } }, [
            [to('build'), to('upgrade'), to('build', 99)],
        ]),
    ).toEqual([]);
    expect(() => sim.can(to('dance'))).toThrow('Unknown command dance');
    expect(() => sim.order(to('dance'))).toThrow(TypeError);
});

test('a double tap pays once, and one tick can’t overspend', () => {
    expect(trace(towers, [[to('build'), to('build')]])[0]).toContain(
        'gold 12→7',
    );
    const spec: GameSpec = {
        ...towers,
        counters: { gold: 9 },
        spawns: [
            { kind: 'pad', tick: 0, at },
            { kind: 'pad', tick: 0, at: { x: 4, y: 4 } },
        ],
    };
    expect(trace(spec, [[to('build', 1), to('build', 2)]])).toEqual([
        '1: pad#1→tower, tower#1 hp undefined→4, gold 9→4',
    ]);
});

test('a command can wait for a state', () => {
    const spec: GameSpec = {
        ...towers,
        transitions: [{ to: 'fight', when: { type: 'tick', atLeast: 2 } }],
    };
    expect(
        trace(spec, [[to('build')], [to('retreat')], [to('retreat')]]).slice(1),
    ).toEqual(['2: state plan→fight', '3: -tower#1']);
});

describe('becoming another kind', () => {
    const touch = (
        kinds: readonly EntityKind[],
        effects: readonly ContactEffect[],
        lifetime = 1,
    ): GameSpec => ({
        ...towers,
        states: undefined,
        commands: undefined,
        kinds: [
            { id: 'rune', radius: 1, lifetime: lifetime + 1 },
            ...kinds,
            { id: 'moon', radius: 0.1 },
        ],
        spawns: [
            { kind: 'worm', tick: 0, at },
            { kind: 'rune', tick: 0, at },
        ],
        contacts: [{ first: 'worm', second: 'rune', effects }],
    });
    const parse = (spec: GameSpec) =>
        JSON.parse(JSON.stringify(spec)) as GameSpec;

    test('it keeps damage and statuses, and restarts its timers', () => {
        const spec = touch(
            [
                { id: 'worm', radius: 1, health: 5, lifetime: 3 },
                {
                    id: 'moth',
                    radius: 1,
                    health: 9,
                    lifetime: 3,
                    emitter: { kind: 'moon', cooldown: 2 },
                },
            ],
            [
                { type: 'damage', side: 'first', amount: 2 },
                { type: 'apply', side: 'first', status: 'lit' },
                become('moth'),
            ],
        );
        expect(trace(parse(spec), [[], [], [], [], []])).toEqual([
            '1: worm#1→moth, moth#1 hp 5→7, moth#1 +lit, +moon#3',
            '2: -rune#2',
            '3: +moon#4',
            '4: -moth#1, -moon#3',
        ]);
    });

    test('turning into something weak leaves it alive', () => {
        const spec = touch(
            [
                { id: 'worm', radius: 1, health: 9 },
                { id: 'egg', radius: 1, health: 2 },
            ],
            [{ type: 'damage', side: 'first', amount: 6 }, become('egg')],
        );
        expect(trace(parse(spec), [[]])).toEqual([
            '1: worm#1→egg, egg#1 hp 9→1',
        ]);
    });

    test('several rules in one tick turn it once, and pay for nothing extra', () => {
        const spec = touch(
            [
                { id: 'worm', radius: 1 },
                { id: 'mech', radius: 1, carries: [{ kind: 'shield' }] },
                {
                    id: 'shield',
                    radius: 0.1,
                    drops: [{ on: 'remove', counter: 'gold', amount: 5 }],
                },
            ],
            [become('moon'), become('mech'), become('mech')],
        );
        expect(trace(parse(spec), [[]])).toEqual(['1: worm#1→mech, +shield#3']);
    });

    test('a touch that lasts turns it only once', () => {
        const spec = touch(
            [
                { id: 'worm', radius: 1, tags: ['bug'] },
                {
                    id: 'moth',
                    radius: 1,
                    tags: ['bug'],
                    emitter: { kind: 'moon', cooldown: 3 },
                },
            ],
            [],
            5,
        );
        const contacts = [
            { first: 'bug', second: 'rune', effects: [become('moth')] },
        ];
        expect(trace(parse({ ...spec, contacts }), [[], [], [], []])).toEqual([
            '1: worm#1→moth',
            '4: +moon#3',
        ]);
    });

    test('what it let go of makes room for a birth in the same tick', () => {
        const spec = {
            ...touch(
                [{ id: 'worm', radius: 1, carries: [{ kind: 'moon' }] }],
                [
                    become('moon'),
                    { type: 'spawn', side: 'first', kind: 'moon' },
                ],
            ),
            limits: { entities: 3 },
        };
        expect(trace(parse(spec), [[]])).toEqual([
            '1: worm#1→moon, +moon#4, -moon#2',
        ]);
    });

    test('a replacement fits the gap when a sibling stopped circling', () => {
        const orbit = { type: 'orbit', distance: 3, period: 12 } as const;
        const spec: GameSpec = {
            ...towers,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    carries: [{ kind: 'orb', count: 3, return: 1 }],
                },
                { id: 'orb', radius: 0.1, movement: [orbit] },
                { id: 'moon', radius: 0.1 },
            ],
            spawns: [{ kind: 'hero', tick: 0, at }],
            commands: [
                { id: 'land', target: 'orb', effects: [become('moon')] },
                {
                    id: 'pop',
                    target: 'orb',
                    effects: [{ type: 'remove', side: 'first' }],
                },
            ],
        };
        const sim = createSimulation(spec);
        sim.order(to('land', 2));
        sim.step();
        sim.order(to('pop', 4));
        for (let i = 0; i < 4; i++) sim.step();
        const orbs = sim
            .snapshot()
            .entities.filter(({ kind }) => kind === 'orb');
        expect(orbs).toHaveLength(2);
        const [one, two] = orbs.map(({ at: spot }) => spot);
        // A third of a turn apart on a circle of radius 3.
        expect(Math.hypot(one.x - two.x, one.y - two.y)).toBeCloseTo(
            3 * Math.sqrt(3),
        );
    });

    test('a companion can grow up and still follow its owner', () => {
        const follow = { type: 'follow', distance: 1, speed: 1 } as const;
        const spec: GameSpec = {
            ...towers,
            kinds: [
                {
                    id: 'hero',
                    radius: 1,
                    movement: [{ type: 'patrol', axis: 'x', speed: 1 }],
                    carries: [{ kind: 'pup' }],
                },
                { id: 'pup', radius: 0.5, movement: [follow] },
                { id: 'wolf', radius: 0.5, movement: [follow] },
                { id: 'moon', radius: 0.1 },
            ],
            spawns: [{ kind: 'hero', tick: 0, at }],
            commands: [
                { id: 'grow', target: 'pup', effects: [become('wolf')] },
            ],
        };
        const sim = createSimulation(spec);
        sim.order(to('grow', 2));
        sim.step();
        for (let i = 0; i < 4; i++) sim.step();
        const [hero, wolf] = sim.snapshot().entities;
        expect(wolf.kind).toBe('wolf');
        expect(hero.at.x - wolf.at.x).toBeLessThanOrEqual(2);
        expect(wolf.at.x).toBeGreaterThan(12);
    });
});

test('an order is a copy, so changing it later does nothing', () => {
    const sim = createSimulation(towers);
    const mine = { command: 'build', target: 1 };
    sim.order(mine);
    mine.command = 'nonsense';
    expect(sim.step().entities[0].kind).toBe('tower');
});

test('an orbit still needs something in the spec that carries', () => {
    expect(() =>
        parseGameSpec({
            ...towers,
            kinds: [
                { id: 'pad', radius: 1 },
                {
                    id: 'orb',
                    radius: 1,
                    movement: [{ type: 'orbit', distance: 2, period: 9 }],
                },
            ],
            statuses: [],
            spawns: [],
            commands: [{ id: 'go', target: 'pad', effects: [become('orb')] }],
        }),
    ).toThrow(/without an owner/);
});

test('the same orders replay the same run', () => {
    const sim = createSimulation(towers);
    const run = () =>
        [[to('build')], [], [to('upgrade')], []].map((orders) => {
            orders.forEach(sim.order);
            return sim.step();
        });
    const first = run();
    sim.order(to('sell'));
    sim.reset(); // Forgets that last order too.
    expect(run()).toEqual(first);
});

test.each([
    ['an unknown target', { target: 'x' }],
    ['an unknown counter', { cost: { counter: 'x', amount: 1 } }],
    ['a free cost', { cost: { counter: 'gold', amount: 0 } }],
    ['an unknown state', { state: 'x' }],
    ['becoming nothing known', { effects: [become('x')] }],
    [
        'an effect on the other side',
        { effects: [{ type: 'remove', side: 'second' }] },
    ],
    ['a push', { effects: [{ type: 'push', side: 'first' }] }],
    ['a bounce', { effects: [{ type: 'bounce', side: 'first', axis: 'x' }] }],
    ['a repeated name', { id: 'sell' }],
])('rejects a command with %s', (_, wrong) => {
    const [build, ...others] = towers.commands ?? [];
    expect(() =>
        parseGameSpec({
            ...towers,
            commands: [{ ...build, ...wrong }, ...others],
        }),
    ).toThrow(/Invalid GameSpec/);
});

describe('orders that name two things', () => {
    const pads: GameSpec = {
        ...towers,
        arena: { width: 30, height: 20 },
        kinds: [
            ...towers.kinds,
            {
                id: 'ring',
                radius: 1,
                tags: ['built'],
                carries: [{ kind: 'bead' }],
            },
            {
                id: 'bead',
                radius: 0.2,
                tags: ['built'],
                movement: [{ type: 'orbit', distance: 2, period: 40 }],
            },
            { id: 'whale', radius: 5, tags: ['built'] },
        ],
        spawns: [
            { kind: 'tower', tick: 0, at: { x: 5, y: 10 } },
            { kind: 'ring', tick: 0, at: { x: 28, y: 10 } },
            { kind: 'pad', tick: 0, at: { x: 5, y: 3 } },
            { kind: 'whale', tick: 0, at: { x: 15, y: 5 } },
        ],
        commands: [
            {
                id: 'swap',
                target: 'built',
                with: 'built',
                cost: { counter: 'gold', amount: 5 },
                effects: [{ type: 'swap' }],
            },
            {
                id: 'merge',
                target: 'built',
                with: 'built',
                effects: [
                    { type: 'remove', side: 'second' },
                    become('fort'),
                    { type: 'swap' },
                ],
            },
        ],
    };
    const start = () => {
        const sim = createSimulation(pads);
        const id = (kind: string) =>
            sim.snapshot().entities.find((e) => e.kind === kind)?.id ?? 0;
        const place = (kind: string) =>
            sim.snapshot().entities.find((e) => e.kind === kind)?.at;
        return { sim, id, place };
    };

    test('two things trade places for one price, and orbits go along', () => {
        const { sim, id, place } = start();
        const swap = { command: 'swap', target: id('tower'), with: id('ring') };
        expect(sim.can(swap)).toBe(true);
        sim.order(swap);
        // Each has had its order for this tick, whichever side it is on.
        sim.order({ ...swap, target: swap.with, with: swap.target });
        sim.step();
        expect(place('tower')).toEqual({ x: 28, y: 10 });
        expect(place('ring')).toEqual({ x: 5, y: 10 });
        const bead = place('bead') ?? { x: 0, y: 0 };
        expect(Math.hypot(bead.x - 5, bead.y - 10)).toBeCloseTo(2);
        expect(sim.snapshot().counters.gold).toBe(7);
    });

    test('a swap leaves the wait for the next shot alone', () => {
        const shots = (swaps: boolean) => {
            const { sim, id } = start();
            const swap = {
                command: 'swap',
                target: id('tower'),
                with: id('ring'),
            };
            return Array.from({ length: 7 }, (_, tick) => {
                if (swaps && tick === 1) sim.order(swap);
                return sim.step().entities.some(({ kind }) => kind === 'shot');
            });
        };
        expect(shots(true)).toEqual(shots(false));
        expect(shots(true)).toContain(true);
    });

    test('it needs two different things that fit', () => {
        const { sim, id } = start();
        const target = id('tower');
        const can = (other?: number) =>
            sim.can({
                command: 'swap',
                target,
                ...(other !== undefined && { with: other }),
            });
        expect(can()).toBe(false);
        expect(can(target)).toBe(false);
        expect(can(id('pad'))).toBe(false);
        expect(can(99)).toBe(false);
        // An orbit decides where it is.
        expect(can(id('bead'))).toBe(false);
        expect(can(id('ring'))).toBe(true);
    });

    test('something big stays inside the arena', () => {
        const { sim, id, place } = start();
        sim.order({ command: 'swap', target: id('tower'), with: id('whale') });
        sim.step();
        expect(place('tower')).toEqual({ x: 15, y: 5 });
        expect(place('whale')).toEqual({ x: 5, y: 10 });
        sim.order({ command: 'swap', target: id('ring'), with: id('whale') });
        sim.step();
        expect(place('whale')).toEqual({ x: 25, y: 10 });
    });

    test('one that was removed trades nothing, and effects reach both', () => {
        const { sim, id, place } = start();
        sim.order({ command: 'merge', target: id('tower'), with: id('ring') });
        sim.step();
        expect(place('fort')).toEqual({ x: 5, y: 10 });
        expect(place('ring')).toBeUndefined();
        expect(place('bead')).toBeUndefined();
    });

    test('nothing trades with one whose owner was removed', () => {
        const { id, place } = start();
        const pet = createSimulation({
            ...pads,
            kinds: [
                ...pads.kinds,
                { id: 'hero', radius: 1, carries: [{ kind: 'dog' }] },
                { id: 'dog', radius: 1, tags: ['built'] },
            ],
            spawns: [
                ...pads.spawns,
                { kind: 'hero', tick: 0, at: { x: 10, y: 15 } },
            ],
            timers: [
                {
                    at: 1,
                    target: 'hero',
                    effects: [{ type: 'remove', side: 'first' }],
                },
            ],
        });
        const dog = pet.snapshot().entities.find((e) => e.kind === 'dog');
        const swap = {
            command: 'swap',
            target: id('tower'),
            with: dog?.id ?? 0,
        };
        expect(pet.can(swap)).toBe(true);
        pet.order(swap);
        const { entities } = pet.step();
        expect(entities.some(({ kind }) => kind === 'dog')).toBe(false);
        expect(entities.find(({ kind }) => kind === 'tower')?.at).toEqual(
            place('tower'),
        );
    });

    test('a launch looks at the side it sends off', () => {
        const kick = (side: 'first' | 'second'): GameSpec => ({
            ...pads,
            commands: [
                {
                    id: 'kick',
                    target: 'built',
                    with: 'built',
                    effects: [{ type: 'launch', side, speed: 1 }],
                },
            ],
        });
        const can = (side: 'first' | 'second', orbiting: 'target' | 'with') => {
            const sim = createSimulation(kick(side));
            const { id } = start();
            const [bead, tower] = [id('bead'), id('tower')];
            return sim.can({
                command: 'kick',
                target: orbiting === 'target' ? bead : tower,
                with: orbiting === 'with' ? bead : tower,
                aim: { x: 1, y: 0 },
            });
        };
        expect(can('second', 'with')).toBe(false);
        expect(can('second', 'target')).toBe(true);
        expect(can('first', 'with')).toBe(true);
        expect(can('first', 'target')).toBe(false);
    });

    test('a swap needs a second side', () => {
        const effects = [{ type: 'swap' }];
        const command = { id: 'a', target: 'pad', effects };
        expect(() => parseGameSpec({ ...pads, commands: [command] })).toThrow(
            'commands[0].effects[0].type',
        );
        expect(() =>
            parseGameSpec({ ...pads, commands: [{ ...command, with: 'x' }] }),
        ).toThrow('commands[0].with');
        expect(() =>
            parseGameSpec({
                ...pads,
                timers: [{ at: 1, target: 'pad', effects }],
            }),
        ).toThrow('timers[0].effects[0].type');
    });
});
