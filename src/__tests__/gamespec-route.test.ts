import { randomFrom } from '../gamespec/random';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec, Movement, Point } from '../gamespec/spec';

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** A room drawn with `#` for walls, `W` for a walker and `G` for its goal. */
function roomOf(
    rows: readonly string[],
    route: boolean,
    extra: Partial<GameSpec> = {},
): GameSpec {
    const spawns = rows.flatMap((row, y) =>
        [...row].flatMap((letter, x) => {
            const kind = { '#': 'wall', W: 'walker', G: 'goal' }[letter];
            const at = { x: x + 0.5, y: y + 0.5 };
            return kind ? [{ kind, tick: 0, at }] : [];
        }),
    );
    return {
        version: 1,
        arena: { width: rows[0].length, height: rows.length },
        counters: {},
        kinds: [
            { id: 'wall', radius: 0.5 },
            { id: 'goal', radius: 0.4 },
            {
                id: 'walker',
                radius: 0.45,
                movement: [
                    {
                        type: 'seek',
                        target: 'goal',
                        range: 100,
                        speed: 0.3,
                        ...(route && { route }),
                    },
                ],
            },
        ],
        spawns,
        contacts: [
            {
                first: 'walker',
                second: 'wall',
                effects: [{ type: 'push', side: 'first' }],
            },
        ],
        outcomes: [
            { result: 'lost', when: { type: 'tick', atLeast: 100_000 } },
        ],
        ...extra,
    };
}

/** Ticks until the walker is at the goal, or nothing if it never gets there. */
function arrival(spec: GameSpec, most = 400) {
    const sim = createSimulation(spec);
    for (let tick = 1; tick <= most; tick++) {
        const { entities } = sim.step();
        const walker = entities.find(({ kind }) => kind === 'walker');
        const goal = entities.find(({ kind }) => kind === 'goal');
        if (walker && goal && gap(walker.at, goal.at) < 0.9) return tick;
    }
    return undefined;
}

const CUP = [
    '............',
    '............',
    '..#######...',
    '..#.....#...',
    '..#..W..#.G.',
    '..#.....#...',
    '..#.....#...',
    '............',
];

describe('route', () => {
    test('walks out of a cup that traps a straight walker', () => {
        expect(arrival(roomOf(CUP, false))).toBeUndefined();
        const ticks = arrival(roomOf(CUP, true));
        // Straight there is 14 ticks. Around the end of the cup is about 24.
        expect(ticks).toBeGreaterThan(20);
        expect(ticks).toBeLessThan(30);
    });

    test('goes through a gate as wide as one cell', () => {
        const gate = [
            '.....#.....',
            '.....#.....',
            '.W...#...G.',
            '.....#.....',
            '.....#.....',
            '...........',
            '.....#.....',
        ];
        expect(arrival(roomOf(gate, true))).toBeLessThan(60);
    });

    test('walks straight when nothing is in the way, or there is no way', () => {
        const open = ['.......', '.W...G.', '.......'];
        const path = (rows: string[], route: boolean) => {
            const sim = createSimulation(roomOf(rows, route));
            return Array.from({ length: 10 }, () => sim.step());
        };
        expect(path(open, true)).toEqual(path(open, false));
        const shut = ['...#...', '.W.#.G.', '...#...'];
        expect(path(shut, true)).toEqual(path(shut, false));
    });

    test('reaches nearly everything in random rooms, unlike without', () => {
        let could = 0;
        let straight = 0;
        let routed = 0;
        for (let seed = 1; seed <= 60; seed++) {
            const random = randomFrom(seed, 'room');
            const rows = Array.from({ length: 20 }, () => Array(16).fill('.'));
            for (let i = 0; i < 7; i++) {
                let x = 1 + Math.floor(random.next() * 14);
                let y = 3 + Math.floor(random.next() * 14);
                const [dx, dy] = random.pick([
                    [1, 0],
                    [0, 1],
                ]);
                for (let n = 0; n < 6; n++) {
                    if (rows[y]?.[x]) rows[y][x] = '#';
                    // An elbow, which is what straight walkers get stuck in.
                    if (n < 3) [x, y] = [x + dx, y + dy];
                    else [x, y] = [x + dy, y - dx];
                }
            }
            rows[1][1 + Math.floor(random.next() * 14)] = 'W';
            rows[18][1 + Math.floor(random.next() * 14)] = 'G';
            const drawn = rows.map((row) => row.join(''));
            if (!isJoined(drawn)) continue;
            could++;
            if (arrival(roomOf(drawn, false))) straight++;
            if (arrival(roomOf(drawn, true))) routed++;
        }
        expect(could).toBeGreaterThan(40);
        expect(routed).toBe(could);
        expect(straight).toBeLessThan(0.8 * could);
    });

    /** One walker and round walls of any size, with a goal at the far side. */
    const field = (
        size: Point,
        radius: number,
        [from, to]: readonly Point[],
        walls: readonly Readonly<{ at: Point; radius: number }>[],
        route = true,
    ): GameSpec => {
        const base = roomOf(['WG'], route);
        const wide = walls[0]?.radius ?? 1;
        return {
            ...base,
            arena: { width: size.x, height: size.y },
            kinds: base.kinds.map((kind) => ({
                ...kind,
                ...(kind.id === 'wall' && { radius: wide }),
                ...(kind.id === 'walker' && { radius }),
            })),
            spawns: [
                { kind: 'walker', tick: 0, at: from },
                { kind: 'goal', tick: 0, at: to },
                ...walls.map(({ at }) => ({ kind: 'wall', tick: 0, at })),
            ],
        };
    };

    test('does not stop beside a round wall that it brushes', () => {
        const ways = [
            { x: 5, y: 12 },
            { x: 16, y: 12 },
        ];
        const wall = [{ at: { x: 10.5, y: 10.5 }, radius: 1 }];
        const wide = { x: 40, y: 40 };
        expect(arrival(field(wide, 0.6, ways, wall))).toBeLessThan(60);
        // Fields big enough that the points it plans on are a whole unit apart.
        const stuck: number[] = [];
        for (let seed = 1; seed <= 60; seed++) {
            const random = randomFrom(seed, 'field');
            const walls = Array.from({ length: 16 }, () => ({
                at: {
                    x: 3.5 + Math.floor(random.next() * 33),
                    y: 6.5 + Math.floor(random.next() * 27),
                },
                radius: 1,
            }));
            const ends = [
                { x: 4 + random.next() * 32, y: 2 },
                { x: 4 + random.next() * 32, y: 38 },
            ];
            if (!arrival(field(wide, 0.6, ends, walls))) stuck.push(seed);
        }
        expect(stuck).toEqual([]);
    });

    test('goes around a gap that is only just too narrow', () => {
        const ends = [
            { x: 9, y: 4 },
            { x: 9, y: 20 },
        ];
        const pair = [6.5, 11.5].map((x) => ({
            at: { x, y: 11.5 },
            radius: 2,
        }));
        for (const radius of [0.45, 0.52, 0.55, 0.6])
            expect(
                arrival(field({ x: 18, y: 24 }, radius, ends, pair)),
            ).toBeLessThan(90);
    });

    test.each([31, 32, 33])(
        'finds a gate of one cell in a map %i cells wide',
        (size) => {
            const rows = Array.from({ length: size }, (_, y) =>
                y === 15
                    ? `${'#'.repeat(10)}.${'#'.repeat(size - 11)}`
                    : '.'.repeat(size),
            );
            rows[8] = `${'.'.repeat(16)}W${'.'.repeat(size - 17)}`;
            rows[22] = `${'.'.repeat(16)}G${'.'.repeat(size - 17)}`;
            expect(arrival(roomOf(rows, true))).toBeLessThan(90);
        },
    );

    test('takes the pointer around walls too', () => {
        const spec = roomOf(CUP, true);
        const steered = (route: boolean): GameSpec => ({
            ...spec,
            kinds: spec.kinds.map((kind) =>
                kind.id === 'walker'
                    ? {
                          ...kind,
                          movement: [
                              {
                                  type: 'pointer',
                                  speed: 0.3,
                                  ...(route && { route }),
                              },
                          ],
                      }
                    : kind,
            ),
        });
        const end = (route: boolean) => {
            const sim = createSimulation(steered(route));
            for (let i = 0; i < 80; i++) sim.step({ x: 10.5, y: 4.5 });
            const [walker] = sim
                .snapshot()
                .entities.filter(({ kind }) => kind === 'walker');
            return gap(walker.at, { x: 10.5, y: 4.5 });
        };
        expect(end(false)).toBeGreaterThan(2);
        expect(end(true)).toBeLessThan(0.01);
    });

    test('walks up to a goal that is solid itself', () => {
        const spec = roomOf(CUP, true);
        const solid = { type: 'push', side: 'first' } as const;
        const sim = createSimulation({
            ...spec,
            counters: { touches: 0 },
            contacts: [
                ...spec.contacts,
                {
                    first: 'walker',
                    second: 'goal',
                    effects: [
                        solid,
                        { type: 'add', counter: 'touches', amount: 1 },
                    ],
                },
            ],
        });
        for (let i = 0; i < 60; i++) sim.step();
        expect(sim.snapshot().counters.touches).toBeGreaterThan(20);
    });

    test('notices a wall that goes away', () => {
        const walled = ['...#...', '.W.#.G.', '...#...'];
        const spec = roomOf(walled, true, {
            timers: [
                {
                    at: 30,
                    target: 'wall',
                    effects: [{ type: 'remove', side: 'first' }],
                },
            ],
        });
        const ticks = arrival(spec);
        expect(ticks).toBeGreaterThan(30);
        expect(ticks).toBeLessThan(50);
    });

    test('repeats exactly, also after a reset', () => {
        const run = (sim: ReturnType<typeof createSimulation>) =>
            Array.from({ length: 60 }, () => sim.step());
        const sim = createSimulation(roomOf(CUP, true));
        const first = run(sim);
        sim.reset();
        expect(run(sim)).toEqual(first);
        expect(run(createSimulation(roomOf(CUP, true)))).toEqual(first);
    });

    test('is refused where it means nothing', () => {
        const withRule = (rule: unknown) => () =>
            createSimulation(
                roomOf(CUP, false, {
                    kinds: [
                        { id: 'wall', radius: 0.5 },
                        { id: 'goal', radius: 0.4 },
                        {
                            id: 'walker',
                            radius: 0.45,
                            movement: [rule as Movement],
                        },
                    ],
                }),
            );
        const flee = { type: 'flee', target: 'goal', range: 5, speed: 1 };
        expect(withRule(flee)).not.toThrow();
        expect(withRule({ ...flee, route: true })).toThrow(/route/);
        expect(withRule({ ...flee, type: 'seek', route: false })).toThrow(
            /route: expected true/,
        );
    });
});

/** Whether the walker can reach the goal, moving only up, down and sideways. */
function isJoined(rows: readonly string[]): boolean {
    const y = rows.findIndex((row) => row.includes('W'));
    const queue = [[rows[y].indexOf('W'), y]];
    const seen = new Set([queue[0].join()]);
    for (const [x, y] of queue) {
        if (rows[y][x] === 'G') return true;
        for (const next of [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
        ]) {
            const letter = rows[next[1]]?.[next[0]];
            if (!letter || letter === '#' || seen.has(next.join())) continue;
            seen.add(next.join());
            queue.push(next);
        }
    }
    return false;
}
