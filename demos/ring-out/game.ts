import type { GameSpec } from '../../src/gamespec/spec';

const half = { type: 'push', share: 0.5 } as const;

/**
 * Nothing here can be hurt, only moved. Crowding and whirlpools move the hero
 * as they move foes, so a crowd can shove you in.
 */
export const ringOut = {
    version: 1,
    arena: { width: 18, height: 28 },
    counters: { sunk: 0, fallen: 0 },
    limits: { entities: 70 },
    statuses: [
        // From a star: heavier hitting, with two bumpers circling you.
        { id: 'mighty', duration: 96, carries: [{ kind: 'bumper', count: 2 }] },
    ],
    kinds: [
        // Drawn first, so everything else is on top.
        { id: 'whirl', radius: 3.4 },
        { id: 'hole', radius: 1.3 },
        { id: 'post', radius: 1.1 },
        {
            id: 'gate',
            radius: 0.9,
            emitter: { kind: 'imp', cooldown: 28 },
        },
        {
            id: 'den',
            radius: 1.2,
            emitter: { kind: 'brute', cooldown: 150 },
        },
        { id: 'horn', radius: 0.8 },
        { id: 'star', radius: 0.8 },
        { id: 'wave', radius: 6.5, lifetime: 2 },
        {
            id: 'imp',
            radius: 0.7,
            tags: ['body', 'foe'],
            movement: [
                { type: 'seek', target: 'hero', range: 60, speed: 0.17 },
            ],
        },
        // Too heavy to shove by hand. Lead it past a hole, or blow the horn.
        {
            id: 'brute',
            radius: 1.3,
            tags: ['foe', 'heavy'],
            movement: [{ type: 'seek', target: 'hero', range: 60, speed: 0.1 }],
        },
        {
            id: 'bumper',
            radius: 0.7,
            movement: [{ type: 'orbit', distance: 2.6, period: 20 }],
        },
        {
            id: 'hero',
            radius: 0.9,
            tags: ['body'],
            movement: [{ type: 'pointer', speed: 0.5 }],
        },
    ],
    spawns: [
        { kind: 'whirl', tick: 0, at: { x: 4.6, y: 9 } },
        { kind: 'hole', tick: 0, at: { x: 4.6, y: 9 } },
        { kind: 'whirl', tick: 0, at: { x: 13.4, y: 19 } },
        { kind: 'hole', tick: 0, at: { x: 13.4, y: 19 } },
        { kind: 'post', tick: 0, at: { x: 13, y: 9.5 } },
        { kind: 'post', tick: 0, at: { x: 5, y: 18.5 } },
        { kind: 'gate', tick: 0, at: { x: 16.5, y: 1.5 } },
        { kind: 'gate', tick: 0, at: { x: 1.5, y: 26.5 } },
        { kind: 'den', tick: 0, at: { x: 9, y: 1.5 } },
        { kind: 'hero', tick: 0, at: { x: 9, y: 14 } },
        { kind: 'star', tick: 150, at: { x: 9, y: 3 } },
        { kind: 'horn', tick: 260, at: { x: 2, y: 25 } },
        { kind: 'star', tick: 420, at: { x: 9, y: 25 } },
        { kind: 'horn', tick: 520, at: { x: 16, y: 5 } },
        { kind: 'star', tick: 700, at: { x: 2, y: 14 } },
        { kind: 'horn', tick: 780, at: { x: 9, y: 14 } },
    ],
    contacts: [
        // Everybody is solid. Posts and brutes don't give way to a push.
        {
            first: 'body',
            second: 'body',
            effects: [
                { ...half, side: 'first' },
                { ...half, side: 'second' },
            ],
        },
        {
            first: 'heavy',
            second: 'heavy',
            effects: [
                { ...half, side: 'first' },
                { ...half, side: 'second' },
            ],
        },
        {
            first: 'body',
            second: 'heavy',
            effects: [{ type: 'push', side: 'first' }],
        },
        {
            first: 'body',
            second: 'post',
            effects: [{ type: 'push', side: 'first' }],
        },
        {
            first: 'heavy',
            second: 'post',
            effects: [{ type: 'push', side: 'first' }],
        },
        // Whirls pull in whatever comes near, and holes swallow it.
        {
            first: 'whirl',
            second: 'body',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: -0.1 },
            ],
        },
        {
            first: 'whirl',
            second: 'heavy',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: -0.1 },
            ],
        },
        // The hero bumps a foe harder than plain crowding does.
        {
            first: 'hero',
            second: 'imp',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: 0.6 },
            ],
        },
        {
            first: 'bumper',
            second: 'foe',
            effects: [
                { type: 'push', side: 'second', share: 1, distance: 1.6 },
            ],
        },
        {
            first: 'wave',
            second: 'foe',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: 4.5 },
            ],
        },
        {
            first: 'hero',
            second: 'horn',
            effects: [
                { type: 'spawn', side: 'second', kind: 'wave' },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            first: 'hero',
            second: 'star',
            effects: [
                { type: 'apply', side: 'first', status: 'mighty' },
                { type: 'remove', side: 'second' },
            ],
        },
    ],
    proximity: [
        {
            first: 'hole',
            second: 'foe',
            range: 1.1,
            enter: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'sunk', amount: 1 },
            ],
        },
        {
            first: 'hole',
            second: 'hero',
            range: 1.1,
            enter: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'fallen', amount: 1 },
            ],
        },
    ],
    outcomes: [
        {
            result: 'lost',
            when: {
                type: 'counter',
                counter: 'fallen',
                comparison: 'at-least',
                value: 1,
            },
        },
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'sunk',
                comparison: 'at-least',
                value: 35,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 1080 } },
    ],
} as const satisfies GameSpec;

export const game = {
    title: 'Ring Out',
    cabinet: {
        panel: '#8054c2',
        trim: '#17102c',
        marquee: '#ffd9f2',
        buttons: ['#e5385f', '#ffc91f'],
    },
    instructions:
        'Slide your thumb to steer. Nobody gets hurt here, only shoved. Sink 35 foes in the whirlpools within 90 seconds, and don\u2019t get shoved in yourself. Yellow stars give you bumpers. Blue horns blow everyone back.',
    colors: {
        whirl: '#4b6cb733',
        hole: '#101935',
        post: '#7a6a58',
        gate: '#c9b8a5',
        den: '#a08a78',
        horn: '#35b6e6',
        star: '#f2c230',
        wave: '#35b6e655',
        imp: '#ed6475',
        brute: '#a5304a',
        bumper: '#f2c230',
        hero: '#2f9e6e',
    } as Record<string, string>,
    spec: ringOut as GameSpec,
};
