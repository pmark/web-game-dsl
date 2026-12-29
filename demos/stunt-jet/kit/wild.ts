/**
 * What the sea is full of. Lost baby turtles swim after whoever touches them, in a line that grows. Jellyfish scatter the
 * line, and those who got lost can be fetched again. Ships are too wide to go around, so the jet dives under them, or
 * leaps over them if it can.
 */
import type { Part } from '../../../src/gamespec/models';
import { createRail } from '../../../src/gamespec/rail';
import { randomFrom } from '../../../src/gamespec/random';
import type { Spawn } from '../../../src/gamespec/spec';
import { svgPicture } from '../../../src/gamespec/sprites';
import { both, larger } from '../models';
import type { Looks } from './looks';
import { AHEAD } from './plan';
import { type Extra, HEIGHT, WIDTH, becomes, reaches } from './rules';

/** The height of a ship in the window, which leaves room to dive under it, and none over it without a Big Leap. */
const SHIP = { y: 14, box: { width: 28, height: 10 } };
const rail = createRail({
    things: {
        turtle: { radius: 2 },
        jelly: { radius: 1.5 },
        // A little bird that hangs from a balloon, too high for any jet that can't leap.
        chick: { radius: 2 },
        ship: { radius: 1, box: SHIP.box },
    },
    ahead: AHEAD,
});
/** Whoever got lost is a little ahead, and can be fetched for this long. */
const LOST = 110;

/** The rules of everything in the sea. */
export const wild: Extra = {
    counters: { turtles: 0, chicks: 0, lost: 0, bumps: 0, shaken: 0 },
    statuses: [{ id: 'dizzy', duration: 36, speed: 0.55 }],
    kinds: [
        ...rail.kinds,
        // One behind the other, so the line swims the same way as the jet did.
        {
            id: 'friend',
            radius: 1,
            movement: [
                { type: 'follow', distance: 1.6, speed: 0.75, trail: true },
            ],
        },
        // Close together on the way down, or a long line would hide the island.
        {
            id: 'friendHome',
            radius: 1,
            movement: [
                { type: 'follow', distance: 0.7, speed: 0.75, trail: true },
            ],
        },
        {
            id: 'homeward',
            radius: 0.5,
            box: { width: WIDTH - 1, height: HEIGHT - 1 },
        },
        // It still belongs to the jet, and floats about until it is fetched.
        {
            id: 'stray',
            radius: 1.6,
            lifetime: LOST,
            friction: 0.012,
            edge: 'bounce',
        },
        // Unseen, and it touches everyone.
        {
            id: 'everywhere',
            radius: 0.5,
            box: { width: WIDTH - 1, height: HEIGHT - 1 },
        },
    ],
    contacts: [
        ...(['turtle', 'chick'] as const).map((second) => ({
            first: 'flyer',
            second,
            effects: [
                { type: 'add', counter: 'turtles', amount: 1 } as const,
                ...(second === 'chick'
                    ? [{ type: 'add', counter: 'chicks', amount: 1 } as const]
                    : []),
                { type: 'join', side: 'second' } as const,
                { type: 'become', side: 'second', kind: 'friend' } as const,
            ],
        })),
        {
            first: 'flyer',
            second: 'stray',
            effects: [
                { type: 'add', counter: 'turtles', amount: 1 },
                { type: 'become', side: 'second', kind: 'friend' },
            ],
        },
        // Only once for each, and then it is past.
        ...['jelly', 'ship'].map((second) => ({
            first: 'flyer',
            second,
            effects: [
                { type: 'add', counter: 'bumps', amount: 1 } as const,
                { type: 'add', counter: 'shaken', amount: 1 } as const,
                { type: 'apply', side: 'first', status: 'dizzy' } as const,
                {
                    type: 'become',
                    side: 'second',
                    kind: `${second}Past`,
                } as const,
            ],
        })),
        {
            first: 'friend',
            second: 'homeward',
            effects: [becomes('friendHome')],
        },
        // A bump scatters the whole line at once.
        {
            first: 'friend',
            second: 'everywhere',
            when: reaches('shaken', 1),
            effects: [
                { type: 'add', counter: 'turtles', amount: -1 },
                { type: 'add', counter: 'lost', amount: 1 },
                { type: 'launch', side: 'first', speed: 0.55 },
                becomes('stray'),
            ],
        },
        {
            first: 'flyer',
            second: 'everywhere',
            when: reaches('shaken', 1),
            effects: [{ type: 'set', counter: 'shaken', to: 0 }],
        },
    ],
    spawns: [
        {
            kind: 'everywhere',
            tick: 0,
            at: { x: WIDTH / 2, y: HEIGHT / 2 },
        },
        {
            kind: 'homeward',
            state: 'landing',
            tick: 1,
            at: { x: WIDTH / 2, y: HEIGHT / 2 },
        },
    ],
    things: rail.things,
};

/** Baby turtles one after another, on a wavy line from here to there. */
export const turtles = (
    state: string,
    tick: number,
    [from, to]: readonly [
        Readonly<{ x: number; y: number }>,
        Readonly<{ x: number; y: number }>,
    ],
    count = 4,
): Spawn[] =>
    Array.from({ length: count }, (_, i) => {
        const part = count > 1 ? i / (count - 1) : 0;
        return rail.put(
            'turtle',
            tick + i * 16,
            {
                x: from.x + (to.x - from.x) * part,
                y: from.y + (to.y - from.y) * part + Math.sin(i * 2) * 0.8,
            },
            state,
        );
    });

/** A field of jellyfish between two heights, with a lane that winds through it and a turtle here and there in the lane. */
export function jellies(
    state: string,
    from: number,
    to: number,
    {
        level,
        top,
        bottom,
    }: Readonly<{ level: number; top: number; bottom: number }>,
): Spawn[] {
    const random = randomFrom(level * 31 + from, 'jellies');
    const spawns: Spawn[] = [];
    let row = 0;
    for (let tick = from; tick <= to; tick += 22 - 2 * level) {
        const lane = {
            x: WIDTH / 2 + 7 * Math.sin(from + tick / 34),
            y: (top + bottom) / 2 + ((bottom - top) / 4) * Math.sin(tick / 23),
        };
        for (let tries = 0, put = 0; tries < 60 && put < 3; tries++) {
            const at = {
                x: 3 + random.next() * (WIDTH - 6),
                y: top + random.next() * (bottom - top),
            };
            if (Math.hypot(at.x - lane.x, at.y - lane.y) < 6) continue;
            spawns.push(rail.put('jelly', tick, at, state));
            put++;
        }
        if (row++ % 2) spawns.push(rail.put('turtle', tick, lane, state));
    }
    return spawns;
}

/** A ship across the whole way, and turtles that dive under it. */
export const ship = (state: string, tick: number): Spawn[] => [
    rail.put('ship', tick, { x: WIDTH / 2, y: SHIP.y }, state),
];
/** Lost chicks in the sky. Only a Big Leap that is at its top at this tick gets there. */
export const chicks = (state: string, tick: number, x: number): Spawn[] =>
    [-12, 0, 12].map((off) =>
        rail.put('chick', tick + off, { x, y: off ? 5.2 : 4.2 }, state),
    );

const turtle: Part[] = [
    {
        shape: 'ball',
        color: '#5fbf5a',
        at: [0, 0, 0.2],
        size: [2.3, 2, 1.3],
    },
    {
        shape: 'pillar',
        color: '#c9e26a',
        at: [0, 0, -0.1],
        size: [2.5, 2.3, 0.35],
    },
    { shape: 'ball', color: '#c9e26a', at: [1.6, 0, 0.3], size: 1.05 },
    ...both({
        shape: 'ball',
        color: '#33305e',
        at: [1.9, 0.36, 0.55],
        size: 0.3,
    }),
    ...[-1, 1].map(
        (side): Part => ({
            shape: 'box',
            color: '#c9e26a',
            at: [0.6, side * 1.6, 0],
            size: [0.7, 1.6, 0.2],
            hinge: [0.6, side * 0.8, 0],
            swings: { far: side * 34, every: 0.7, rolls: true },
        }),
    ),
];
const jelly: Part[] = [
    {
        shape: 'ball',
        color: '#ff5fa8',
        at: [0, 0, 0.6],
        size: [3, 3, 2.2],
        glows: true,
    },
    { shape: 'ball', color: '#ffd0e6', at: [0, 0, 1.2], size: [1.7, 1.7, 1.2] },
    ...[0, 90, 180, 270].map((way): Part => {
        const [x, y] = [
            0.8 * Math.cos((way * Math.PI) / 180),
            0.8 * Math.sin((way * Math.PI) / 180),
        ];
        return {
            shape: 'box',
            color: '#ff9fcb',
            at: [x, y, -1.4],
            size: [0.24, 0.24, 2.8],
            hinge: [x, y, 0],
            swings: { far: 14, every: 1.1 },
        };
    }),
];
/** A little yellow bird under a balloon with the whale's tail on it: that is who can help. */
const chick: Part[] = [
    { shape: 'ball', color: '#ffd23e', at: [0, 0, -0.6], size: 1.9 },
    { shape: 'ball', color: '#ffe88a', at: [0.3, 0, 0.5], size: 1.4 },
    {
        shape: 'cone',
        color: '#f26a3d',
        at: [-0.8, 0, 0.5],
        size: [0.5, 0.5, 0.8],
        turn: [0, -90, 0],
    },
    {
        shape: 'pillar',
        color: '#fff3dc',
        at: [0, 0, 2],
        size: [0.12, 0.12, 2],
    },
    { shape: 'ball', color: '#6fd8ff', at: [0, 0, 4.4], size: [3, 3, 3.5] },
    ...both({
        shape: 'box',
        color: '#ffffff',
        at: [-1.55, 0.55, 4.8],
        size: [0.2, 1.2, 0.5],
        turn: [-28, 0, 0],
    }),
    {
        shape: 'box',
        color: '#ffffff',
        at: [-1.55, 0, 4],
        size: [0.2, 0.4, 1.2],
    },
];
/** Seen from its side. Its waterline is the sea's, two units under the middle of its box. */
const liner = (sail: string): Part[] => [
    {
        shape: 'box',
        color: '#96403a',
        at: [0, 0, -3.4],
        size: [6, 24, 3.4],
    },
    ...both({
        shape: 'cone',
        color: '#96403a',
        at: [0, 13.2, -2.9],
        size: [4.4, 4.6, 4.4],
        turn: [180, 0, 0],
    }),
    { shape: 'box', color: '#ffbf3f', at: [0, 0, -1.6], size: [6.4, 26, 0.6] },
    ...[-8, 0, 8].flatMap((y): Part[] => [
        {
            shape: 'pillar',
            color: '#8a6244',
            at: [0, y, 1.5],
            size: [0.5, 0.5, 7],
        },
        {
            shape: 'box',
            color: sail,
            at: [-0.5, y, 2.2],
            size: [0.4, 6.2, 4.4],
        },
        {
            shape: 'box',
            color: '#ef4d3a',
            at: [-0.75, y, 2.2],
            size: [0.2, 6.2, 1.1],
        },
    ]),
];
const all = (id: string, parts: readonly Part[]) =>
    Object.fromEntries(
        ['', 'Far', 'Past'].map((when) => [id + when, { parts }]),
    );

const turtlePicture = svgPicture(
    40,
    40,
    '<circle cx="20" cy="22" r="13" fill="#5fbf5a" stroke="#27406e" stroke-width="2"/><circle cx="20" cy="8" r="6" fill="#c9e26a" stroke="#27406e" stroke-width="2"/>',
);

export const wildLooks: Looks = {
    unseen: ['everywhere', 'homeward'],
    models: {
        ...all('turtle', larger(turtle, 1.15)),
        ...all('jelly', jelly),
        ...all('chick', chick),
        ...all('ship', liner('#fff3dc')),
        friend: { parts: larger(turtle, 0.55) },
        friendHome: { parts: larger(turtle, 0.55) },
        stray: { parts: larger(turtle, 1) },
    },
    statuses: {
        dizzy: {
            parts: [0, 120, 240].map(
                (way): Part => ({
                    shape: 'ball',
                    color: '#ffd23e',
                    at: [
                        2 * Math.cos((way * Math.PI) / 180),
                        2 * Math.sin((way * Math.PI) / 180),
                        2.2,
                    ],
                    size: 0.7,
                    hinge: [0, 0, 2.2],
                    spins: 1.4,
                    glows: true,
                }),
            ),
        },
    },
    pictures: {
        turtle: turtlePicture,
        friend: turtlePicture,
        friendHome: turtlePicture,
        stray: svgPicture(
            40,
            40,
            '<circle cx="20" cy="22" r="13" fill="#5fbf5a" stroke="#fff" stroke-width="3"/><circle cx="20" cy="8" r="6" fill="#c9e26a" stroke="#fff" stroke-width="3"/>',
        ),
        jelly: svgPicture(
            40,
            50,
            '<path d="M4 22a16 16 0 0 1 32 0Z" fill="#ff5fa8"/><path d="M10 22v22M20 22v26M30 22v22" stroke="#ff9fcb" stroke-width="3"/>',
        ),
        chick: svgPicture(
            40,
            60,
            '<ellipse cx="20" cy="16" rx="14" ry="15" fill="#6fd8ff"/><path d="M20 31v10" stroke="#fff3dc" stroke-width="2"/><circle cx="20" cy="49" r="9" fill="#ffd23e"/>',
        ),
        ship: svgPicture(
            140,
            50,
            '<path d="M2 28h136l-14 20H16Z" fill="#96403a"/><path d="M22 4h26v20H22ZM57 4h26v20H57ZM92 4h26v20H92Z" fill="#fff3dc"/>',
        ),
    },
    bursts: {
        bursts: {
            found: {
                colors: ['#c9e26a', '#ffd23e', '#ffffff'],
                says: '♥',
                count: 16,
                speed: 8,
                falls: 4,
                size: 0.45,
                seconds: 0.7,
            },
            bump: {
                colors: ['#ff5fa8', '#ffffff', '#ffd23e'],
                count: 26,
                speed: 12,
                falls: 6,
                size: 0.7,
                seconds: 0.7,
                puffs: true,
                shake: 0.8,
            },
        },
        cues: [
            { on: 'counter', counter: 'turtles', at: 'flyer', burst: 'found' },
            { on: 'counter', counter: 'bumps', at: 'flyer', burst: 'bump' },
        ],
    },
    sound: {
        sounds: {
            found: {
                wave: 'triangle',
                notes: [660, 880, 1100],
                seconds: 0.22,
                volume: 0.26,
            },
            bump: [
                {
                    wave: 'sine',
                    notes: [240, 120],
                    slide: 0.5,
                    seconds: 0.4,
                    volume: 0.36,
                },
                {
                    wave: 'square',
                    notes: [330, 220, 165],
                    seconds: 0.35,
                    volume: 0.1,
                },
            ],
        },
        cues: [
            { on: 'counter', counter: 'turtles', sound: 'found' },
            { on: 'counter', counter: 'bumps', sound: 'bump' },
        ],
    },
};
