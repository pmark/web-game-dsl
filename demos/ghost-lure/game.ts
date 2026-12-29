/**
 * Ghost Lure rules as GameSpec data. Each yard is a fresh simulation built
 * from one of these specs, so counters, ghosts and the clock restart per yard.
 */
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';

export const ARENA = { width: 20, height: 20 } as const;
export const YARD_TICKS = { one: 96, two: 96 } as const;
/** Ghosts that must be caught to win each yard. Reaching the clock first is a loss. */
export const NEEDED = { one: 2, two: 2 } as const;
export const KID_SPEED = 0.7;
export const QUICK_FEET_SPEED = 1.1;
export const GHOST_SPEED = 0.55;
export const DECOY_RANGE = 6;
export const TRAP_RADIUS = 3;
export const LANTERN_AT: Point = { x: 13, y: 4 };
export const LANTERN_LIFETIME = 40;
export const KID_START: Point = { x: 2, y: 10 };
/** Each trap is spent by the first ghost it catches. */
export const YARD_ONE_TRAPS: readonly Point[] = [
    { x: 5, y: 4 },
    { x: 15, y: 16 },
];
/** The upper trap catches ghosts the lantern pulls in; the lower trap catches the ghost chasing the kid's far side. */
export const YARD_TWO_TRAPS: readonly Point[] = [
    { x: 15, y: 5 },
    { x: 14, y: 15 },
];
/** The unlocked trap sits on the middle diagonal the chasing ghost walks. */
export const UNLOCKED_TRAP: Point = { x: 11, y: 10 };

export type Upgrade = 'none' | 'quick' | 'decoy';
export type Loadout = Readonly<{ upgrade: Upgrade; extraTrap: boolean }>;

/** Ghost spawns as [tick, x, y]. */
export const YARD_ONE_GHOSTS: readonly (readonly [number, number, number])[] = [
    [0, 19, 4],
    [20, 1, 16],
    [44, 10, 19],
];
export const YARD_TWO_GHOSTS: readonly (readonly [number, number, number])[] = [
    [0, 10, 1],
    [0, 7, 19],
    [0, 7, 5],
];

function ghostSpawns(
    times: readonly (readonly [number, number, number])[],
): Spawn[] {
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
    const traps =
        yard === 1
            ? [...YARD_ONE_TRAPS]
            : [
                  ...YARD_TWO_TRAPS,
                  ...(loadout.extraTrap ? [UNLOCKED_TRAP] : []),
              ];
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
            target: 'kid',
            range: 100,
            speed: GHOST_SPEED,
        },
    ];
    const spawns: Spawn[] = [
        ...ghostSpawns(yard === 2 ? YARD_TWO_GHOSTS : YARD_ONE_GHOSTS),
        ...traps.map((at) => ({ kind: 'trap', tick: 0, at })),
        { kind: 'kid', tick: 0, at: KID_START },
        ...(decoy ? [{ kind: 'lantern', tick: 1, at: LANTERN_AT }] : []),
    ];
    return {
        version: 1,
        arena: ARENA,
        counters: { caught: 0, touched: 0 },
        kinds: [
            {
                id: 'kid',
                radius: 1,
                movement: [
                    {
                        type: 'pointer',
                        speed: quick ? QUICK_FEET_SPEED : KID_SPEED,
                    },
                ],
            },
            { id: 'ghost', radius: 1, movement: ghostMovement },
            { id: 'trap', radius: TRAP_RADIUS },
            { id: 'lantern', radius: 1, lifetime: LANTERN_LIFETIME },
        ],
        spawns,
        contacts: [
            {
                first: 'ghost',
                second: 'trap',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'caught', amount: 1 },
                ],
            },
            {
                first: 'ghost',
                second: 'kid',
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
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'caught',
                    comparison: 'at-least',
                    value: yard === 1 ? NEEDED.one : NEEDED.two,
                },
            },
            { result: 'lost', when: { type: 'tick', atLeast: ticks } },
        ],
    };
}
