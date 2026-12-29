/** Every kind of Beacon Defense as a 3D model, in arena units: forward, left and up. */
import type { Part } from '../../src/gamespec/models';
import type { Model } from '../../src/gamespec/scene3d';
import { HALO, RANGE, WINDS } from '../beacon-campaign/spec';

const barge: Model = {
    heads: true,
    bobs: 0.35,
    shadow: 5.4,
    light: { color: '#ffbf5e', reach: 17, up: 3.4 },
    wake: { color: '#d9f4f0', back: 2.3, side: 1 },
    parts: [
        {
            shape: 'hull',
            color: '#7a3b3f',
            at: [0, 0, 0.3],
            size: [5.4, 2.9, 1],
        },
        {
            shape: 'hull',
            color: '#d98a4e',
            at: [0, 0, 0.86],
            size: [5, 2.5, 0.16],
        },
        {
            shape: 'box',
            color: '#a85a3f',
            at: [-1.7, 0, 1.3],
            size: [1.1, 1.5, 0.9],
        },
        {
            shape: 'box',
            color: '#f3e6d2',
            at: [-1.7, 0, 1.82],
            size: [1.4, 1.8, 0.16],
        },
        {
            shape: 'pillar',
            color: '#5c2c38',
            at: [0.1, 0, 1.4],
            size: [1.7, 1.7, 1],
            top: 0.7,
        },
        {
            shape: 'pillar',
            color: '#3b2440',
            at: [0.1, 0, 2.1],
            size: [1.5, 1.5, 0.2],
        },
        {
            shape: 'ball',
            color: '#ffe9a8',
            at: [0.1, 0, 2.9],
            size: 1.5,
            glows: true,
        },
        {
            shape: 'ball',
            color: '#ffb545',
            at: [0.1, 0, 2.9],
            size: 2.5,
            clear: 0.28,
        },
        {
            shape: 'cone',
            color: '#7a3b3f',
            at: [0.1, 0, 3.95],
            size: [1.6, 1.6, 0.7],
        },
    ],
};

const beacon: Model = {
    heads: true,
    bobs: 0.45,
    shadow: 3.2,
    wake: { color: '#ffffff', back: 1.4, side: 0.6 },
    parts: [
        {
            shape: 'hull',
            color: '#0f6f73',
            at: [0, 0, 0.25],
            size: [3.3, 1.8, 0.8],
        },
        {
            shape: 'hull',
            color: '#7dffe0',
            at: [0, 0, 0.7],
            size: [3, 1.5, 0.14],
        },
        {
            shape: 'pillar',
            color: '#0f4f5c',
            at: [-0.3, 0, 1.1],
            size: [1.1, 1.1, 0.8],
            top: 0.75,
        },
        {
            shape: 'pillar',
            color: '#d9fff4',
            at: [0.55, 0, 1.25],
            size: [0.32, 0.32, 1.3],
            turn: [0, 90, 0],
        },
        {
            shape: 'ball',
            color: '#f2fff9',
            at: [-0.3, 0, 1.7],
            size: 0.8,
            glows: true,
        },
        {
            shape: 'ball',
            color: '#7dffe0',
            at: [-0.3, 0, 1.7],
            size: 1.3,
            clear: 0.3,
        },
    ],
};

/** A wing for each side, hinged at the body. */
const wing = (side: 1 | -1): Part[] => {
    const swings = { far: 32 * side, every: 0.55, rolls: true } as const;
    const hinge = [0, 0.2 * side, 0] as const;
    return [
        {
            shape: 'disc',
            color: '#ff5f8f',
            at: [0.1, 1.3 * side, 0.06],
            size: [2.2, 2.4, 1],
            swings,
            hinge,
        },
        {
            shape: 'disc',
            color: '#ffc1b0',
            at: [0.1, 1.15 * side, 0.1],
            size: [1.2, 1.5, 1],
            swings,
            hinge,
        },
    ];
};

/** Four beams that lie across each other. */
const wreck: Model = {
    bobs: 0.25,
    shadow: 5,
    parts: [
        {
            shape: 'hull',
            color: '#8a5f5b',
            at: [-0.2, 0.2, 0.5],
            size: [3.8, 2, 1.5],
            turn: [24, -14, 40],
        },
        {
            shape: 'box',
            color: '#c99a74',
            at: [0.3, -0.2, 0.9],
            size: [4.4, 0.45, 0.3],
            turn: [0, 12, -35],
        },
        {
            shape: 'box',
            color: '#dcb58a',
            at: [0, 0.3, 1.2],
            size: [4, 0.4, 0.3],
            turn: [0, -10, 65],
        },
        {
            shape: 'pillar',
            color: '#6d4a50',
            at: [0.5, 0.2, 1.8],
            size: [0.35, 0.35, 3.4],
            turn: [18, 22, 0],
            top: 0.6,
        },
        {
            shape: 'box',
            color: '#f3e6d2',
            at: [1, -0.1, 2.5],
            size: [0.08, 1.4, 1],
            turn: [18, 22, 20],
        },
    ],
};

/** Streaks of air that cross a circle of 8 the way the wind blows. */
const windy = ({ x, y }: { x: number; y: number }): Model => {
    // Up in the arena is left of one that faces right.
    const angle = (Math.atan2(-y, x) * 180) / Math.PI;
    const [ahead, left] = [x, -y];
    return {
        parts: [-6, -4.3, -2.6, -0.9, 0.9, 2.6, 4.3, 6].map((beside, i) => ({
            shape: 'box',
            color: '#e4f7f0',
            at: [-left * beside, ahead * beside, 1.1 + (i % 3) * 0.6],
            size: [2.6, 0.12, 0.07],
            turn: [0, 0, angle],
            clear: 0.55,
            slides: {
                far: [ahead * 13, left * 13, 0],
                every: 1.5 + (i % 3) * 0.25,
                starts: (i * 0.37) % 1,
            },
        })),
    };
};

/** Arms of foam that go round, faster near the middle. */
const eye: Model = {
    parts: [
        {
            shape: 'disc',
            color: '#07182c',
            at: [0, 0, 0.05],
            size: 9.4,
            clear: 0.4,
        },
        {
            shape: 'disc',
            color: '#040b18',
            at: [0, 0, 0.08],
            size: 4.4,
            clear: 0.6,
        },
        ...[0, 120, 240].flatMap((turn): Part[] => [
            {
                shape: 'ring',
                color: '#7fd0cc',
                at: [0, 0, 0.12],
                size: [9.6, 9.6, 1],
                thick: 0.04,
                arc: 0.24,
                turn: [0, 0, turn],
                spins: -0.22,
            },
            {
                shape: 'ring',
                color: '#a5e4dc',
                at: [0, 0, 0.14],
                size: [6.4, 6.4, 1],
                thick: 0.05,
                arc: 0.24,
                turn: [0, 0, turn + 40],
                spins: -0.4,
            },
            {
                shape: 'ring',
                color: '#d9fbf3',
                at: [0, 0, 0.16],
                size: [3.4, 3.4, 1],
                thick: 0.09,
                arc: 0.22,
                turn: [0, 0, turn + 80],
                spins: -0.8,
            },
        ]),
    ],
};

export const models: Readonly<Record<string, Model>> = {
    barge,
    beacon,
    drifter: {
        heads: true,
        hover: 1.7,
        bobs: 0.5,
        shadow: 2,
        parts: [
            {
                shape: 'ball',
                color: '#8a2f6b',
                at: [0.1, 0, 0],
                size: [2.6, 1, 1],
            },
            {
                shape: 'ball',
                color: '#ffe9c9',
                at: [1.15, 0.3, 0.25],
                size: 0.32,
                glows: true,
            },
            {
                shape: 'ball',
                color: '#ffe9c9',
                at: [1.15, -0.3, 0.25],
                size: 0.32,
                glows: true,
            },
            ...wing(1),
            ...wing(-1),
        ],
    },
    jam: wreck,
    eye,
    ember: {
        hover: 0.5,
        bobs: 0.6,
        shadow: 1.8,
        parts: [
            {
                shape: 'crystal',
                color: '#ff7d3b',
                at: [0, 0, 1],
                size: [1.3, 1.3, 2.1],
                glows: true,
                spins: 0.4,
            },
            {
                shape: 'crystal',
                color: '#ffeaa0',
                at: [0, 0, 1],
                size: [0.8, 0.8, 2.5],
                glows: true,
                spins: -0.6,
            },
            {
                shape: 'ball',
                color: '#ffb545',
                at: [0, 0, 1],
                size: 3,
                clear: 0.25,
            },
        ],
    },
    dock: {
        bobs: 0.2,
        parts: [
            {
                shape: 'ring',
                color: '#ffe39b',
                at: [0, 0, 0.3],
                size: [6, 6, 4],
                thick: 0.08,
                glows: true,
            },
            ...[45, 135, 225, 315].map(
                (turn): Part => ({
                    shape: 'cone',
                    color: '#e0605a',
                    at: [
                        2.9 * Math.cos((turn * Math.PI) / 180),
                        2.9 * Math.sin((turn * Math.PI) / 180),
                        0.7,
                    ],
                    size: [0.9, 0.9, 1.5],
                }),
            ),
        ],
    },
    // The light of the lamp, up to where it pushes the beacon away.
    halo: {
        parts: [
            {
                shape: 'disc',
                color: '#ffc45c',
                at: [0, 0, 0.09],
                size: HALO * 2,
                clear: 0.2,
            },
            {
                shape: 'ring',
                color: '#ffe0a3',
                at: [0, 0, 0.1],
                size: [HALO * 2, HALO * 2, 1],
                thick: 0.02,
                clear: 0.7,
            },
        ],
    },
    reach: {
        parts: [
            {
                shape: 'ring',
                color: '#7dffe0',
                at: [0, 0, 0.12],
                size: [RANGE * 2, RANGE * 2, 1],
                thick: 0.009,
                clear: 0.55,
            },
        ],
    },
    pulse: {
        heads: true,
        hover: 1.4,
        parts: [
            {
                shape: 'ball',
                color: '#f2fff9',
                size: [1.5, 0.36, 0.36],
                glows: true,
            },
            {
                shape: 'ball',
                color: '#7dffe0',
                size: [2.2, 0.8, 0.8],
                clear: 0.35,
            },
        ],
    },
    ...Object.fromEntries(
        Object.entries(WINDS).map(([id, way]) => [id, windy(way)]),
    ),
};

/** Fire around the beacon while it has an ember. */
export const statuses: Readonly<Record<string, Model>> = {
    bright: {
        parts: [
            {
                shape: 'ball',
                color: '#ffcf5c',
                at: [0, 0, 1],
                size: [4.2, 3.2, 3],
                clear: 0.25,
            },
            {
                shape: 'ring',
                color: '#ffcf5c',
                at: [0, 0, 1],
                size: [4.4, 4.4, 3],
                thick: 0.05,
                arc: 0.4,
                glows: true,
                spins: 1,
            },
        ],
    },
};

/** Stands at the end of every canyon. */
export const lighthouse: readonly Part[] = [
    {
        shape: 'pillar',
        color: '#4b3d66',
        at: [0, 0, 0.2],
        size: [4, 4, 1.6],
        top: 0.8,
    },
    {
        shape: 'pillar',
        color: '#f6ead2',
        at: [0, 0, 2.2],
        size: [2.4, 2.4, 2.6],
        top: 0.88,
    },
    {
        shape: 'pillar',
        color: '#e0605a',
        at: [0, 0, 4.3],
        size: [2.1, 2.1, 1.6],
        top: 0.92,
    },
    {
        shape: 'pillar',
        color: '#f6ead2',
        at: [0, 0, 5.8],
        size: [1.9, 1.9, 1.5],
        top: 0.9,
    },
    {
        shape: 'pillar',
        color: '#3b2440',
        at: [0, 0, 6.65],
        size: [2.4, 2.4, 0.25],
    },
    {
        shape: 'ball',
        color: '#fff3c4',
        at: [0, 0, 7.3],
        size: 1.3,
        glows: true,
    },
    { shape: 'cone', color: '#e0605a', at: [0, 0, 8.3], size: [2, 2, 1.1] },
    // Two beams that sweep over the water.
    {
        shape: 'box',
        color: '#ffe9a8',
        at: [5, 0, 7.3],
        size: [9, 0.7, 0.5],
        clear: 0.22,
        hinge: [0, 0, 0],
        spins: 0.12,
    },
    {
        shape: 'box',
        color: '#ffe9a8',
        at: [-5, 0, 7.3],
        size: [9, 0.7, 0.5],
        clear: 0.22,
        hinge: [0, 0, 0],
        spins: 0.12,
    },
];

export const pine: readonly Part[] = [
    { shape: 'pillar', color: '#4a2f3f', at: [0, 0, 0.4], size: [0.3, 0.3, 1] },
    { shape: 'cone', color: '#2f6b6a', at: [0, 0, 1.4], size: [1.7, 1.7, 1.5] },
    { shape: 'cone', color: '#3f857a', at: [0, 0, 2.3], size: [1.2, 1.2, 1.3] },
];

export const boulder: readonly Part[] = [
    {
        shape: 'rock',
        color: '#8d6078',
        at: [0, 0, 0.2],
        size: [1.5, 1.2, 1.1],
        turn: [10, 20, 0],
    },
    {
        shape: 'rock',
        color: '#76506c',
        at: [0.7, 0.5, 0.1],
        size: 0.8,
        turn: [40, 0, 10],
    },
];
