/** Every kind of Sheepdog as a 3D model, in arena units: forward, left and up. */
import type { Part, Triple } from '../../src/gamespec/models';
import type { Model } from '../../src/gamespec/scene3d';

/** Four legs that step in turn, once `every` so many arena units, for a body this long, wide and high off the ground. */
const legs = (
    color: string,
    [long, wide, high]: Triple,
    thick: number,
    every: number,
): Part[] =>
    [
        [1, 1],
        [1, -1],
        [-1, -1],
        [-1, 1],
    ].map(([front, side]) => ({
        shape: 'pillar',
        color,
        at: [(front * long) / 2, (side * wide) / 2, high / 2],
        size: [thick, thick, high],
        hinge: [(front * long) / 2, (side * wide) / 2, high],
        strides: { far: 34 * front * side, every },
    }));

/** The coat of a sheep, which is the same one whether it is penned or not. */
const sheep: Model = {
    heads: true,
    shadow: 1.7,
    parts: [
        ...legs('#33302e', [0.7, 0.5, 0.45], 0.16, 1.2),
        {
            shape: 'ball',
            color: '#fbf7ec',
            at: [-0.05, 0, 0.8],
            size: [1.5, 1.15, 1],
        },
        {
            shape: 'ball',
            color: '#e9e1cd',
            at: [0.4, 0, 1.15],
            size: [0.6, 0.6, 0.5],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.78, 0, 0.98],
            size: [0.6, 0.42, 0.44],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.62, 0.3, 1.05],
            size: [0.2, 0.36, 0.14],
        },
        {
            shape: 'ball',
            color: '#33302e',
            at: [0.62, -0.3, 1.05],
            size: [0.2, 0.36, 0.14],
        },
    ],
};

/** A dog and a wolf are one shape in two coats. */
const hound = (
    coat: string,
    mark: string,
    eye: string,
    shadow: number,
): Model => ({
    heads: true,
    shadow,
    parts: [
        ...legs(mark, [0.95, 0.36, 0.55], 0.17, 1.8),
        {
            shape: 'ball',
            color: coat,
            at: [0, 0, 0.82],
            size: [1.7, 0.68, 0.72],
        },
        {
            shape: 'ball',
            color: mark,
            at: [0.55, 0, 0.82],
            size: [0.62, 0.6, 0.72],
        },
        {
            shape: 'ball',
            color: coat,
            at: [0.95, 0, 1.24],
            size: [0.62, 0.56, 0.54],
        },
        {
            shape: 'box',
            color: mark,
            at: [1.3, 0, 1.14],
            size: [0.42, 0.24, 0.22],
        },
        {
            shape: 'ball',
            color: '#120f0e',
            at: [1.52, 0, 1.2],
            size: 0.14,
        },
        ...[1, -1].flatMap((side): Part[] => [
            {
                shape: 'cone',
                color: coat,
                at: [0.82, 0.2 * side, 1.6],
                size: [0.22, 0.24, 0.38],
            },
            {
                shape: 'ball',
                color: eye,
                at: [1.19, 0.16 * side, 1.34],
                size: 0.13,
                glows: true,
            },
        ]),
        {
            shape: 'pillar',
            color: coat,
            at: [-1.05, 0, 1.06],
            size: [0.2, 0.2, 0.8],
            turn: [0, -52, 0],
            top: 0.4,
            hinge: [-0.75, 0, 0.9],
            swings: { far: 26, every: 0.36 },
        },
    ],
});

const hedge: Model = {
    parts: [
        {
            shape: 'rock',
            color: '#4f7d3a',
            at: [0, 0, 0.55],
            size: [1.35, 1.35, 1.2],
        },
        {
            shape: 'rock',
            color: '#5f9145',
            at: [0.12, 0.1, 1],
            size: [0.9, 0.95, 0.7],
            turn: [0, 0, 40],
        },
    ],
};

export const models: Record<string, Model> = {
    sheep,
    penned: sheep,
    dog: hound('#2f2a28', '#ffffff', '#ffd23f', 2),
    wolf: hound('#7a7f8c', '#c4c8d2', '#ff5a3c', 2.1),
    fence: hedge,
    // Straw on the ground.
    pen: {
        parts: [
            {
                shape: 'disc',
                color: '#e2c987',
                at: [0, 0, 0.05],
                size: [5.6, 4.6, 1],
            },
        ],
    },
};

/** A ring that runs out from the dog as it barks. */
export const statuses: Record<string, Model> = {
    barking: {
        parts: [1, 1.7].map((size) => ({
            shape: 'ring',
            color: '#ffffff',
            at: [0, 0, 0.3],
            size: [3 * size, 3 * size, 1],
            clear: 0.5,
        })),
    },
};

export const tree: Part[] = [
    {
        shape: 'pillar',
        color: '#6d4a35',
        at: [0, 0, 0.7],
        size: [0.5, 0.5, 1.4],
    },
    { shape: 'rock', color: '#4d8a4a', at: [0, 0, 2.3], size: [2.4, 2.4, 2.2] },
    {
        shape: 'rock',
        color: '#6aa355',
        at: [0.4, 0.3, 3.2],
        size: [1.6, 1.6, 1.4],
    },
];

export const tuft: Part[] = [
    {
        shape: 'cone',
        color: '#6c9a45',
        at: [0, 0, 0.18],
        size: [0.24, 0.24, 0.42],
    },
    {
        shape: 'cone',
        color: '#7dad50',
        at: [0.15, 0.12, 0.14],
        size: [0.2, 0.2, 0.32],
    },
];
