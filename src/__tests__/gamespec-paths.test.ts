import { type Order, createSimulation } from '../gamespec/simulation';
import {
    type EntityKind,
    type GameSpec,
    type TargetPolicy,
    parseGameSpec,
} from '../gamespec/spec';

/** Right 6, then down 4: ten units in all. */
const road = {
    id: 'road',
    points: [
        { x: 2, y: 2 },
        { x: 8, y: 2 },
        { x: 8, y: 6 },
    ],
};
const walk = (speed: number) =>
    ({ type: 'path', path: 'road', speed }) as const;
const base: GameSpec = {
    version: 1,
    arena: { width: 40, height: 40 },
    counters: {},
    paths: [road],
    kinds: [{ id: 'ant', radius: 1, movement: [walk(3)] }],
    spawns: [{ kind: 'ant', tick: 0, at: { x: 2, y: 2 } }],
    contacts: [],
    outcomes: [],
};
/** Where the first entity is after each of `ticks` steps. */
function route(spec: GameSpec, ticks: number, orders: Order[] = []) {
    const sim = createSimulation(spec);
    orders.forEach(sim.order);
    return Array.from({ length: ticks }, () => {
        const { x, y } = sim.step().entities[0].at;
        return [x, y];
    });
}

describe('walking a path', () => {
    test('turns corners without losing speed, and stops at the end', () => {
        expect(route(base, 5)).toEqual([
            [5, 2],
            [8, 2],
            [8, 5],
            [8, 6],
            [8, 6],
        ]);
        const fast = { ...base.kinds[0], movement: [walk(7)] };
        expect(route({ ...base, kinds: [fast] }, 2)).toEqual([
            [8, 3],
            [8, 6],
        ]);
    });

    test('starts from wherever it is, and then the next rule applies', () => {
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    id: 'ant',
                    radius: 1,
                    movement: [
                        walk(5),
                        { type: 'patrol', axis: 'x', speed: 1 },
                    ],
                },
            ],
            spawns: [{ kind: 'ant', tick: 0, at: { x: 2, y: 5 } }],
        };
        expect(route(spec, 5)).toEqual([
            [4, 2],
            [8, 3],
            [8, 6],
            [9, 6],
            [10, 6],
        ]);
    });

    test('a slow status slows it, and scaring it off only delays it', () => {
        const touch = (status: string): GameSpec => ({
            ...base,
            statuses: [
                { id: 'slow', speed: 0.5 },
                {
                    id: 'scared',
                    duration: 1,
                    movement: [
                        { type: 'flee', target: 'owl', range: 9, speed: 2 },
                    ],
                },
            ],
            kinds: [...base.kinds, { id: 'owl', radius: 1, lifetime: 3 }],
            spawns: [
                ...base.spawns,
                { kind: 'owl', tick: 0, at: { x: 5, y: 1 } },
            ],
            contacts: [
                {
                    first: 'owl',
                    second: 'ant',
                    effects: [{ type: 'apply', side: 'second', status }],
                },
            ],
        });
        expect(route(touch('slow'), 3).map(([x]) => x)).toEqual([5, 6.5, 8]);
        expect(route(touch('scared'), 6).at(-1)).toEqual([8, 6]);
        expect(route(touch('scared'), 2)[1]).toEqual([5, 4]);
    });

    test('halves and new forms go on from the same corner', () => {
        const small: EntityKind = {
            id: 'mite',
            radius: 0.5,
            movement: [walk(1)],
        };
        const spec: GameSpec = {
            ...base,
            kinds: [
                {
                    ...base.kinds[0],
                    drops: [{ on: 'remove', kind: 'mite' }],
                },
                small,
            ],
            commands: [
                {
                    id: 'split',
                    target: 'ant',
                    effects: [{ type: 'remove', side: 'first' }],
                },
                {
                    id: 'shrink',
                    target: 'ant',
                    effects: [{ type: 'become', side: 'first', kind: 'mite' }],
                },
            ],
        };
        for (const command of ['split', 'shrink']) {
            const sim = createSimulation(spec);
            for (let i = 0; i < 3; i++) sim.step();
            sim.order({ command, target: 1 });
            // Already past the first two corners, so it doesn't walk back.
            sim.step();
            expect(sim.step().entities).toMatchObject([
                { kind: 'mite', at: { x: 8, y: 6 } },
            ]);
        }
    });

    test('reset starts it over', () => {
        const sim = createSimulation(base);
        const first = [sim.step(), sim.step(), sim.step()];
        sim.reset();
        expect([sim.step(), sim.step(), sim.step()]).toEqual(first);
    });
});

describe('choosing a target', () => {
    /** The first enemy that the tower hurts. */
    function aimedAt(select: TargetPolicy) {
        const sim = createSimulation(range(select));
        let now = sim.snapshot();
        while (now.tick < 40) {
            const before = new Map(now.entities.map((e) => [e.id, e.health]));
            now = sim.step();
            for (const { id, kind, health } of now.entities)
                if ((health ?? 0) < (before.get(id) ?? 0)) return kind;
        }
        return undefined;
    }
    function range(select: TargetPolicy): GameSpec {
        const enemy = (id: string, health: number) => ({
            id,
            radius: 0.2,
            health,
            tags: ['enemy'],
            movement: [walk(0.01)],
        });
        return {
            ...base,
            kinds: [
                {
                    id: 'tower',
                    radius: 0.2,
                    emitter: {
                        kind: 'shot',
                        cooldown: 2,
                        aim: { target: 'enemy', range: 30, speed: 0.3, select },
                    },
                },
                { id: 'shot', radius: 0.1, lifetime: 60 },
                enemy('early', 5),
                enemy('tough', 9),
                enemy('ahead', 7),
                enemy('close', 6),
                enemy('weak', 2),
            ],
            spawns: [
                { kind: 'tower', tick: 0, at: { x: 5, y: 8 } },
                { kind: 'early', tick: 0, at: { x: 1, y: 3 } },
                { kind: 'tough', tick: 0, at: { x: 2, y: 13 } },
                { kind: 'ahead', tick: 0, at: { x: 1.9, y: 2 } },
                { kind: 'close', tick: 0, at: { x: 8, y: 9 } },
                { kind: 'weak', tick: 0, at: { x: 10, y: 14 } },
            ],
            contacts: [
                {
                    first: 'shot',
                    second: 'enemy',
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'damage', side: 'second', amount: 1 },
                    ],
                },
            ],
        };
    }

    test.each([
        ['nearest', 'close'],
        ['first', 'early'],
        ['furthest-along', 'ahead'],
        ['strongest', 'tough'],
        ['weakest', 'weak'],
    ] as const)('%s takes the %s one', (select, wanted) => {
        expect(aimedAt(select)).toBe(wanted);
    });
});

test.each([
    ['a path without points', { paths: [{ id: 'road', points: [] }] }],
    ['two paths with one name', { paths: [road, road] }],
    ['an unknown path', { paths: [] }],
    [
        'an unknown policy',
        {
            kinds: [
                {
                    id: 'ant',
                    radius: 1,
                    movement: [
                        {
                            type: 'seek',
                            target: 'ant',
                            range: 1,
                            speed: 1,
                            select: 'last',
                        },
                    ],
                },
            ],
        },
    ],
])('rejects %s', (_, wrong) => {
    expect(() => parseGameSpec({ ...base, ...wrong })).toThrow(
        /Invalid GameSpec/,
    );
});
