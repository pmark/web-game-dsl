/**
 * Sheepdog: herd twelve sheep into the pen before the wolves thin the flock.
 *
 * Sheep only do two things: run from what scares them and drift back to the
 * others. The jams, the splits and the stragglers all come from that.
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import { type MapSpec, readMap } from '../../src/gamespec/map';
import type { GameSpec } from '../../src/gamespec/spec';

export const SHEEP = 12;
/** Losing this many loses the game. */
export const MOST_EATEN = 4;
export const LENGTH = 1800;

const field: MapSpec = {
    rows: [
        '......#....#......',
        '......#....#......',
        '......#..H.#......',
        '......#....#......',
        '......#....#......',
        '.....#......#.....',
        '#####........#####',
        '..................',
        '..................',
        '..................',
        '..................',
        '.......s..........',
        '...s.......s..s...',
        '...##.............',
        '...###............',
        '....#......s......',
        '....s.........s...',
        '.s................',
        '..........##......',
        '.....s...###...s..',
        '.........##.......',
        '..................',
        '...s.........s....',
        '..................',
        '.........D........',
        '..................',
    ],
    legend: {
        '.': null,
        '#': 'fence',
        H: 'pen',
        s: 'sheep',
        D: 'dog',
    },
};
const { arena, spawns } = readMap(field);

/** Where wolves come out of the woods, and when. */
const WOLVES = [
    [180, 0.8, 20],
    [300, 17.2, 10],
    [400, 1, 9],
    [500, 17, 24],
    [590, 16.8, 14],
    [680, 0.8, 24],
    [770, 9, 25.2],
    [860, 0.8, 12],
    [950, 17.2, 20],
    [1060, 9, 25.2],
    [1180, 1, 9],
    [1320, 17, 9],
    [1460, 9, 25.2],
] as const;

export const sheepdog: GameSpec = {
    version: 1,
    seed: 1,
    arena,
    counters: { penned: 0, eaten: 0, barks: 2 },
    statuses: [{ id: 'barking', duration: 10, tags: ['loud'] }],
    kinds: [
        { id: 'fence', radius: 0.5 },
        { id: 'pen', radius: 1.5 },
        // Unseen. Calm sheep drift towards it, so none is lost in a corner.
        { id: 'meadow', radius: 0.1 },
        {
            id: 'sheep',
            radius: 0.62,
            movement: [
                { type: 'flee', target: 'loud', range: 7, speed: 0.34 },
                { type: 'flee', target: 'dog', range: 3.6, speed: 0.24 },
                { type: 'flee', target: 'wolf', range: 3, speed: 0.15 },
                { type: 'seek', target: 'meadow', range: 40, speed: 0.025 },
            ],
        },
        // Safe, and out of everyone's way.
        {
            id: 'penned',
            radius: 0.5,
            movement: [{ type: 'seek', target: 'pen', range: 40, speed: 0.1 }],
        },
        {
            id: 'dog',
            radius: 0.7,
            movement: [{ type: 'pointer', speed: 0.5, route: true }],
        },
        // It fears the dog and slips around the fences to reach a sheep.
        {
            id: 'wolf',
            radius: 0.75,
            movement: [
                { type: 'flee', target: 'loud', range: 10, speed: 0.42 },
                { type: 'flee', target: 'dog', range: 2.6, speed: 0.26 },
                {
                    type: 'seek',
                    target: 'sheep',
                    range: 40,
                    speed: 0.19,
                    route: true,
                },
            ],
        },
    ],
    spawns: [
        ...spawns,
        { kind: 'meadow', tick: 0, at: { x: 9, y: 15 } },
        ...WOLVES.map(([tick, x, y]) => ({
            kind: 'wolf',
            tick,
            at: { x, y },
        })),
    ],
    contacts: [
        {
            first: 'pen',
            second: 'sheep',
            effects: [
                { type: 'become', side: 'second', kind: 'penned' },
                { type: 'add', counter: 'penned', amount: 1 },
            ],
        },
        // It runs off with its catch.
        {
            first: 'wolf',
            second: 'sheep',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'eaten', amount: 1 },
                { type: 'remove', side: 'first' },
            ],
        },
        {
            first: 'dog',
            second: 'wolf',
            effects: [{ type: 'remove', side: 'second' }],
        },
        ...['sheep', 'dog', 'wolf', 'penned'].map(
            (first) =>
                ({
                    first,
                    second: 'fence',
                    effects: [{ type: 'push', side: 'first' }],
                }) as const,
        ),
        // They crowd, so a narrow gate jams.
        ...(['sheep', 'penned'] as const).map(
            (kind) =>
                ({
                    first: kind,
                    second: kind,
                    effects: [
                        { type: 'push', side: 'first', share: 0.5 },
                        { type: 'push', side: 'second', share: 0.5 },
                    ],
                }) as const,
        ),
    ],
    commands: [
        {
            id: 'bark',
            target: 'dog',
            cost: { counter: 'barks', amount: 1 },
            effects: [{ type: 'apply', side: 'first', status: 'barking' }],
        },
    ],
    timers: [
        {
            at: 240,
            every: 240,
            effects: [{ type: 'add', counter: 'barks', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'eaten',
                comparison: 'at-least',
                value: MOST_EATEN,
            },
        },
        {
            result: 'won',
            when: {
                type: 'count',
                of: 'sheep',
                comparison: 'at-most',
                value: 0,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: LENGTH } },
    ],
};
