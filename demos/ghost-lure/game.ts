/**
 * Ghost Lure rules as GameSpec data. Each yard is a fresh simulation built
 * from one of these specs, so counters, ghosts and the clock restart per yard.
 */
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';

export const ARENA = { width: 20, height: 20 } as const;
export const YARD_TICKS = { one: 96, two: 120 } as const;
export const WISP_SPEED = 0.7;
export const QUICK_FEET_SPEED = 1.1;
export const GHOST_SPEED = 0.55;
export const DECOY_RANGE = 6;
export const SALT_RADIUS = 3;
export const LANTERN_AT: Point = { x: 16, y: 4 };
export const LANTERN_LIFETIME = 40;
export const WISP_START: Point = { x: 2, y: 10 };
export const SALT_CENTER: Point = { x: 10, y: 10 };
export const SECOND_SALT_CENTER: Point = { x: 10, y: 16 };

export type Upgrade = 'none' | 'quick' | 'decoy';
export type Loadout = Readonly<{ upgrade: Upgrade; secondCircle: boolean }>;

const GHOST_TIMES: readonly [number, number, number][] = [
    [0, 1, 1],
    [6, 19, 1],
    [12, 1, 19],
    [18, 19, 19],
    [24, 10, 1],
    [30, 10, 19],
    [36, 1, 10],
    [42, 19, 10],
    [48, 5, 1],
    [54, 15, 19],
    [60, 19, 5],
    [66, 1, 15],
];

const YARD_TWO_EXTRA_GHOSTS: readonly [number, number, number][] = [
    [72, 15, 1],
    [78, 1, 5],
    [84, 19, 15],
    [90, 5, 19],
    [96, 10, 5],
    [102, 15, 10],
];

function ghostSpawns(times: readonly [number, number, number][]): Spawn[] {
    return times.map(([tick, x, y]) => ({
        kind: 'ghost',
        tick,
        at: { x, y },
    }));
}

export function yardSpec(yard: 1 | 2, loadout: Loadout): GameSpec {
    const quick = yard === 2 && loadout.upgrade === 'quick';
    const decoy = yard === 2 && loadout.upgrade === 'decoy';
    const ticks = YARD_TICKS[yard === 1 ? 'one' : 'two'];
    const circles = [SALT_CENTER];
    if (yard === 2 && loadout.secondCircle) circles.push(SECOND_SALT_CENTER);
    const ghostMovement = [
        ...(decoy
            ? [
                  {
                      type: 'seek' as const,
                      target: 'lantern',
                      range: DECOY_RANGE,
                      speed: GHOST_SPEED,
                  },
              ]
            : []),
        {
            type: 'seek' as const,
            target: 'wisp',
            range: 100,
            speed: GHOST_SPEED,
        },
    ];
    const spawns: Spawn[] = [
        ...ghostSpawns(
            yard === 2
                ? GHOST_TIMES
                : GHOST_TIMES.filter((_, i) => i % 2 === 0),
        ),
        ...circles.map((at) => ({ kind: 'salt', tick: 0, at })),
        { kind: 'wisp', tick: 0, at: WISP_START },
        ...(decoy ? [{ kind: 'lantern', tick: 1, at: LANTERN_AT }] : []),
    ];
    return {
        version: 1,
        arena: ARENA,
        counters: { caught: 0, touched: 0 },
        kinds: [
            {
                id: 'wisp',
                radius: 1,
                movement: [
                    {
                        type: 'pointer',
                        speed: quick ? QUICK_FEET_SPEED : WISP_SPEED,
                    },
                ],
            },
            { id: 'ghost', radius: 1, movement: ghostMovement },
            { id: 'salt', radius: SALT_RADIUS },
            { id: 'lantern', radius: 1, lifetime: LANTERN_LIFETIME },
        ],
        spawns,
        contacts: [
            {
                first: 'ghost',
                second: 'salt',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'add', counter: 'caught', amount: 1 },
                ],
            },
            {
                first: 'ghost',
                second: 'wisp',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'touched', amount: 1 },
                ],
            },
            {
                first: 'salt',
                second: 'wisp',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'touched', amount: 1 },
                ],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'touched',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            { result: 'won', when: { type: 'tick', atLeast: ticks } },
        ],
    };
}
