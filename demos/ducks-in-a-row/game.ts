/**
 * Ducks in a Row: lead lost ducklings to the pond, and keep foxes off the line.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { GameDefinition } from '../../scaffold/definition';
import type { GameSpec } from '../../src/gamespec/spec';

/** Points to win with. Ducklings brought home in one row score 10, 20, 30... */
export const GOAL = 800;

export const ducks: GameSpec = {
    version: 1,
    seed: 1,
    arena: { width: 18, height: 26 },
    counters: { score: 0, row: 0, eaten: 0 },
    limits: { entities: 60 },
    kinds: [
        { id: 'pond', radius: 2.4 },
        {
            id: 'reeds',
            radius: 0.1,
            emitter: {
                kind: 'lost',
                cooldown: 14,
                chance: 0.8,
                place: 'anywhere',
            },
        },
        {
            id: 'den',
            radius: 0.1,
            emitter: { kind: 'fox', cooldown: 20, place: 'edge' },
        },
        // It gives up and hides in the reeds if nobody comes.
        { id: 'lost', radius: 0.55, lifetime: 130 },
        {
            id: 'duckling',
            radius: 0.55,
            movement: [
                { type: 'follow', distance: 1.2, speed: 0.8, trail: true },
            ],
        },
        {
            id: 'mother',
            radius: 0.9,
            movement: [{ type: 'pointer', speed: 0.5 }],
        },
        // Afraid of the mother, so she can turn back and chase it off.
        {
            id: 'fox',
            radius: 0.8,
            movement: [
                { type: 'flee', target: 'mother', range: 2.5, speed: 0.2 },
                { type: 'seek', target: 'duckling', range: 40, speed: 0.36 },
            ],
        },
    ],
    spawns: [
        { kind: 'pond', tick: 0, at: { x: 9, y: 13 } },
        { kind: 'reeds', tick: 0, at: { x: 9, y: 13 } },
        { kind: 'den', tick: 0, at: { x: 9, y: 13 } },
        { kind: 'mother', tick: 0, at: { x: 9, y: 19 } },
        { kind: 'lost', tick: 0, at: { x: 5, y: 21 } },
        { kind: 'lost', tick: 0, at: { x: 13, y: 22 } },
        { kind: 'lost', tick: 0, at: { x: 14, y: 7 } },
        { kind: 'lost', tick: 0, at: { x: 4, y: 5 } },
    ],
    contacts: [
        {
            first: 'mother',
            second: 'lost',
            effects: [
                { type: 'join', side: 'second' },
                { type: 'become', side: 'second', kind: 'duckling' },
                // A new row. What it is worth is counted at the pond.
                { type: 'set', counter: 'row', to: 0 },
            ],
        },
        {
            first: 'pond',
            second: 'duckling',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'row', amount: 1 },
                { type: 'add', counter: 'score', amount: 10, times: 'row' },
            ],
        },
        {
            // It runs off with its catch, and the row closes up.
            first: 'fox',
            second: 'duckling',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'eaten', amount: 1 },
                { type: 'remove', side: 'first' },
            ],
        },
        // She is slower to turn back than to run home, but it is gone for good.
        {
            first: 'mother',
            second: 'fox',
            effects: [{ type: 'remove', side: 'second' }],
        },
        // Foxes don't swim, and don't stack up on each other.
        {
            first: 'pond',
            second: 'fox',
            effects: [{ type: 'push', side: 'second' }],
        },
        {
            first: 'fox',
            second: 'fox',
            effects: [
                { type: 'push', side: 'first', share: 0.5 },
                { type: 'push', side: 'second', share: 0.5 },
            ],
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
        { result: 'lost', when: { type: 'tick', atLeast: 1080 } },
    ],
};

const duck = {
    pixels: [
        '....yyy...',
        '...yykyy..',
        '...yyyyooo',
        '...yyyyoo.',
        'y..yyyy...',
        'yyyyyyyy..',
        'ywwyyyyyy.',
        'yywwyyyyy.',
        '.yyyyyyy..',
        '...o..o...',
    ],
};

export const game: GameDefinition = {
    title: 'Ducks in a Row',
    cabinet: {
        panel: '#54b7dc',
        trim: '#12303f',
        marquee: '#ffe35c',
        buttons: ['#f07818', '#fff1a8'],
    },
    instructions: `Slide your thumb to lead the mother duck. Lost ducklings line up behind her. Bring them to the pond: the longer the row, the more each one is worth. Foxes snatch ducklings, so turn back and chase them off. Get ${GOAL} points within 90 seconds.`,
    sprites: {
        pictures: {
            water: { circle: '#58b7e8' },
            mother: {
                ...duck,
                colors: {
                    y: '#ffffff',
                    k: '#22333b',
                    o: '#ff9a2e',
                    w: '#cfd9e6',
                },
            },
            duckling: {
                ...duck,
                colors: {
                    y: '#ffd23f',
                    k: '#22333b',
                    o: '#ff8a1f',
                    w: '#f2b01e',
                },
            },
            lost: {
                ...duck,
                colors: {
                    y: '#d9c58a',
                    k: '#22333b',
                    o: '#c98a4a',
                    w: '#bba768',
                },
            },
            fox: {
                pixels: [
                    '......r..r',
                    '......rrrr',
                    'ww....rkrk',
                    'rrr...rrrr',
                    'rrrr..rwwk',
                    '.rrrrrrww.',
                    '..rrrrrr..',
                    '..rrrrrr..',
                    '..r.rr.r..',
                    '..k.kk.k..',
                ],
                colors: { r: '#e0602a', w: '#fff3e6', k: '#3a2118' },
            },
        },
        kinds: {
            pond: 'water',
            reeds: null,
            den: null,
            lost: { pictures: ['lost'], size: 1.3, faces: 'right' },
            duckling: { pictures: ['duckling'], size: 1.3, faces: 'right' },
            fox: { pictures: ['fox'], size: 1.3, faces: 'right' },
            mother: { pictures: ['mother'], size: 1.3, faces: 'right' },
        },
    },
    // A new run each time the page loads. Start over plays the same one again.
    spec: { ...ducks, seed: Date.now() % 100_000 },
};
