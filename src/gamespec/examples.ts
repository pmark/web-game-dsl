/**
 * Original, data-only GameSpec examples. Each one is plain JSON-compatible
 * data; `src/__tests__/gamespec-families.test.ts` replays them and checks the
 * tick traces documented in `README.md`.
 */
import type { GameSpec, Point } from './spec.js';

/** Steer a cursor to two coins while a sprite patrols, flees when close, and a proximity counter tracks it. */
export const collectionExample = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { coins: 0, near: 0 },
    kinds: [
        { id: 'cursor', radius: 1, movement: [{ type: 'pointer', speed: 2 }] },
        { id: 'coin', radius: 1 },
        {
            id: 'sprite',
            radius: 1,
            movement: [
                { type: 'flee', target: 'cursor', range: 4, speed: 1 },
                { type: 'patrol', axis: 'x', speed: -1 },
            ],
        },
    ],
    spawns: [
        { kind: 'cursor', tick: 0, at: { x: 2, y: 10 } },
        { kind: 'coin', tick: 0, at: { x: 6, y: 10 } },
        { kind: 'coin', tick: 0, at: { x: 6, y: 16 } },
        { kind: 'sprite', tick: 0, at: { x: 14, y: 6 } },
    ],
    contacts: [
        {
            first: 'cursor',
            second: 'coin',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'coins', amount: 1 },
            ],
        },
    ],
    proximity: [
        {
            first: 'cursor',
            second: 'sprite',
            range: 4,
            enter: [{ type: 'add', counter: 'near', amount: 1 }],
            leave: [{ type: 'add', counter: 'near', amount: -1 }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'coins',
                comparison: 'at-least',
                value: 2,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 10 } },
    ],
} as const satisfies GameSpec;

/** A tower fires at the first raider in range; raiders wear down the gate. */
export const defenseExample = {
    version: 1,
    arena: { width: 24, height: 12 },
    counters: { hits: 0, breaches: 0, wave: 0 },
    kinds: [
        {
            id: 'gate',
            radius: 1,
            health: 2,
        },
        {
            id: 'tower',
            radius: 1,
            emitter: {
                kind: 'bolt',
                cooldown: 2,
                aim: { target: 'raider', range: 12, speed: 4, select: 'first' },
            },
        },
        { id: 'bolt', radius: 1, lifetime: 3 },
        {
            id: 'raider',
            radius: 1,
            health: 2,
            movement: [{ type: 'seek', target: 'gate', range: 30, speed: 1 }],
        },
    ],
    spawns: [
        { kind: 'gate', tick: 0, at: { x: 2, y: 6 } },
        { kind: 'tower', tick: 0, at: { x: 4, y: 6 } },
        { kind: 'raider', tick: 1, at: { x: 13, y: 6 } },
        { kind: 'raider', tick: 1, at: { x: 22, y: 6 } },
    ],
    contacts: [
        {
            first: 'bolt',
            second: 'raider',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
                { type: 'add', counter: 'hits', amount: 1 },
            ],
        },
        {
            first: 'raider',
            second: 'gate',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
                { type: 'add', counter: 'breaches', amount: 1 },
            ],
        },
    ],
    timers: [
        {
            at: 1,
            every: 4,
            effects: [{ type: 'add', counter: 'wave', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'breaches',
                comparison: 'at-least',
                value: 2,
            },
        },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'hits',
                comparison: 'at-least',
                value: 4,
            },
        },
    ],
} as const satisfies GameSpec;

/** Pick up a parcel, then deliver it before the one-shot deadline fires. */
export const courierExample = {
    version: 1,
    arena: { width: 20, height: 12 },
    counters: { carried: 0, delivered: 0, late: 0 },
    states: ['pickup', 'deliver', 'done'],
    kinds: [
        { id: 'courier', radius: 1, movement: [{ type: 'pointer', speed: 3 }] },
        { id: 'parcel', radius: 1 },
        { id: 'dropoff', radius: 1 },
    ],
    spawns: [
        { kind: 'courier', tick: 0, at: { x: 2, y: 6 } },
        { kind: 'parcel', tick: 0, at: { x: 8, y: 6 } },
        { kind: 'dropoff', tick: 0, at: { x: 14, y: 6 } },
    ],
    contacts: [
        {
            first: 'courier',
            second: 'parcel',
            state: 'pickup',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'carried', amount: 1 },
            ],
        },
        {
            first: 'courier',
            second: 'dropoff',
            state: 'deliver',
            effects: [{ type: 'add', counter: 'delivered', amount: 1 }],
        },
    ],
    timers: [{ at: 6, effects: [{ type: 'add', counter: 'late', amount: 1 }] }],
    transitions: [
        {
            from: 'pickup',
            to: 'deliver',
            when: {
                type: 'counter',
                counter: 'carried',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            from: 'deliver',
            to: 'done',
            when: {
                type: 'counter',
                counter: 'delivered',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
    outcomes: [
        { result: 'won', when: { type: 'state', state: 'done' } },
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'late',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
} as const satisfies GameSpec;

/**
 * Drops turn one shot into a chain: a bolt sets off a keg, its blast sets off
 * the next keg, that blast splits a slime, and squashed slimelets leave gems.
 * `demos/chain-reaction/` stages this exact spec.
 */
export const chainReactionExample = {
    version: 1,
    arena: { width: 24, height: 14 },
    counters: { gems: 0, hurt: 0 },
    kinds: [
        {
            id: 'hero',
            radius: 0.7,
            movement: [{ type: 'pointer', speed: 0.5 }],
            emitter: {
                kind: 'bolt',
                cooldown: 10,
                aim: { target: 'slime', range: 9, speed: 1 },
            },
        },
        { id: 'bolt', radius: 0.3, lifetime: 14 },
        {
            id: 'keg',
            radius: 0.8,
            health: 1,
            drops: [{ on: 'defeat', kind: 'blast' }],
        },
        // Touches things on exactly one tick, the one after it appears.
        { id: 'blast', radius: 2.4, lifetime: 2 },
        {
            id: 'slime',
            radius: 1,
            health: 2,
            movement: [{ type: 'seek', target: 'hero', range: 30, speed: 0.1 }],
            drops: [
                { on: 'defeat', kind: 'slimelet', offset: { x: 0, y: -1.2 } },
                { on: 'defeat', kind: 'slimelet', offset: { x: 0, y: 1.2 } },
            ],
        },
        {
            id: 'slimelet',
            radius: 0.5,
            health: 1,
            movement: [{ type: 'flee', target: 'hero', range: 4, speed: 0.3 }],
            drops: [{ on: 'defeat', kind: 'gem' }],
        },
        { id: 'gem', radius: 0.4 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 3, y: 7 } },
        { kind: 'keg', tick: 0, at: { x: 7, y: 7 } },
        { kind: 'keg', tick: 0, at: { x: 10, y: 7 } },
        { kind: 'keg', tick: 0, at: { x: 18, y: 4 } },
        { kind: 'keg', tick: 0, at: { x: 18, y: 10 } },
        { kind: 'slime', tick: 0, at: { x: 15, y: 7 } },
        { kind: 'slime', tick: 60, at: { x: 22, y: 2 } },
        { kind: 'slime', tick: 60, at: { x: 22, y: 12 } },
    ],
    contacts: [
        {
            first: 'bolt',
            second: 'keg',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        {
            first: 'bolt',
            second: 'slime',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        {
            first: 'blast',
            second: 'keg',
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'blast',
            second: 'slime',
            effects: [{ type: 'damage', side: 'second', amount: 2 }],
        },
        {
            first: 'blast',
            second: 'slimelet',
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'hero',
            second: 'slimelet',
            effects: [{ type: 'damage', side: 'second', amount: 1 }],
        },
        {
            first: 'hero',
            second: 'gem',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'gems', amount: 1 },
            ],
        },
        {
            first: 'hero',
            second: 'slime',
            effects: [{ type: 'add', counter: 'hurt', amount: 1 }],
        },
        {
            first: 'hero',
            second: 'blast',
            effects: [{ type: 'add', counter: 'hurt', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'hurt',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'gems',
                comparison: 'at-least',
                value: 6,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 720 } },
    ],
} as const satisfies GameSpec;

/**
 * One compact arena that exercises all seven behavior families. The demo in
 * `demos/kitchen-sink/` renders this exact spec at 12 ticks per second.
 */
export const kitchenSinkExample = {
    version: 1,
    arena: { width: 32, height: 20 },
    counters: { cores: 0, escaped: 0, beacon: 0, beat: 0 },
    states: ['collect', 'armed', 'clear'],
    kinds: [
        {
            id: 'player',
            radius: 1,
            health: 5,
            movement: [{ type: 'pointer', speed: 0.5 }],
        },
        {
            id: 'sprite',
            radius: 0.8,
            movement: [
                { type: 'flee', target: 'player', range: 5, speed: 0.4 },
                { type: 'patrol', axis: 'y', speed: 0.2 },
            ],
        },
        { id: 'beacon', radius: 0.6 },
        { id: 'ember', radius: 0.8 },
        { id: 'herb', radius: 0.8 },
        { id: 'bumper', radius: 1 },
        { id: 'ball', radius: 0.7 },
        { id: 'core', radius: 0.7, lifetime: 72 },
        { id: 'exit', radius: 1.2 },
        { id: 'drone', radius: 1, health: 3 },
        {
            id: 'tower',
            radius: 1,
            emitter: {
                kind: 'bolt',
                cooldown: 18,
                aim: {
                    target: 'drone',
                    range: 16,
                    speed: 0.8,
                    select: 'first',
                },
            },
        },
        { id: 'bolt', radius: 0.4, lifetime: 24 },
    ],
    spawns: [
        { kind: 'player', tick: 0, at: { x: 4, y: 10 } },
        { kind: 'sprite', tick: 0, at: { x: 14, y: 10 } },
        { kind: 'beacon', tick: 0, at: { x: 8, y: 4 } },
        { kind: 'ember', tick: 0, at: { x: 4, y: 15 } },
        { kind: 'herb', tick: 0, at: { x: 8, y: 17 } },
        { kind: 'bumper', tick: 0, at: { x: 16, y: 2 } },
        { kind: 'bumper', tick: 0, at: { x: 30, y: 2 } },
        {
            kind: 'ball',
            tick: 0,
            at: { x: 22, y: 2 },
            velocity: { x: 0.4, y: 0 },
        },
        { kind: 'exit', tick: 0, at: { x: 2, y: 2 } },
        { kind: 'tower', tick: 0, at: { x: 29, y: 17 } },
        { kind: 'drone', tick: 0, at: { x: 16, y: 16 } },
        { kind: 'drone', tick: 0, at: { x: 24, y: 12 } },
        { kind: 'core', tick: 12, at: { x: 12, y: 6 } },
        { kind: 'core', tick: 36, at: { x: 20, y: 9 } },
        { kind: 'core', tick: 60, at: { x: 12, y: 13 } },
        { kind: 'core', tick: 96, at: { x: 22, y: 6 } },
        { kind: 'core', tick: 132, at: { x: 6, y: 9 } },
        { kind: 'core', tick: 168, at: { x: 18, y: 13 } },
        { kind: 'core', tick: 204, at: { x: 10, y: 10 } },
    ],
    contacts: [
        {
            first: 'player',
            second: 'core',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'cores', amount: 1 },
            ],
        },
        {
            first: 'player',
            second: 'ember',
            effects: [
                { type: 'damage', side: 'first', amount: 2 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'player',
            second: 'herb',
            effects: [
                { type: 'heal', side: 'first', amount: 3 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'ball',
            second: 'bumper',
            effects: [{ type: 'bounce', side: 'first', axis: 'x' }],
        },
        {
            first: 'ball',
            second: 'player',
            effects: [{ type: 'bounce', side: 'first', axis: 'x' }],
        },
        {
            first: 'bolt',
            second: 'drone',
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'damage', side: 'second', amount: 1 },
            ],
        },
        {
            first: 'player',
            second: 'exit',
            state: 'armed',
            effects: [{ type: 'add', counter: 'escaped', amount: 1 }],
        },
    ],
    proximity: [
        {
            first: 'player',
            second: 'beacon',
            range: 3,
            enter: [{ type: 'add', counter: 'beacon', amount: 1 }],
            leave: [{ type: 'add', counter: 'beacon', amount: -1 }],
        },
    ],
    timers: [
        {
            at: 12,
            every: 12,
            effects: [{ type: 'add', counter: 'beat', amount: 1 }],
        },
    ],
    transitions: [
        {
            from: 'collect',
            to: 'armed',
            when: {
                type: 'counter',
                counter: 'cores',
                comparison: 'at-least',
                value: 3,
            },
        },
        {
            from: 'armed',
            to: 'clear',
            when: {
                type: 'counter',
                counter: 'escaped',
                comparison: 'at-least',
                value: 1,
            },
        },
    ],
    outcomes: [
        { result: 'won', when: { type: 'state', state: 'clear' } },
        { result: 'lost', when: { type: 'tick', atLeast: 1800 } },
    ],
} as const satisfies GameSpec;

/** Pointer waypoints, each held for `ticks`, that visit every family in the kitchen sink. */
export const kitchenSinkPlayPath = [
    {
        to: { x: 8, y: 7 },
        ticks: 16,
        note: 'Cross the beacon ring and back out',
    },
    { to: { x: 4, y: 15 }, ticks: 24, note: 'Touch the ember: hp 5→3' },
    { to: { x: 8, y: 17 }, ticks: 20, note: 'Touch the herb: hp clamps at 5' },
    { to: { x: 12, y: 13 }, ticks: 16, note: 'Collect a core' },
    { to: { x: 20, y: 9 }, ticks: 24, note: 'Collect a core' },
    { to: { x: 22, y: 6 }, ticks: 20, note: 'Third core arms the exit' },
    { to: { x: 2, y: 2 }, ticks: 60, note: 'Reach the exit' },
] as const;

/** Expands waypoints into per-tick `step()` inputs: the point, then `undefined` to keep it. */
export function playPathInputs(
    path: readonly Readonly<{ to: Point; ticks: number }>[],
): (Point | undefined)[] {
    return path.flatMap(({ to, ticks }) => [
        to,
        ...Array.from({ length: ticks - 1 }, () => undefined),
    ]);
}
