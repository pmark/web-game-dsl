/**
 * A sea that the jet can dive into. Touching the water turns it into a fast little submarine, and
 * leaving it turns it back, by itself and with no button. The window lies across the waves.
 */
import type { Part } from '../../../src/gamespec/models';
import type { Spawn } from '../../../src/gamespec/spec';
import { svgPicture } from '../../../src/gamespec/sprites';
import { both, jet, larger } from '../models';
import type { Looks } from './looks';
import type { FlightPlan } from './plan';
import { type Extra, HEIGHT, WIDTH, becomes, rail } from './rules';

/** Half the width of the waves, where the jet is neither here nor there and stays what it was. */
const WAVES = 1.6;
/** How a Big Leap goes up, and how it comes down again. Up and down it takes less than `CALM` ticks. */
const LEAP = { speed: 0.9, falls: 0.034 };
/** Ticks at the end of each leg in which nobody leaps high any more, so that no leap is cut off. */
const CALM = 70;
/** Ticks from the waves to the top of a leap. */
const RISES = Math.round(LEAP.speed / LEAP.falls);
/** The deep begins this far under the waves. Whoever dives into it with the whale's tail is charged for a while. */
const DEEP = 8;
const CHARGED = 60;
/** Whoever has saved the baby whale has its tail, and can leap high. The page keeps this counter. */
export const GIFT = 'whaleTail';

/** The rules of a sea whose waves are at this height in the window. */
export function sea(plan: FlightPlan, surface: number): Extra {
    const deep = HEIGHT - surface - WAVES;
    const high = surface - WAVES;
    const { legs } = plan;
    const [first, last] = [legs[0], legs[legs.length - 1]];
    /** Unseen, and as wide as the window. */
    const body = (id: string, height: number, ...tags: string[]) => ({
        id,
        tags,
        radius: 0.5,
        box: { width: WIDTH - 1, height },
    });
    /** Before the jet goes down to the water, and when it goes up from there. */
    const [begins, ends] = [first.from - 60, last.to - 20];
    const at = (state: string, at: number, target: string, kind: string) => ({
        state,
        at,
        target,
        effects: [becomes(kind)],
    });
    /** Out of the water, as the jet that it was. */
    const up = [
        becomes('jet'),
        { type: 'add', counter: 'leaps', amount: 1 } as const,
    ];
    const has = {
        type: 'counter',
        counter: GIFT,
        comparison: 'at-least',
        value: 1,
    } as const;
    return {
        counters: { dives: 0, leaps: 0, bigLeaps: 0, [GIFT]: 0 },
        statuses: [
            // It is on the jet from then on, in every flight.
            { id: 'tail' },
            { id: 'charged', duration: CHARGED, tags: ['charged'] },
        ],
        kinds: [
            // Everywhere, so that whoever has the gift wears it from the start.
            {
                id: 'mirror',
                radius: 0.5,
                box: { width: WIDTH - 1, height: HEIGHT - 1 },
            },
            body('deep', deep - DEEP),
            // The water, from the waves down.
            body('sea', deep),
            // The air over it, and the same when it is too late for a Big Leap.
            body('sky', high),
            body('skyCalm', high, 'calm'),
            // All of the window, for a jet that is still wet when the course goes up.
            body('open', HEIGHT - 2, 'calm'),
            {
                id: 'jetWet',
                tags: ['flyer', 'held'],
                radius: 1.2,
                movement: [{ type: 'pointer', speed: 0.6 }],
            },
            // The thumb only moves it to the sides, until it is back in the water.
            {
                id: 'jetLeap',
                tags: ['flyer'],
                radius: 1.2,
                gravity: { x: 0, y: LEAP.falls },
                movement: [{ type: 'pointer', speed: 0.6, axis: 'x' }],
            },
            // The whale waits under the waves, and leaps beside the jet once it is a friend.
            { id: 'palFar', radius: 1, lifetime: 2 },
            {
                id: 'pal',
                radius: 1,
                gravity: { x: 0, y: LEAP.falls },
                lifetime: 2 * RISES + 10,
            },
        ],
        spawns: [
            { kind: 'mirror', tick: 0, at: { x: WIDTH / 2, y: HEIGHT / 2 } },
            {
                kind: 'deep',
                state: first.state,
                tick: begins,
                at: { x: WIDTH / 2, y: HEIGHT - (deep - DEEP) / 2 },
            },
            {
                kind: 'sea',
                state: first.state,
                tick: begins,
                at: { x: WIDTH / 2, y: HEIGHT - deep / 2 },
            },
            {
                kind: 'sky',
                state: first.state,
                tick: begins,
                at: { x: WIDTH / 2, y: high / 2 },
            },
            {
                kind: 'open',
                state: last.state,
                tick: ends,
                at: { x: WIDTH / 2, y: HEIGHT / 2 },
            },
        ],
        contacts: [
            {
                first: 'jet',
                second: 'sea',
                effects: [
                    becomes('jetWet'),
                    { type: 'add', counter: 'dives', amount: 1 },
                ],
            },
            {
                first: 'jetLeap',
                second: 'sea',
                effects: [
                    becomes('jetWet'),
                    // It stops falling.
                    {
                        type: 'launch',
                        side: 'first',
                        speed: 0.001,
                        way: { x: 0, y: 1 },
                    },
                    { type: 'add', counter: 'dives', amount: 1 },
                ],
            },
            {
                first: 'jetWet',
                second: 'calm',
                // Or it would leap out of the air, once the calm is over.
                effects: [
                    ...up,
                    { type: 'clear', side: 'first', status: 'charged' },
                ],
            },
            {
                first: 'flyer',
                second: 'mirror',
                when: has,
                effects: [{ type: 'apply', side: 'first', status: 'tail' }],
            },
            {
                first: 'jetWet',
                second: 'deep',
                when: has,
                effects: [{ type: 'apply', side: 'first', status: 'charged' }],
            },
            { first: 'jetWet', second: 'sky', effects: up },
            // The last one to say what it becomes counts.
            {
                first: 'charged',
                second: 'sky',
                effects: [
                    becomes('jetLeap'),
                    {
                        type: 'launch',
                        side: 'first',
                        speed: LEAP.speed,
                        way: { x: 0, y: -1 },
                    },
                    { type: 'clear', side: 'first', status: 'charged' },
                    { type: 'add', counter: 'bigLeaps', amount: 1 },
                ],
            },
            {
                first: 'palFar',
                second: 'sea',
                when: has,
                effects: [
                    becomes('pal'),
                    {
                        type: 'launch',
                        side: 'first',
                        speed: LEAP.speed,
                        way: { x: 0, y: -1 },
                    },
                ],
            },
        ],
        timers: [
            ...legs.flatMap(({ state, lasts }, i) => [
                ...(i ? [at(state, 1, 'skyCalm', 'sky')] : []),
                at(
                    state,
                    (i === legs.length - 1 ? ends : lasts) - CALM,
                    'sky',
                    'skyCalm',
                ),
            ]),
            ...['sea', 'deep', 'skyCalm'].map((target) => ({
                state: last.state,
                at: ends,
                target,
                effects: [{ type: 'remove', side: 'first' } as const],
            })),
        ],
        things: { pal: { view: 'behind' }, palFar: { view: 'behind' } },
    };
}

/** The whale leaps beside the jet, and is at its highest at this tick. It only comes once it is a friend. */
export const pal = (
    state: string,
    tick: number,
    x: number,
    surface: number,
): Spawn => ({
    kind: 'palFar',
    state,
    tick: tick - RISES,
    at: { x: x + (x < WIDTH / 2 ? 9 : -9), y: surface + 3 },
});
/** Stars that lead down into the deep, and up again to a leap that is at its top at this tick. */
export const showsLeap = (
    state: string,
    tick: number,
    x: number,
    surface: number,
): Spawn[] =>
    [5, 9, 13, 14, 10, 6, 2].map((down, i) =>
        rail.put(
            'star',
            tick - RISES - 45 + i * 7,
            { x, y: surface + down },
            state,
        ),
    );

/** The same jet under water: its wings are folded to fins, the fire is out, and its tail beats. */
const wet: Part[] = [
    ...jet.filter(
        ({ shape, glows, folds, at = [0, 0, 0] }) =>
            shape !== 'hull' && !glows && !folds && Math.abs(at[1]) < 1.1,
    ),
    {
        shape: 'hull',
        color: '#ffb545',
        at: [-0.4, 0, -0.12],
        size: [2.2, 2.7, 0.24],
    },
    {
        shape: 'box',
        color: '#ffbf3f',
        at: [-2.5, 0, 0.1],
        size: [1.1, 0.2, 2],
        hinge: [-1.8, 0, 0],
        swings: { far: 26, every: 0.45 },
    },
    {
        shape: 'ball',
        color: '#fff2a8',
        at: [2.3, 0, 0],
        size: 0.5,
        glows: true,
    },
];

/** The baby whale, all head and tail, with large eyes. */
export const calf: Part[] = [
    { shape: 'ball', color: '#4f8fc4', at: [0, 0, 0], size: [5, 3.6, 3.2] },
    {
        shape: 'ball',
        color: '#fff3dc',
        at: [0.4, 0, -0.5],
        size: [4.2, 3, 2.6],
    },
    {
        shape: 'cone',
        color: '#4f8fc4',
        at: [-3, 0, 0.3],
        size: [1.7, 1.7, 3],
        turn: [0, -76, 0],
    },
    {
        shape: 'box',
        color: '#4f8fc4',
        at: [-4.3, 0, 0.7],
        size: [1.3, 3.4, 0.3],
        hinge: [-3.2, 0, 0.5],
        swings: { far: 22, every: 0.8 },
    },
    ...both({
        shape: 'box',
        color: '#3d6f9e',
        at: [0.4, 2.2, -0.6],
        size: [1.3, 1.8, 0.25],
        turn: [24, 0, -20],
    }),
    ...both({
        shape: 'ball',
        color: '#ffffff',
        at: [1.5, 1.3, 0.5],
        size: 0.95,
    }),
    ...both({
        shape: 'ball',
        color: '#33305e',
        at: [1.75, 1.55, 0.55],
        size: 0.6,
    }),
];
export const calfPicture = svgPicture(
    60,
    40,
    '<path d="M4 6c8 0 10 6 13 9C24 6 50 4 56 20c-6 16-30 18-41 6C10 24 4 20 4 6Z" fill="#4f8fc4" stroke="#27406e" stroke-width="2"/><circle cx="44" cy="18" r="4" fill="#fff"/><circle cx="45" cy="18" r="2" fill="#27406e"/>',
);

/** The whale's tail, large and bright, on any shape of the jet. */
const tail = (color: string, times: number): Part[] =>
    larger(
        both({
            shape: 'box',
            color,
            // Raised at its ends, as a whale's is, so it shows from behind.
            at: [-3.2, 0.95, 1],
            size: [0.9, 2, 0.45],
            turn: [32, 0, 20],
            hinge: [-2.4, 0, 0.5],
            swings: { far: 24, every: 0.5 },
            glows: true,
        }),
        times,
    );
/** Bubbles of light around a jet that is ready to leap. */
const charge: Part[] = [
    ...tail('#fff6a8', 1.3),
    ...[0, 60, 120, 180, 240, 300].map((way): Part => {
        const [y, z] = [
            2.9 * Math.cos((way * Math.PI) / 180),
            2.9 * Math.sin((way * Math.PI) / 180),
        ];
        return {
            shape: 'ball',
            color: way % 120 ? '#fff6a8' : '#6fd8ff',
            at: [-1, y, z],
            size: 0.8,
            slides: { far: [3, 0, 0], every: 0.4 },
            glows: true,
        };
    }),
];

export const seaLooks: Looks = {
    models: {
        jetWet: { parts: larger(wet, 1.25) },
        jetLeap: { parts: jet.filter(({ folds }) => !folds) },
        pal: { parts: calf },
    },
    statuses: {
        tail: { parts: tail('#6fd8ff', 1.1) },
        charged: { parts: charge },
    },
    unseen: ['mirror', 'deep', 'sea', 'sky', 'skyCalm', 'open', 'palFar'],
    pictures: { pal: calfPicture },
    bursts: {
        bursts: {
            splash: {
                colors: ['#ffffff', '#d9f0e2', '#9fe0dc'],
                count: 34,
                speed: 11,
                falls: 20,
                size: 0.7,
                seconds: 0.9,
                puffs: true,
                shake: 0.35,
            },
            fountain: {
                says: 'Big Leap!',
                colors: ['#ffffff', '#d9f0e2', '#6fd8ff', '#ffd23e'],
                count: 70,
                speed: 19,
                falls: 22,
                size: 0.9,
                seconds: 1.3,
                puffs: true,
                shake: 0.7,
            },
        },
        cues: [
            ...['dives', 'leaps'].map(
                (counter) =>
                    ({
                        on: 'counter',
                        counter,
                        at: 'flyer',
                        burst: 'splash',
                    }) as const,
            ),
            {
                on: 'counter',
                counter: 'bigLeaps',
                at: 'flyer',
                burst: 'fountain',
            },
        ],
    },
    sound: {
        sounds: {
            dive: [
                {
                    wave: 'noise',
                    notes: [2200],
                    slide: 0.12,
                    seconds: 0.6,
                    volume: 0.35,
                },
                {
                    wave: 'sine',
                    notes: [300],
                    slide: 0.3,
                    seconds: 0.5,
                    volume: 0.2,
                },
            ],
            // The splash, and the whale's song.
            bigLeap: [
                {
                    wave: 'noise',
                    notes: [400],
                    slide: 9,
                    seconds: 0.9,
                    volume: 0.4,
                },
                {
                    wave: 'sine',
                    notes: [220, 330, 294, 440],
                    slide: 1.3,
                    seconds: 1.5,
                    volume: 0.26,
                },
            ],
            leap: [
                {
                    wave: 'noise',
                    notes: [500],
                    slide: 5,
                    seconds: 0.5,
                    volume: 0.3,
                },
                {
                    wave: 'sine',
                    notes: [260],
                    slide: 2.6,
                    seconds: 0.35,
                    volume: 0.16,
                },
            ],
        },
        cues: [
            { on: 'counter', counter: 'bigLeaps', sound: 'bigLeap' },
            { on: 'counter', counter: 'dives', sound: 'dive' },
            { on: 'counter', counter: 'leaps', sound: 'leap' },
        ],
    },
};
