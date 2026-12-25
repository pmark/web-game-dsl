/**
 * Pond: keep algae, minnows and pike alive together for three minutes.
 *
 * Nothing here says how many of anything there should be. Algae spread where
 * there is room, fish that eat well have young, and fish that don't starve.
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { GameSpec } from '../../src/gamespec/spec';

export const LENGTH = 2160;

export const pond: GameSpec = {
    version: 1,
    seed: 1,
    arena: { width: 18, height: 24 },
    counters: { food: 4, nets: 2, caught: 0 },
    limits: { entities: 260 },
    kinds: [
        {
            id: 'algae',
            radius: 0.75,
            tags: ['green'],
            emitter: {
                kind: 'spore',
                cooldown: 36,
                chance: 0.5,
                place: 'anywhere',
            },
        },
        // Settles only where there is room, so a full pond stops filling.
        {
            id: 'spore',
            radius: 0.75,
            lifetime: 6,
            tags: ['green'],
            drops: [{ on: 'expire', kind: 'algae' }],
        },
        { id: 'flake', radius: 0.4, lifetime: 150 },
        // One that has eaten rests, and may have young. Then it is hungry again.
        {
            id: 'minnow',
            radius: 0.55,
            health: 6,
            tags: ['fish', 'small'],
            movement: [
                { type: 'flee', target: 'pike', range: 2.4, speed: 0.17 },
                { type: 'seek', target: 'flake', range: 8, speed: 0.19 },
                { type: 'seek', target: 'algae', range: 7, speed: 0.13 },
                { type: 'patrol', axis: 'x', speed: 0.12 },
            ],
        },
        {
            id: 'fullMinnow',
            radius: 0.55,
            lifetime: 66,
            tags: ['fish', 'small'],
            movement: [
                { type: 'flee', target: 'pike', range: 2.4, speed: 0.17 },
                { type: 'patrol', axis: 'x', speed: 0.09 },
            ],
            emitter: { kind: 'fry', cooldown: 48, chance: 0.5 },
            drops: [{ on: 'expire', kind: 'minnow' }],
        },
        {
            id: 'fry',
            radius: 0.34,
            lifetime: 60,
            tags: ['small'],
            movement: [
                { type: 'flee', target: 'pike', range: 2, speed: 0.15 },
                { type: 'patrol', axis: 'y', speed: 0.08 },
            ],
            drops: [{ on: 'expire', kind: 'minnow' }],
        },
        {
            id: 'pike',
            radius: 1,
            health: 11,
            tags: ['fish', 'big'],
            movement: [
                { type: 'seek', target: 'small', range: 8, speed: 0.21 },
                { type: 'patrol', axis: 'y', speed: 0.14 },
            ],
        },
        {
            id: 'fullPike',
            radius: 1,
            lifetime: 120,
            tags: ['fish', 'big'],
            movement: [{ type: 'patrol', axis: 'x', speed: 0.09 }],
            emitter: { kind: 'pikelet', cooldown: 80, chance: 0.35 },
            drops: [{ on: 'expire', kind: 'pike' }],
        },
        {
            id: 'pikelet',
            radius: 0.55,
            lifetime: 160,
            tags: ['big'],
            movement: [{ type: 'patrol', axis: 'x', speed: 0.1 }],
            drops: [{ on: 'expire', kind: 'pike' }],
        },
        // Unseen. It goes wherever the tap was, to drop food there.
        {
            id: 'hand',
            radius: 0.05,
            movement: [{ type: 'pointer', speed: 60 }],
        },
    ],
    spawns: [
        { kind: 'hand', tick: 0, at: { x: 9, y: 12 } },
        ...[
            [3, 4],
            [8, 3],
            [14, 5],
            [5, 9],
            [11, 9],
            [15, 12],
            [3, 14],
            [9, 14],
            [13, 17],
            [5, 19],
            [10, 21],
            [15, 21],
            [2, 21],
            [7, 6],
        ].map(([x, y]) => ({ kind: 'algae', tick: 0, at: { x, y } })),
        ...[
            [4, 6],
            [10, 6],
            [13, 10],
            [6, 12],
            [9, 18],
            [14, 19],
            [4, 17],
        ].map(([x, y]) => ({ kind: 'minnow', tick: 0, at: { x, y } })),
        { kind: 'pike', tick: 0, at: { x: 16, y: 2 } },
        { kind: 'pike', tick: 0, at: { x: 2, y: 23 } },
    ],
    contacts: [
        {
            first: 'spore',
            second: 'algae',
            effects: [{ type: 'remove', side: 'first' }],
        },
        {
            first: 'minnow',
            second: 'algae',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'become', side: 'first', kind: 'fullMinnow' },
            ],
        },
        {
            first: 'minnow',
            second: 'flake',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'become', side: 'first', kind: 'fullMinnow' },
            ],
        },
        {
            first: 'pike',
            second: 'small',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'become', side: 'first', kind: 'fullPike' },
            ],
        },
        {
            first: 'fish',
            second: 'fish',
            effects: [
                { type: 'push', side: 'first', share: 0.3 },
                { type: 'push', side: 'second', share: 0.3 },
            ],
        },
    ],
    timers: [
        // Hunger.
        {
            at: 24,
            every: 24,
            target: 'fish',
            effects: [{ type: 'damage', side: 'first', amount: 1 }],
        },
        {
            at: 72,
            every: 72,
            effects: [{ type: 'add', counter: 'food', amount: 1 }],
        },
        {
            at: 120,
            every: 120,
            effects: [{ type: 'add', counter: 'nets', amount: 1 }],
        },
    ],
    commands: [
        {
            id: 'feed',
            target: 'hand',
            cost: { counter: 'food', amount: 1 },
            effects: [{ type: 'spawn', side: 'first', kind: 'flake' }],
        },
        {
            id: 'net',
            target: 'fish',
            cost: { counter: 'nets', amount: 1 },
            effects: [
                { type: 'remove', side: 'first' },
                { type: 'add', counter: 'caught', amount: 1 },
            ],
        },
    ],
    outcomes: [
        ...['green', 'small', 'big'].map(
            (of) =>
                ({
                    result: 'lost',
                    when: {
                        type: 'count',
                        of,
                        comparison: 'at-most',
                        value: 0,
                    },
                }) as const,
        ),
        { result: 'won', when: { type: 'tick', atLeast: LENGTH } },
    ],
};
