/**
 * Star Tug: flick a tug, tow drifting crates home in one long line, and keep
 * the line clear of the saws.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { GameDefinition } from '../../scaffold/definition';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';

/** Points to win with. Crates brought home in one tow score 10, 20, 30... */
export const GOAL = 150;
export const FUEL = 9;
/** Arena units to pull back for a full-strength flick. */
export const REACH = 7;

const DOCK: Point = { x: 9, y: 21.5 };
const each = (kind: string, places: readonly Point[]): Spawn[] =>
    places.map((at) => ({ kind, tick: 0, at }));

export const tug: GameSpec = {
    version: 1,
    arena: { width: 18, height: 26 },
    counters: { score: 0, fuel: FUEL, tow: 0 },
    states: ['aim', 'roll', 'dry'],
    kinds: [
        { id: 'dock', radius: 2.2 },
        { id: 'rock', radius: 1.3 },
        { id: 'crate', radius: 0.6 },
        {
            id: 'towed',
            radius: 0.6,
            movement: [
                { type: 'follow', distance: 1.4, speed: 1.4, trail: true },
            ],
        },
        {
            id: 'saw',
            radius: 0.9,
            movement: [{ type: 'patrol', axis: 'x', speed: 0.16 }],
        },
        { id: 'tug', radius: 0.9, edge: 'bounce', friction: 0.05 },
    ],
    spawns: [
        ...each('dock', [DOCK]),
        ...each('rock', [
            { x: 5, y: 9.5 },
            { x: 13, y: 9.5 },
        ]),
        ...each('crate', [
            { x: 3, y: 17 },
            { x: 15, y: 17 },
            { x: 9, y: 12 },
            { x: 2, y: 8 },
            { x: 16, y: 8 },
            { x: 9, y: 7 },
            { x: 4, y: 3 },
            { x: 9, y: 2.5 },
            { x: 14, y: 3 },
        ]),
        ...each('saw', [
            { x: 3, y: 14.5 },
            { x: 14, y: 5 },
        ]),
        { kind: 'tug', tick: 0, at: DOCK },
    ],
    commands: [
        {
            id: 'flick',
            target: 'tug',
            state: 'aim',
            cost: { counter: 'fuel', amount: 1 },
            effects: [{ type: 'launch', side: 'first', speed: 1.5 }],
        },
    ],
    contacts: [
        {
            first: 'tug',
            second: 'crate',
            effects: [
                { type: 'join', side: 'second' },
                { type: 'become', side: 'second', kind: 'towed' },
                // A new tow. What it is worth is counted at the dock.
                { type: 'set', counter: 'tow', to: 0 },
            ],
        },
        {
            first: 'dock',
            second: 'towed',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'tow', amount: 1 },
                { type: 'add', counter: 'score', amount: 10, times: 'tow' },
            ],
        },
        // The tug is too tough for a saw. A crate it cuts off drifts free again.
        {
            first: 'saw',
            second: 'towed',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'spawn', side: 'second', kind: 'crate' },
            ],
        },
        {
            first: 'rock',
            second: 'tug',
            effects: [
                { type: 'bounce', side: 'second' },
                { type: 'push', side: 'second' },
            ],
        },
    ],
    timers: [
        // Out of fuel. It waits for the whole line to dock, then drifts off.
        {
            state: 'dry',
            at: 18,
            target: 'tug',
            effects: [{ type: 'remove', side: 'first' }],
        },
    ],
    transitions: [
        {
            from: 'aim',
            to: 'roll',
            when: {
                type: 'count',
                of: 'launched',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            from: 'aim',
            to: 'dry',
            when: {
                type: 'counter',
                counter: 'fuel',
                comparison: 'at-most',
                value: 0,
            },
        },
        {
            from: 'roll',
            to: 'aim',
            when: {
                type: 'count',
                of: 'launched',
                comparison: 'at-most',
                value: 0,
            },
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'score',
                comparison: 'at-least',
                value: GOAL,
            },
        },
        {
            result: 'lost',
            when: {
                type: 'count',
                of: 'tug',
                comparison: 'at-most',
                value: 0,
            },
        },
    ],
};

export const game: GameDefinition = {
    title: 'Star Tug',
    cabinet: {
        panel: '#3f8f8a',
        trim: '#0e1a2c',
        marquee: '#d6fff4',
        buttons: ['#e5582a', '#ffc91f'],
    },
    instructions: `Pull back anywhere and let go to flick the tug. Crates it touches line up behind it. Tow them to the green dock: the longer the line, the more each one is worth. Saws cut the line but not the tug. Get ${GOAL} points with ${FUEL} flicks.`,
    howTo: {
        hand: 'flick',
        hero: 'tug',
        do: 'Pull back, let go',
        get: { pictures: ['crate', 'dock'], words: 'Tow crates home' },
        avoid: { pictures: ['saw'], words: 'Watch out for saws' },
        say: 'Pull back and let go. Tow the crates home.',
    },
    flick: { command: 'flick', reach: REACH },
    gauge: {
        counter: 'fuel',
        label: 'Fuel',
        icon: '⛽',
        color: '#ffa62b',
        low: 2,
    },
    // Says what a flick took right where everyone looks, at the tug.
    bursts: {
        bursts: {
            burn: {
                colors: ['#ffa62b', '#ffe08a'],
                count: 10,
                speed: 6,
                says: '{fuel} ⛽',
                seconds: 1.1,
            },
        },
        cues: [{ on: 'state', state: 'roll', at: 'tug', burst: 'burn' }],
    },
    sprites: {
        pictures: {
            dock: { circle: '#2f8f6b' },
            rock: {
                pixels: [
                    '..gggg..',
                    '.gghggg.',
                    'gghhgggg',
                    'ggggggdg',
                    'gggggddg',
                    'ggdggggg',
                    '.gddggg.',
                    '..gggg..',
                ],
                colors: { g: '#7c8496', h: '#a3abbd', d: '#5b6274' },
            },
            crate: {
                pixels: [
                    'oooooo',
                    'olyylo',
                    'oyllyo',
                    'oyllyo',
                    'olyylo',
                    'oooooo',
                ],
                colors: { o: '#a86a24', y: '#ffc45c', l: '#d9923a' },
            },
            saw: {
                pixels: [
                    '...r..r.',
                    'r.rrrr..',
                    '.rwwwwr.',
                    '.rwkkwrr',
                    'rrwkkwr.',
                    '.rwwwwr.',
                    '..rrrr.r',
                    '.r..r...',
                ],
                colors: { r: '#ff5d6c', w: '#ffd9dd', k: '#5a1722' },
            },
            sawTurned: {
                pixels: [
                    '.r..r...',
                    '..rrrr.r',
                    '.rwwwwr.',
                    'rrwkkwr.',
                    '.rwkkwrr',
                    '.rwwwwr.',
                    'r.rrrr..',
                    '...r..r.',
                ],
                colors: { r: '#ff5d6c', w: '#ffd9dd', k: '#5a1722' },
            },
            tug: {
                pixels: [
                    '...bb...',
                    '..bbbb..',
                    '.bbccbb.',
                    'bbcwccbb',
                    'bbccccbb',
                    '.bbccbb.',
                    'obbbbbbo',
                    'oo.bb.oo',
                ],
                colors: {
                    b: '#5aa9ff',
                    c: '#1d3a66',
                    w: '#d8f0ff',
                    o: '#ffb14d',
                },
            },
        },
        kinds: {
            dock: 'dock',
            rock: 'rock',
            crate: 'crate',
            towed: 'crate',
            saw: { pictures: ['saw', 'sawTurned'], every: 2, size: 1.1 },
            tug: { pictures: ['tug'], size: 1.15 },
        },
    },
    spec: tug,
};
