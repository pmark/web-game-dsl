/**
 * Paint Tag: two colors of dots repaint each other, and you tip the balance.
 *
 * A dot that loses its last coat comes back in the other color, so every loss
 * counts twice, and whoever is outnumbered on the spot loses. Nobody plans
 * anything: each dot goes for the nearest of the other color.
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import { readMap } from '../../src/gamespec/map';
import type { ContactEffect, GameSpec } from '../../src/gamespec/spec';

export const LENGTH = 1800;

const { arena, spawns } = readMap({
    rows: [
        '..................',
        '..T.....T......T..',
        '....t..t..t..t....',
        '..t..t..t..t..t...',
        '..................',
        '...####....####...',
        '......#....#......',
        '......#....#......',
        '..................',
        '.......t..t.......',
        '..................',
        '####....##....####',
        '........##........',
        '..................',
        '......#....#......',
        '......#....#......',
        '...####....####...',
        '..................',
        '....c..c..c..c....',
        '.....c..c..c......',
        '........Y.........',
        '..................',
        '........C.........',
        '..................',
    ],
    legend: {
        '.': null,
        '#': 'wall',
        t: 'teal',
        c: 'coral',
        T: 'tealPot',
        C: 'coralPot',
        Y: 'you',
    },
});

/** They knock each other back, so a fight is a string of blows. */
const recoil: ContactEffect[] = [
    { type: 'push', side: 'first', share: 0.5, distance: 0.5 },
    { type: 'push', side: 'second', share: 0.5, distance: 0.5 },
];

export const paintTag: GameSpec = {
    version: 1,
    seed: 1,
    arena,
    counters: { sparks: 2 },
    limits: { entities: 104 },
    statuses: [
        // Every coral dot that can see the flag comes to it before it fights.
        { id: 'flagged', duration: 60, tags: ['flag'] },
        { id: 'dazed', duration: 9, speed: 0.35 },
    ],
    kinds: [
        { id: 'wall', radius: 0.5 },
        {
            id: 'coral',
            radius: 0.5,
            health: 5,
            tags: ['warm', 'dot', 'coralSide'],
            movement: [
                {
                    type: 'seek',
                    target: 'flag',
                    range: 14,
                    speed: 0.24,
                    route: true,
                },
                {
                    type: 'seek',
                    target: 'cool',
                    range: 40,
                    speed: 0.13,
                    route: true,
                },
            ],
            drops: [{ on: 'defeat', kind: 'teal' }],
        },
        {
            id: 'teal',
            radius: 0.5,
            health: 5,
            tags: ['cool', 'dot', 'tealSide'],
            movement: [
                {
                    type: 'seek',
                    target: 'warm',
                    range: 40,
                    speed: 0.13,
                    route: true,
                },
            ],
            drops: [{ on: 'defeat', kind: 'coral' }],
        },
        // A coral dot with a thick coat, for a while.
        {
            id: 'champion',
            radius: 0.7,
            health: 10,
            lifetime: 84,
            tags: ['warm', 'dot', 'coralSide'],
            movement: [
                {
                    type: 'seek',
                    target: 'cool',
                    range: 40,
                    speed: 0.14,
                    route: true,
                },
            ],
            drops: [
                { on: 'defeat', kind: 'teal' },
                { on: 'expire', kind: 'coral' },
            ],
        },
        // Whoever has pots gets new dots. Break the other side's.
        {
            id: 'tealPot',
            radius: 0.95,
            health: 16,
            tags: ['cool', 'pot'],
            emitter: { kind: 'teal', cooldown: 96 },
        },
        {
            id: 'coralPot',
            radius: 0.95,
            health: 24,
            tags: ['warm', 'pot'],
            emitter: { kind: 'coral', cooldown: 64 },
        },
        {
            id: 'you',
            radius: 0.6,
            movement: [{ type: 'pointer', speed: 0.42, route: true }],
        },
    ],
    spawns,
    contacts: [
        ...['dot', 'you'].flatMap((first) =>
            ['wall', 'pot'].map(
                (second) =>
                    ({
                        first,
                        second,
                        effects: [{ type: 'push', side: 'first' }],
                    }) as const,
            ),
        ),
        ...(
            [
                ['coral', 'tealPot'],
                ['champion', 'tealPot'],
                ['teal', 'coralPot'],
            ] as const
        ).map(
            ([first, second]) =>
                ({
                    first,
                    second,
                    effects: [
                        {
                            type: 'damage',
                            side: 'second',
                            amount: 1,
                            chance: first === 'champion' ? 0.24 : 0.08,
                        },
                    ],
                }) as const,
        ),
        {
            first: 'coral',
            second: 'teal',
            effects: [
                { type: 'damage', side: 'first', amount: 1, chance: 0.3 },
                { type: 'damage', side: 'second', amount: 1, chance: 0.3 },
                ...recoil,
            ],
        },
        {
            first: 'champion',
            second: 'teal',
            effects: [
                { type: 'damage', side: 'first', amount: 1, chance: 0.3 },
                { type: 'damage', side: 'second', amount: 1, chance: 0.5 },
                ...recoil,
            ],
        },
        {
            first: 'coral',
            second: 'champion',
            effects: [{ type: 'push', side: 'first', share: 0.6 }],
        },
        // You can't be painted, only slowed down, so you can hold a gap.
        {
            first: 'you',
            second: 'teal',
            effects: [
                { type: 'apply', side: 'first', status: 'dazed' },
                { type: 'push', side: 'second', distance: 0.6 },
            ],
        },
        ...['coral', 'champion', 'teal'].map(
            (side) =>
                ({
                    first: side,
                    second: side,
                    effects: [
                        { type: 'push', side: 'first', share: 0.5 },
                        { type: 'push', side: 'second', share: 0.5 },
                    ],
                }) as const,
        ),
    ],
    // Coming to the flag also mends a dot's coat.
    proximity: [
        {
            first: 'flag',
            second: 'coral',
            range: 2.6,
            enter: [{ type: 'heal', side: 'second', amount: 5 }],
        },
    ],
    commands: [
        {
            id: 'rally',
            target: 'you',
            cost: { counter: 'sparks', amount: 1 },
            effects: [{ type: 'apply', side: 'first', status: 'flagged' }],
        },
        {
            id: 'coat',
            target: 'coral',
            cost: { counter: 'sparks', amount: 1 },
            effects: [{ type: 'become', side: 'first', kind: 'champion' }],
        },
    ],
    timers: [
        {
            at: 156,
            every: 156,
            effects: [{ type: 'add', counter: 'sparks', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'count',
                of: 'cool',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            result: 'lost',
            when: {
                type: 'count',
                of: 'warm',
                comparison: 'at-most',
                value: 0,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: LENGTH } },
    ],
};
