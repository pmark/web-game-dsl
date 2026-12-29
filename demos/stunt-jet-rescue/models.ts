/** What only the rescue has: people, and what lives in the reef. The rest is in Stunt Jet's `models.ts`. */
import type { Part, Triple } from '../../src/gamespec/models';
import { boat, larger } from '../stunt-jet/models';

const RED = '#ef4d3a';

/** Someone from the village, with both arms up. */
export const fan = (color: string, starts: number): Part[] => [
    {
        shape: 'pillar',
        color,
        at: [0, 0, 0.75],
        size: [0.75, 0.75, 1.3],
        top: 0.7,
    },
    { shape: 'ball', color: '#f0c39a', at: [0, 0, 1.75], size: 0.75 },
    ...[-1, 1].map(
        (side): Part => ({
            shape: 'box',
            color,
            at: [0, side * 0.6, 1.75],
            size: [0.2, 0.2, 1.1],
            hinge: [0, side * 0.35, 1.2],
            swings: { far: 32, every: 0.55 + starts * 0.4, rolls: true },
        }),
    ),
];
/** Someone who holds on to a lifebuoy and waves. */
export const swimmer: Part[] = [
    { shape: 'ring', color: RED, at: [0, 0, 0.1], size: 2.9, thick: 0.34 },
    ...larger(fan('#ffbf3f', 0.3), 1.35),
];
/** The boat that they fell out of. It lies on its side. */
export const raft: Part[] = larger(boat('#fbeede'), 1.1).map((part) => ({
    ...part,
    turn: [
        (part.turn?.[0] ?? 0) + 24,
        part.turn?.[1] ?? 0,
        part.turn?.[2] ?? 0,
    ] as Triple,
}));
export const coral = (color: string): Part[] => [
    { shape: 'cone', color, at: [0, 0, 1.6], size: [0.9, 0.9, 3.4] },
    {
        shape: 'cone',
        color,
        at: [0.7, 0.2, 1.2],
        size: [0.7, 0.7, 2.5],
        turn: [0, 28, 0],
    },
    {
        shape: 'cone',
        color,
        at: [-0.6, -0.4, 1.1],
        size: [0.7, 0.7, 2.3],
        turn: [0, -30, 0],
    },
    { shape: 'ball', color: '#fff3dc', at: [0, 0, 3.2], size: 0.5 },
];
export const kelp: Part[] = [
    {
        shape: 'cone',
        color: '#5b7a45',
        at: [0, 0, 3],
        size: [0.5, 0.5, 6.5],
        hinge: [0, 0, 0],
        swings: { far: 9, every: 4, rolls: true },
    },
    {
        shape: 'cone',
        color: '#b9c069',
        at: [0.5, 0.4, 2.2],
        size: [0.45, 0.45, 4.6],
        hinge: [0.5, 0.4, 0],
        swings: { far: 11, every: 3.3, rolls: true },
    },
];
export const wreckage: Part[] = [
    {
        shape: 'hull',
        color: '#84508f',
        at: [0, 0, 1.6],
        size: [11, 4.5, 3.4],
        turn: [18, -8, 0],
    },
    {
        shape: 'pillar',
        color: '#c4692c',
        at: [0, 0.6, 5],
        size: [0.4, 0.4, 6],
        turn: [18, -8, 0],
    },
];
/** Mostly back and tail, seen from the air and from below. */
export const whale: Part[] = [
    { shape: 'ball', color: '#3d6f9e', at: [0, 0, -0.6], size: [10, 4.6, 4] },
    {
        shape: 'ball',
        color: '#fff3dc',
        at: [0.5, 0, -1.3],
        size: [8.4, 3.9, 3.2],
    },
    {
        shape: 'cone',
        color: '#3d6f9e',
        at: [-5.2, 0, -0.3],
        size: [1.8, 1.8, 4],
        turn: [0, -80, 0],
    },
    { shape: 'box', color: '#3d6f9e', at: [-7, 0, 0], size: [1.4, 4.4, 0.35] },
    { shape: 'ball', color: '#33305e', at: [3.6, 1.7, -0.3], size: 0.45 },
    { shape: 'ball', color: '#33305e', at: [3.6, -1.7, -0.3], size: 0.45 },
];
/** A gate of coral, high enough to swim through. */
export const arch = (color: string): Part[] => [
    ...[-1, 1].flatMap((side): Part[] => [
        {
            shape: 'cone',
            color,
            at: [0, side * 4.6, 3],
            size: [2.6, 2.6, 7],
        },
        {
            shape: 'ball',
            color,
            at: [0, side * 3.6, 6.6],
            size: [2, 2.6, 2.4],
        },
    ]),
    { shape: 'ball', color, at: [0, 0, 8.1], size: [2, 7, 1.9] },
    { shape: 'ball', color: '#fff3dc', at: [0, 1.4, 9.1], size: 0.8 },
];
/** A lamp of the deep. */
export const jelly: Part[] = [
    {
        shape: 'ball',
        color: '#ffd9ec',
        at: [0, 0, 0],
        size: [1.9, 1.9, 1.3],
        glows: true,
    },
    ...[0, 120, 240].map((way): Part => {
        const [x, y] = [
            0.5 * Math.cos((way * Math.PI) / 180),
            0.5 * Math.sin((way * Math.PI) / 180),
        ];
        return {
            shape: 'box',
            color: '#ff8fb0',
            at: [x, y, -1.3],
            size: [0.14, 0.14, 2],
            hinge: [x, y, -0.4],
            swings: {
                far: 16,
                every: 1.6,
                ...(way > 0 && { rolls: true as const }),
            },
        };
    }),
];
