import { aheadOf, wayOn } from '../gamespec/prowl';
import { createSimulation } from '../gamespec/simulation';
import {
    type GameSpec,
    type Movement,
    type Point,
    type Spawn,
    parseGameSpec,
} from '../gamespec/spec';

type Prowl = Extract<Movement, { type: 'prowl' }>;
/** Two cells to a letter's side. `#` is a wall, and the letters are kinds. */
const KINDS: Record<string, string> = {
    '#': 'wall',
    T: 'prey',
    S: 'one',
    M: 'two',
};
function world(
    rows: readonly string[],
    rule: Partial<Prowl>,
    more: Partial<GameSpec> = {},
): GameSpec {
    const prowl = {
        type: 'prowl',
        speed: 0.5,
        cell: 2,
        walls: 'wall',
        ...rule,
    } as Prowl;
    const spawns = rows.flatMap((row, y) =>
        [...row].flatMap((letter, x): Spawn[] =>
            KINDS[letter]
                ? [
                      {
                          kind: KINDS[letter],
                          tick: 0,
                          at: { x: 2 * x + 1, y: 2 * y + 1 },
                      },
                  ]
                : [],
        ),
    );
    return {
        version: 1,
        arena: { width: rows[0].length * 2, height: rows.length * 2 },
        counters: {},
        statuses: [{ id: 'back', duration: 1, reverses: true }],
        kinds: [
            { id: 'wall', radius: 1 },
            { id: 'prey', radius: 0.5 },
            { id: 'one', radius: 0.5, movement: [prowl] },
            { id: 'two', radius: 0.5 },
        ],
        spawns,
        contacts: [],
        outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 9999 } }],
        ...more,
    };
}
/** The cells it goes through, each once. */
function cells(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    const seen: string[] = [];
    for (let i = 0; i < ticks; i++) {
        const at = sim.step().entities.find(({ kind }) => kind === 'one')?.at;
        const cell = at && `${Math.floor(at.x / 2)},${Math.floor(at.y / 2)}`;
        if (cell && cell !== seen[seen.length - 1]) seen.push(cell);
    }
    return seen;
}
const ROOM = [
    '#######',
    '#.....#',
    '#.#.#.#',
    '#.....#',
    '#.#.#.#',
    '#.....#',
    '#######',
];
const draw = (spots: Record<string, string>) =>
    ROOM.map((row, y) =>
        [...row].map((letter, x) => spots[`${x},${y}`] ?? letter).join(''),
    );
const ALL = (_cell: Point) => true;
const NONE = () => 0;

test('it takes the way that ends nearest, and up before left before down before right', () => {
    const way = (goal: Point, from?: Point, isOpen = ALL) =>
        wayOn({ x: 0, y: 0 }, from, isOpen, goal, NONE);
    expect(way({ x: 5, y: 1 })).toEqual({ x: 1, y: 0 });
    expect(way({ x: -3, y: -3 })).toEqual({ x: 0, y: -1 });
    expect(way({ x: -3, y: 3 })).toEqual({ x: -1, y: 0 });
    expect(way({ x: 3, y: 3 })).toEqual({ x: 0, y: 1 });
    // Not back the way it came, unless nothing else is open.
    expect(way({ x: 5, y: 0 }, { x: -1, y: 0 })).not.toEqual({ x: 1, y: 0 });
    expect(way({ x: 5, y: 0 }, { x: -1, y: 0 }, ({ x }) => x > 0)).toEqual({
        x: 1,
        y: 0,
    });
    expect(way({ x: 5, y: 0 }, undefined, () => false)).toBeUndefined();
});

test('without a goal, luck picks one, and the next open one from there', () => {
    const way = (luck: number, isOpen = ALL) =>
        wayOn({ x: 0, y: 0 }, undefined, isOpen, undefined, () => luck);
    expect(way(0)).toEqual({ x: 0, y: -1 });
    expect(way(0.99)).toEqual({ x: 1, y: 0 });
    expect(way(0, ({ y }) => y >= 0)).toEqual({ x: -1, y: 0 });
});

test('ahead of something that faces up is to the left too', () => {
    expect(aheadOf({ x: 9, y: 9 }, 0, 4)).toEqual({ x: 13, y: 9 });
    expect(aheadOf({ x: 9, y: 9 }, Math.PI / 2, 4)).toEqual({ x: 9, y: 13 });
    expect(aheadOf({ x: 9, y: 9 }, -Math.PI / 2, 4)).toEqual({ x: 5, y: 5 });
});

test('it walks through the middle of open cells to its target, at its speed', () => {
    const spec = world(draw({ '1,1': 'S', '5,5': 'T' }), { target: 'prey' });
    expect(cells(spec, 32)).toEqual([
        '1,1',
        '1,2',
        '1,3',
        '2,3',
        '3,3',
        '3,4',
        '3,5',
        '4,5',
        '5,5',
    ]);
    const sim = createSimulation(spec);
    const place = () =>
        sim.step().entities.find(({ kind }) => kind === 'one')?.at;
    let was = { x: 3, y: 3 };
    for (let i = 0; i < 30; i++) {
        const at = place() ?? was;
        expect(Math.abs(at.x - was.x) + Math.abs(at.y - was.y)).toBeCloseTo(
            0.5,
        );
        expect(
            Math.min(
                Math.abs(((at.x - 1) / 2) % 1),
                Math.abs(((at.y - 1) / 2) % 1),
            ),
        ).toBeCloseTo(0);
        was = at;
    }
});

test('mirror heads for the other side of the target', () => {
    // From the one at the top left, the far side of the middle is the bottom right.
    const spec = world(draw({ '1,3': 'S', '3,3': 'T', '1,1': 'M' }), {
        target: 'prey',
        mirror: 'two',
    });
    expect(cells(spec, 24)).toContain('5,5');
    const straight = world(draw({ '1,3': 'S', '3,3': 'T', '1,1': 'M' }), {
        target: 'prey',
    });
    expect(cells(straight, 8)).toContain('3,3');
});

test('beyond leaves near targets to the next rule', () => {
    const spec = world(draw({ '1,1': 'S', '5,1': 'T' }), {});
    const rule = { type: 'prowl', speed: 0.5, cell: 2, walls: 'wall' } as const;
    const kinds = spec.kinds.map((kind) =>
        kind.id === 'one'
            ? {
                  ...kind,
                  movement: [
                      { ...rule, target: 'prey', beyond: 3 },
                      { ...rule, corners: [{ x: 1, y: 13 }] },
                  ],
              }
            : kind,
    );
    const seen = cells({ ...spec, kinds }, 60);
    expect(seen).not.toContain('5,1');
    // Back to its corner, until the target is far again.
    expect(seen).toContain('3,1');
    expect(seen.filter((cell) => cell === '1,1').length).toBeGreaterThan(1);
});

test('it circles its corner, and with neither goes about at random the same way each run', () => {
    const corner = world(draw({ '5,5': 'S' }), { corners: [{ x: 1, y: 1 }] });
    const seen = cells(corner, 120);
    expect(seen.filter((cell) => cell === '1,1').length).toBeGreaterThan(2);
    const random = world(draw({ '3,3': 'S' }), {}, { seed: 4 });
    expect(cells(random, 200)).toEqual(cells(random, 200));
    expect(new Set(cells(random, 400)).size).toBeGreaterThan(12);
    expect(cells(random, 200)).not.toEqual(cells({ ...random, seed: 5 }, 200));
});

test('a status that reverses turns it back in the middle of the next cell', () => {
    const spec = world(
        draw({ '1,1': 'S', '5,1': 'T' }),
        { target: 'prey' },
        {
            timers: [
                {
                    at: 6,
                    target: 'one',
                    effects: [{ type: 'apply', side: 'first', status: 'back' }],
                },
            ],
        },
    );
    expect(cells(spec, 14).slice(0, 4)).toEqual(['1,1', '2,1', '3,1', '2,1']);
});

test('one that is off its lane goes to the middle of its cell first, and one shut in stays', () => {
    const spec = world(draw({ '5,5': 'T' }), { target: 'prey' });
    const off = {
        ...spec,
        spawns: [
            ...spec.spawns,
            { kind: 'one', tick: 0, at: { x: 3.6, y: 2.7 } },
        ],
    };
    expect(cells(off, 40)).toContain('5,5');
    const shut = createSimulation(world(['###', '#S#', '###'], {}));
    for (let i = 0; i < 9; i++) shut.step();
    expect(
        shut.snapshot().entities.find(({ kind }) => kind === 'one')?.at,
    ).toEqual({ x: 3, y: 3 });
});

test.each([
    [{ ahead: 2 }, 'target'],
    [{ target: 'prey', ahead: 1.5 }, 'ahead'],
    [{ target: 'prey', corners: [{ x: 1, y: 1 }] }, 'corners'],
    [{ corners: [] }, 'corners'],
    [{ walls: 'nobody' }, 'walls'],
    [{ target: 'prey', mirror: 'nobody' }, 'mirror'],
])('it refuses %j', (rule, where) => {
    expect(() => parseGameSpec(world(ROOM, rule))).toThrow(where);
});

describe('apart', () => {
    const LANE = ['########', '#......#', '########'];
    const RING = ['######', '#....#', '#.##.#', '#....#', '######'];
    /** Some that prowl, with the tag `pack` that keeps them apart. */
    const pack = (
        rows: readonly string[],
        all: readonly { x: number; y: number; rule?: Partial<Prowl> }[],
        more: Partial<GameSpec> = {},
    ) => {
        const base = world(rows, {});
        return {
            ...base,
            kinds: [
                ...base.kinds,
                ...all.map(({ rule }, i) => ({
                    id: `p${i}`,
                    radius: 0.5,
                    tags: ['pack'],
                    movement: [
                        {
                            type: 'prowl',
                            speed: 0.2,
                            cell: 2,
                            walls: 'wall',
                            apart: 'pack',
                            ...rule,
                        } as Prowl,
                    ],
                })),
            ],
            spawns: [
                ...base.spawns,
                ...all.map(({ x, y }, i) => ({
                    kind: `p${i}`,
                    tick: 0,
                    at: { x: 2 * x + 1, y: 2 * y + 1 },
                })),
            ],
            ...more,
        };
    };
    /** Where each is on every tick. */
    const watch = (spec: GameSpec, count: number, ticks: number) => {
        const sim = createSimulation(spec);
        return Array.from({ length: ticks }, () => {
            const { entities } = sim.step();
            return Array.from({ length: count }, (_, i) => {
                const one = entities.find(({ kind }) => kind === `p${i}`);
                return one?.at ?? { x: -99, y: -99 };
            });
        });
    };
    const nearest = (states: readonly (readonly Point[])[]) =>
        Math.min(
            ...states.flatMap((all) =>
                all.flatMap((a, i) =>
                    all
                        .slice(i + 1)
                        .map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
                ),
            ),
        );

    test('two that meet head-on both turn back', () => {
        const spec = pack(LANE, [
            { x: 1, y: 1, rule: { corners: [{ x: 13, y: 3 }] } },
            { x: 6, y: 1, rule: { corners: [{ x: 3, y: 3 }] } },
        ]);
        const states = watch(spec, 2, 60);
        expect(nearest(states)).toBeGreaterThan(2 - 1e-6);
        const right = states.map(([a]) => a.x);
        const left = states.map(([, b]) => b.x);
        // Each has gone toward the other, and is back where it began.
        expect(Math.max(...right)).toBeGreaterThan(4.9);
        expect(Math.min(...left)).toBeLessThan(9.1);
        const after = right.indexOf(Math.max(...right));
        expect(Math.min(...right.slice(after))).toBeLessThan(3.2);
        expect(Math.max(...left.slice(after))).toBeGreaterThan(10.9);
    });

    test('a somewhat faster one behind waits, and does not turn', () => {
        const spec = pack(RING, [
            { x: 3, y: 1, rule: { speed: 0.12, corners: [{ x: 11, y: 3 }] } },
            { x: 1, y: 1, rule: { speed: 0.2, corners: [{ x: 9, y: 3 }] } },
        ]);
        const states = watch(spec, 2, 200);
        expect(nearest(states)).toBeGreaterThan(2 - 1e-6);
        const turn = ({ x, y }: Point) => Math.atan2(y - 5, x - 6);
        const goes = states.slice(1).map(([, b], i) => {
            const by = turn(b) - turn(states[i][1]);
            return Math.atan2(Math.sin(by), Math.cos(by));
        });
        expect(Math.min(...goes)).toBeGreaterThan(-1e-6);
        expect(goes.reduce((sum, by) => sum + by, 0)).toBeGreaterThan(3);
    });

    test('a crowd in a maze never overlaps, and nobody is stuck', () => {
        const rows = [
            '#########',
            '#.......#',
            '#.#.#.#.#',
            '#...#...#',
            '#.#.#.#.#',
            '#.......#',
            '#########',
        ];
        const starts = [
            [1, 1],
            [7, 1],
            [1, 5],
            [7, 5],
            [3, 3],
        ];
        for (let seed = 0; seed < 8; seed++) {
            const spec = pack(
                rows,
                starts.map(([x, y], i) => ({
                    x,
                    y,
                    // Two go for the same place, and the others wander.
                    rule: {
                        speed: 0.13 + 0.05 * i,
                        ...(i < 2 && { corners: [{ x: 9, y: 11 }] }),
                    },
                })),
                { seed },
            );
            const states = watch(spec, 5, 1500);
            expect(nearest(states)).toBeGreaterThan(2 - 1e-6);
            for (let i = 0; i < 5; i++)
                for (let from = 0; from < 1500; from += 250) {
                    const xs = states
                        .slice(from, from + 250)
                        .map((all) => all[i].x + 100 * all[i].y);
                    expect(new Set(xs).size).toBeGreaterThan(20);
                }
        }
    });

    test('in a dead end nobody blocks the others for good', () => {
        const rows = [
            '#######',
            '#.....#',
            '#.###.#',
            '#.#...#',
            '#...#.#',
            '#######',
        ];
        const open = rows.flatMap((row, y) =>
            [...row].flatMap((letter, x) => (letter === '.' ? [{ x, y }] : [])),
        );
        for (let seed = 0; seed < 12; seed++) {
            const spec = pack(
                rows,
                [0, 1, 2].map((i) => ({
                    ...open[(seed + 5 * i) % open.length],
                    rule: {
                        speed: 0.11 + 0.06 * i,
                        ...(i === 0 && { corners: [{ x: 7, y: 9 }] }),
                    },
                })),
                { seed },
            );
            const states = watch(spec, 3, 2000);
            expect(nearest(states)).toBeGreaterThan(2 - 1e-6);
            for (let i = 0; i < 3; i++) {
                let still = 0;
                let most = 0;
                states.slice(1).forEach((all, t) => {
                    const was = states[t][i];
                    const moved = was.x !== all[i].x || was.y !== all[i].y;
                    still = moved ? 0 : still + 1;
                    most = Math.max(most, still);
                });
                expect(most).toBeLessThan(150);
            }
        }
    });

    test('it has to name something there is', () => {
        expect(() => parseGameSpec(world(LANE, { apart: 'nobody' }))).toThrow(
            'apart',
        );
    });
});
