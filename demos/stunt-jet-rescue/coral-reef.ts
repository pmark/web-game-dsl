/** A baby whale is caught in a net under water. Whoever cuts it free can leap as high as a whale. */
import type { Part } from '../../src/gamespec/models';
import type { GameSpec } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import type { Flight, Looks } from '../stunt-jet/kit/looks';
import { AHEAD, SWINGS, around, planFlight, spot } from '../stunt-jet/kit/plan';
import { rescueFeel } from '../stunt-jet/kit/rescues';
import {
    type Extra,
    becomes,
    flightRules,
    reaches,
} from '../stunt-jet/kit/rules';
import {
    GIFT,
    calf,
    calfPicture,
    pal,
    sea,
    seaLooks,
    showsLeap,
} from '../stunt-jet/kit/sea';
import { COMES, comes, stopsOf } from '../stunt-jet/kit/stops';
import {
    chicks,
    jellies,
    ship,
    turtles,
    wild,
    wildLooks,
} from '../stunt-jet/kit/wild';
import { arch, coral, jelly } from './models';
import { RANGE, SEA_WAY, SURFACE, UNDER, reefFor } from './reef';

export const plan = planFlight({
    way: [
        spot(208, 56, 12),
        spot(196, 37, 14),
        spot(176, 19, 6),
        spot(151, 9, SEA_WAY),
        ...around(122, () => SEA_WAY),
        spot(152, 250, SEA_WAY),
        spot(181, 239, 1),
        spot(202, 217, 10),
    ],
    stops: [690],
    rides: 0.82,
    // It stays behind the jet, which swims around the net.
    above: { view: 'behind', close: 0.92, rides: 0.5, high: 0 },
});

/** The knots that hold the net, around the whale in its middle. */
export const KNOTS = [
    { x: 8.5, y: 20 },
    { x: 21.5, y: 20 },
    { x: 21.5, y: 31 },
    { x: 8.5, y: 31 },
];
const WHALE = { x: 15, y: 25.5 };
/** Ticks of the whale's thank you. */
const GIVES = 95;
/** Ticks that the stop waits at most for each knot. */
const EACH = 140;

const stops = stopsOf(plan, {
    as: 'jetWet',
    waits: () => EACH * KNOTS.length,
    gives: { knot: 'knotPast', whale: 'whalePast' },
    gone: ['whalePast'],
});
const net: Extra = {
    ...stops,
    counters: { ...stops.counters, saved: 0, cuts: 0, given: 0 },
    kinds: [
        {
            id: 'whaleFar',
            tags: ['waiting'],
            radius: 2,
            lifetime: COMES,
            drops: [{ on: 'expire', kind: 'whale' }],
        },
        { id: 'whale', tags: ['waiting'], radius: 2 },
        // It swims to the jet to say thank you, and the jet waits for it. Whoever gets away gets the gift all the same.
        {
            id: 'whaleFree',
            tags: ['waiting'],
            radius: 1.6,
            lifetime: 90,
            movement: [
                { type: 'seek', target: 'flyer', range: 60, speed: 0.32 },
            ],
            drops: [{ on: 'expire', kind: 'whaleGives' }],
        },
        // There it stays for a while, and everyone can see what the jet has got.
        {
            id: 'whaleGives',
            tags: ['waiting'],
            radius: 1.6,
            lifetime: GIVES,
            gravity: { x: 0, y: -0.0012 },
        },
        // It waits for the next flight.
        { id: 'whalePast', radius: 2 },
        {
            id: 'knotFar',
            tags: ['waiting'],
            radius: 1.7,
            lifetime: COMES,
            drops: [{ on: 'expire', kind: 'knot' }],
        },
        { id: 'knot', tags: ['waiting'], radius: 1.7 },
        { id: 'knotPast', radius: 1.7, lifetime: 200 },
    ],
    spawns: [
        comes(plan, 0, 'whaleFar', WHALE),
        ...KNOTS.map((at) => comes(plan, 0, 'knotFar', at)),
    ],
    contacts: [
        {
            first: 'flyer',
            second: 'knot',
            effects: [
                { type: 'add', counter: 'cuts', amount: 1 },
                { type: 'remove', side: 'second' },
            ],
        },
        {
            // It is always in the sea, so this only waits for the last knot.
            first: 'whale',
            second: 'sea',
            when: reaches('cuts', KNOTS.length),
            effects: [
                becomes('whaleFree'),
                { type: 'add', counter: 'saved', amount: 1 },
            ],
        },
        {
            first: 'whaleFree',
            second: 'flyer',
            effects: [becomes('whaleGives')],
        },
        {
            first: 'whaleGives',
            second: 'sea',
            when: { ...reaches('given', 0), comparison: 'at-most' },
            effects: [
                { type: 'add', counter: 'given', amount: 1 },
                { type: 'add', counter: GIFT, amount: 1 },
            ],
        },
    ],
    things: {
        whaleFar: { view: 'behind', ahead: AHEAD },
        whale: { view: 'behind', ahead: 0 },
        whaleFree: { view: 'behind', ahead: 0 },
        whaleGives: { view: 'behind', ahead: 0 },
        whalePast: { view: 'behind', ahead: 0 },
        knotFar: { view: 'behind', ahead: AHEAD },
        knot: { view: 'behind', ahead: 0 },
        knotPast: { view: 'behind', ahead: 0 },
    },
};
const extras = [sea(plan, SURFACE), wild, net];

const scenes = (level: number) => [
    ...turtles('flying', 300, [
        { x: 21, y: 24 },
        { x: 9, y: 28 },
    ]),
    ...jellies('flying', 385, 470, { level, ...UNDER }),
    ...ship('flying', 540),
    ...turtles('flying', 590, [
        { x: 12, y: 27 },
        { x: 18, y: 25 },
    ]),
    // Right after the whale is free, it shows how to leap. Nothing else is on.
    ...showsLeap('onward1', 270, 15, SURFACE),
    ...chicks('onward1', 270, 15),
    pal('onward1', 270, 15, SURFACE),
    ...showsLeap('onward1', 410, 11, SURFACE),
    ...ship('onward1', 410),
    ...chicks('onward1', 410, 11),
    pal('onward1', 410, 11, SURFACE),
    ...jellies('onward1', 455, 500, { level, ...UNDER }),
    ...ship('onward1', 590),
    ...chicks('onward1', 590, 18),
    pal('onward1', 590, 18, SURFACE),
];

export const specFor = (level: number): GameSpec =>
    flightRules({
        level,
        plan,
        range: RANGE,
        goal: { counter: 'saved', value: 1 },
        extras,
        spawns: scenes(level),
    });

/** Behind the knots, so that the jet is always in front of it. */
const back = (parts: readonly Part[]): Part[] =>
    parts.map((part) => {
        const by = ([x, y, z]: readonly [number, number, number]) =>
            [x + 5, y, z] as const;
        return {
            ...part,
            at: by(part.at ?? [0, 0, 0]),
            ...(part.hinge && { hinge: by(part.hinge) }),
        };
    });
const rope = (
    from: readonly [number, number],
    to: readonly [number, number],
): Part => {
    const [y, z] = [to[0] - from[0], to[1] - from[1]];
    return {
        shape: 'box',
        color: '#ffbf3f',
        at: [3, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
        size: [0.22, 0.22, Math.hypot(y, z)],
        turn: [(Math.atan2(-y, z) * 180) / Math.PI, 0, 0],
    };
};
/** Every knot, to the left and up from the whale. */
const corners = KNOTS.map(({ x, y }) => [WHALE.x - x, WHALE.y - y] as const);
/** Two ropes from corner to corner, four around, and a smaller net inside. */
const ropes = corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % corners.length];
    const part = ([y, z]: readonly [number, number], much: number) =>
        [y * much, z * much] as const;
    return [
        rope([0, 0], corner),
        ...[0.45, 0.75].map((much) =>
            rope(part(corner, much), part(next, much)),
        ),
    ];
});
const caught = { parts: [...back(calf), ...ropes] };
const knot: Part[] = [
    {
        shape: 'ball',
        color: '#ff8fb0',
        at: [0, 0, 0],
        size: 1.5,
        glows: true,
    },
    {
        shape: 'ring',
        color: '#fff3dc',
        at: [0, 0, 0],
        size: 3.6,
        thick: 0.26,
        turn: [0, 90, 0],
        glows: true,
    },
];

const looks: Looks = {
    models: {
        whaleFar: caught,
        whale: caught,
        whalePast: caught,
        whaleFree: { parts: back(calf) },
        whaleGives: { parts: back(calf) },
        knotFar: { parts: knot },
        knot: { parts: knot },
        knotPast: { parts: knot },
    },
    unseen: ['whaleFar', 'knotFar'],
    pictures: {
        whale: svgPicture(
            60,
            60,
            '<path d="M4 16c8 0 10 6 13 9 7-9 33-11 39 5-6 16-30 18-41 6C10 34 4 30 4 16Z" fill="#4f8fc4" stroke="#27406e" stroke-width="2"/><path d="M2 2l56 56M58 2 2 58M30 2v56M2 30h56" stroke="#ffbf3f" stroke-width="2"/>',
        ),
        whaleGives: calfPicture,
        whaleFree: svgPicture(
            60,
            60,
            '<path d="M4 16c8 0 10 6 13 9 7-9 33-11 39 5-6 16-30 18-41 6C10 34 4 30 4 16Z" fill="#4f8fc4" stroke="#27406e" stroke-width="2"/>',
        ),
        knot: svgPicture(
            40,
            40,
            '<circle cx="20" cy="20" r="15" fill="none" stroke="#fff3dc" stroke-width="4"/><circle cx="20" cy="20" r="8" fill="#ff8fb0"/>',
        ),
    },
    bursts: {
        bursts: {
            cut: {
                colors: ['#ffbf3f', '#ff8fb0', '#ffffff'],
                count: 26,
                speed: 10,
                falls: 3,
                size: 0.5,
                seconds: 0.8,
            },
            gift: {
                says: 'New power!',
                colors: ['#6fd8ff', '#ffffff', '#fff6a8', '#ffd23e'],
                count: 120,
                speed: 15,
                falls: -2,
                size: 0.7,
                seconds: 2.4,
                ring: 9,
            },
        },
        cues: [
            { on: 'counter', counter: 'cuts', at: 'flyer', burst: 'cut' },
            { on: 'counter', counter: 'given', at: 'flyer', burst: 'gift' },
        ],
    },
    sound: {
        sounds: {
            cut: {
                wave: 'triangle',
                notes: [880, 1175],
                seconds: 0.2,
                volume: 0.3,
            },
            // A fanfare, and nothing else sounds like it.
            gift: [
                {
                    wave: 'square',
                    notes: [392, 392, 523, 659, 784, 784, 1047, 1047],
                    seconds: 1.7,
                    volume: 0.16,
                },
                {
                    wave: 'triangle',
                    notes: [196, 262, 330, 392, 523, 523],
                    seconds: 1.7,
                    volume: 0.26,
                },
            ],
        },
        cues: [
            { on: 'counter', counter: 'cuts', sound: 'cut' },
            { on: 'counter', counter: 'given', sound: 'gift' },
        ],
    },
};

export const coralReef: Flight = {
    plan,
    specFor,
    extras,
    setting: reefFor(plan, {
        // Early morning.
        sky: {
            haze: '#f7b9a8',
            light: '#ffe3b8',
            shade: '#a99be8',
            shallow: '#7fe0cc',
            deep: '#2a9aa0',
            cloud: '#fff3dc',
            under: '#1f9fa8',
        },
        more: ({ scatter, near }) => {
            const deep = (high: number, at: { x: number; y: number }) =>
                high < -16 && near(at) > 5 && near(at) < 24;
            return [
                { parts: arch('#ff7f6b'), at: scatter(12, deep, 26) },
                { parts: coral('#ef4d3a'), at: scatter(70, deep, 4) },
                { parts: coral('#6fd8c4'), at: scatter(60, deep, 4) },
                {
                    parts: jelly,
                    at: scatter(26, deep, 12).map((at, i) => ({
                        ...at,
                        up: 7 + (i % 5) * 1.6,
                    })),
                },
            ];
        },
    }),
    looks: [seaLooks, wildLooks, rescueFeel, looks],
};
