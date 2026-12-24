/**
 * Map Sketch: the same few rules on any map you type. The drawing says where
 * things are, and the kinds and contacts below say what they do.
 */
import { type MapSpec, readMap } from '../../src/gamespec/map.js';
import type { GameSpec } from '../../src/gamespec/spec.js';

export const TICKS_PER_SECOND = 12;

export const legend = {
    '.': null,
    '#': 'wall',
    '~': 'bog',
    '^': 'fire',
    P: 'hero',
    b: 'beetle',
    g: 'gem',
} as const satisfies MapSpec['legend'];

export const rows = [
    '################',
    '#g....#...~~..g#',
    '#.....#...~~...#',
    '#..#..#..b.....#',
    '#..#.....####..#',
    '#..#......g.#..#',
    '#..####..#..#..#',
    '#.....#..####..#',
    '#.b...#........#',
    '#.....###.^^^.##',
    '####........b..#',
    '#...~~~........#',
    '#.g.~~~~..###..#',
    '#...~~~~..#g...#',
    '#.........###..#',
    '#..##..........#',
    '#..#g..^^......#',
    '#..##.....b....#',
    '#..............#',
    '#......P.......#',
    '################',
];

export function game(drawing: readonly string[]): GameSpec {
    const { arena, spawns, at } = readMap({ rows: drawing, legend });
    if (at.P.length !== 1)
        throw new TypeError(`Draw exactly one P, not ${at.P.length}`);
    if (at.g.length === 0)
        throw new TypeError('Draw at least one g to collect');
    return {
        version: 1,
        arena,
        counters: { gems: at.g.length, hearts: 3 },
        statuses: [
            { id: 'stuck', duration: 2, speed: 0.35 },
            {
                id: 'burning',
                duration: 36,
                speed: 1.3,
                damage: { amount: 1, every: 12 },
            },
        ],
        kinds: [
            { id: 'wall', radius: 0.5 },
            { id: 'bog', radius: 0.5 },
            { id: 'fire', radius: 0.4 },
            { id: 'gem', radius: 0.35 },
            {
                id: 'beetle',
                radius: 0.38,
                health: 2,
                tags: ['walker'],
                movement: [
                    { type: 'seek', target: 'hero', range: 6, speed: 0.17 },
                ],
            },
            {
                id: 'hero',
                radius: 0.38,
                tags: ['walker'],
                movement: [{ type: 'pointer', speed: 0.36 }],
            },
        ],
        spawns,
        contacts: [
            // The ground treats everyone the same, so beetles can be tricked.
            {
                first: 'walker',
                second: 'bog',
                effects: [{ type: 'apply', side: 'first', status: 'stuck' }],
            },
            {
                first: 'walker',
                second: 'fire',
                effects: [{ type: 'apply', side: 'first', status: 'burning' }],
            },
            // You put out a fire you step on, and it costs a heart.
            {
                first: 'hero',
                second: 'fire',
                effects: [
                    { type: 'add', counter: 'hearts', amount: -1 },
                    { type: 'remove', side: 'second' },
                ],
            },
            // A beetle gets one bite.
            {
                first: 'hero',
                second: 'beetle',
                effects: [
                    { type: 'add', counter: 'hearts', amount: -1 },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'hero',
                second: 'gem',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'gems', amount: -1 },
                ],
            },
            {
                first: 'walker',
                second: 'walker',
                effects: [
                    { type: 'push', side: 'first', share: 0.5 },
                    { type: 'push', side: 'second', share: 0.5 },
                ],
            },
            // Last, so nothing is shoved into a wall.
            {
                first: 'walker',
                second: 'wall',
                effects: [{ type: 'push', side: 'first' }],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'gems',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'hearts',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
    };
}
