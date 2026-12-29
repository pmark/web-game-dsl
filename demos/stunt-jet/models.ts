/** Everything in the air and on the island, as lists of plain shapes. Forward, left and up. */
import type { Part, Triple } from '../../src/gamespec/models';
import type { Model } from '../../src/gamespec/scene3d';

const RED = '#ff5647';
const WHITE = '#fff6e6';
const NAVY = '#27406e';
const SUN = '#ffc93a';

/** A part and its twin on the other side. */
const both = (part: Part): Part[] => {
    const [x, y, z] = part.at ?? [0, 0, 0];
    const [a, b, c] = part.turn ?? [0, 0, 0];
    return [part, { ...part, at: [x, -y, z], turn: [-a, b, -c] }];
};
/** The same parts, all this many times larger. */
const larger = (parts: readonly Part[], times: number): Part[] => {
    const by = ([x, y, z]: Triple): Triple => [x * times, y * times, z * times];
    return parts.map((part) => ({
        ...part,
        at: by(part.at ?? [0, 0, 0]),
        size: typeof part.size === 'number' ? part.size * times : by(part.size),
        ...(part.slides && {
            slides: { ...part.slides, far: by(part.slides.far) },
        }),
    }));
};
/** Lies along the way it flies. */
const ALONG = [0, 90, 0] as const;

/** A chubby toy jet, with an aerial for its remote control. */
export const jet: Part[] = [
    {
        shape: 'pillar',
        color: RED,
        at: [-0.1, 0, 0],
        size: [1.15, 1.25, 2.5],
        turn: ALONG,
        top: 0.92,
    },
    {
        shape: 'cone',
        color: WHITE,
        at: [1.75, 0, 0],
        size: [1.06, 1.15, 1.3],
        turn: ALONG,
    },
    {
        shape: 'pillar',
        color: WHITE,
        at: [0.95, 0, 0],
        size: [1.2, 1.3, 0.28],
        turn: ALONG,
    },
    {
        shape: 'pillar',
        color: NAVY,
        at: [-1.5, 0, 0],
        size: [1, 1.05, 0.5],
        turn: ALONG,
        top: 1.15,
    },
    {
        shape: 'ball',
        color: '#7fd8ff',
        at: [0.45, 0, 0.52],
        size: [1.35, 0.78, 0.78],
    },
    {
        shape: 'ball',
        color: WHITE,
        at: [0.75, 0.13, 0.72],
        size: [0.3, 0.18, 0.2],
        glows: true,
    },
    { shape: 'hull', color: WHITE, at: [-0.45, 0, -0.12], size: [2, 4.6, 0.2] },
    ...both({
        shape: 'box',
        color: RED,
        at: [-0.6, 1.95, -0.1],
        size: [1.25, 0.5, 0.26],
    }),
    ...both({
        shape: 'pillar',
        color: SUN,
        at: [-0.45, 1.15, 0.02],
        size: [0.62, 0.62, 0.12],
    }),
    ...both({
        shape: 'box',
        color: NAVY,
        at: [-1.35, 0.5, 0.75],
        size: [0.75, 0.13, 1.05],
        turn: [-18, -24, 0],
    }),
    ...both({
        shape: 'box',
        color: WHITE,
        at: [-1.45, 0.85, 0.05],
        size: [0.6, 0.95, 0.13],
    }),
    {
        shape: 'pillar',
        color: NAVY,
        at: [-0.55, 0, 0.95],
        size: [0.06, 0.06, 0.9],
    },
    { shape: 'ball', color: SUN, at: [-0.55, 0, 1.45], size: 0.24 },
    {
        shape: 'cone',
        color: '#ffb12e',
        at: [-2.15, 0, 0],
        size: [0.75, 0.75, 1.1],
        turn: [0, -90, 0],
        glows: true,
    },
    {
        shape: 'cone',
        color: '#fff2a8',
        at: [-1.98, 0, 0],
        size: [0.45, 0.45, 0.85],
        turn: [0, -90, 0],
        glows: true,
        slides: { far: [-0.35, 0, 0], every: 0.22 },
    },
];

/** A blown-up ring of eight pieces, standing up across the way. */
const hoop = (one: string, two: string): Part[] =>
    Array.from({ length: 12 }, (_, i): Part => {
        const way = (i / 12) * Math.PI * 2;
        return {
            shape: 'pillar',
            color: i % 2 ? one : two,
            at: [0, Math.cos(way) * 3.1, Math.sin(way) * 3.1],
            size: [0.85, 0.85, 1.78],
            turn: [(way * 180) / Math.PI, 0, 0],
            // As bright from behind as from the side.
            glows: true,
        };
    });
const star: Part[] = [
    {
        shape: 'star',
        color: '#ffd23e',
        size: [2.1, 2.1, 0.8],
        turn: [90, 0, 90],
        spins: 0.45,
        glows: true,
        hinge: [0, 0, 0],
    },
];
const balloon = (color: string): Part[] => [
    { shape: 'ball', color, at: [0, 0, 0.3], size: [2.3, 2.3, 2.7] },
    {
        shape: 'ball',
        color: '#ffffff',
        at: [-0.55, 0.5, 0.95],
        size: [0.4, 0.4, 0.6],
        glows: true,
        clear: 0.7,
    },
    { shape: 'cone', color, at: [0, 0, -1.2], size: [0.55, 0.55, 0.5] },
    {
        shape: 'pillar',
        color: WHITE,
        at: [0, 0, -2.3],
        size: [0.07, 0.07, 1.9],
    },
];

/** The kinds have a name for each view, and look the same in all. */
export const models: Readonly<Record<string, Model>> = {
    jet: { parts: larger(jet, 1.25), shadow: 4 },
    ...Object.fromEntries(
        (
            [
                ['Behind', RED, '#ff8fb0'],
                ['Side', '#2f8fe0', '#8b7bea'],
                ['Above', '#ff8a2b', '#22b8a6'],
            ] as const
        ).flatMap(([view, one, two]) => [
            ...['', 'Far', 'Gone'].flatMap((part) => [
                [`hoop${view}${part}`, { parts: hoop(WHITE, one) }],
                [`star${view}${part}`, { parts: star }],
                [`balloon${view}${part}`, { parts: balloon(two) }],
            ]),
            [`hoop${view}Won`, { parts: hoop('#ffd23e', '#fff3b0') }],
        ]),
    ),
};

/** What stands on the island. */
export const palm: Part[] = [
    {
        shape: 'pillar',
        color: '#b98a5a',
        at: [0.1, 0, 1.6],
        size: [0.6, 0.6, 3.4],
        turn: [0, 8, 0],
        top: 0.6,
    },
    ...Array.from({ length: 6 }, (_, i): Part => {
        const way = i * 60;
        const [x, y] = [
            Math.cos((way * Math.PI) / 180),
            Math.sin((way * Math.PI) / 180),
        ];
        return {
            shape: 'box',
            color: i % 2 ? '#3fa66a' : '#59bf74',
            at: [0.35 + x * 1.15, y * 1.15, 3.2],
            size: [2.4, 0.7, 0.14],
            turn: [0, 22, way],
        };
    }),
    { shape: 'ball', color: '#8a5a3a', at: [0.6, 0.2, 2.95], size: 0.5 },
];
export const pine: Part[] = [
    {
        shape: 'pillar',
        color: '#8a6244',
        at: [0, 0, 0.6],
        size: [0.6, 0.6, 1.4],
    },
    { shape: 'cone', color: '#3d9468', at: [0, 0, 2.2], size: [3, 3, 2.8] },
    { shape: 'cone', color: '#4fab74', at: [0, 0, 3.7], size: [2.2, 2.2, 2.4] },
];
export const house = (roof: string): Part[] => [
    { shape: 'box', color: WHITE, at: [0, 0, 1], size: [3.4, 2.8, 2.6] },
    {
        shape: 'box',
        color: roof,
        at: [0, 0.78, 2.75],
        size: [3.9, 2.15, 0.28],
        turn: [-38, 0, 0],
    },
    {
        shape: 'box',
        color: roof,
        at: [0, -0.78, 2.75],
        size: [3.9, 2.15, 0.28],
        turn: [38, 0, 0],
    },
    { shape: 'box', color: WHITE, at: [0, 0, 2.6], size: [3.3, 1.5, 0.9] },
    { shape: 'box', color: NAVY, at: [1.72, 0, 0.7], size: [0.1, 0.8, 1.5] },
    ...both({
        shape: 'box',
        color: '#7fd8ff',
        at: [0.5, 1.42, 1.3],
        size: [0.9, 0.1, 0.8],
    }),
];
export const windmill: Part[] = [
    {
        shape: 'pillar',
        color: WHITE,
        at: [0, 0, 3.5],
        size: [3.6, 3.6, 7.5],
        top: 0.6,
    },
    { shape: 'cone', color: RED, at: [0, 0, 8.1], size: [2.8, 2.8, 1.9] },
    { shape: 'box', color: NAVY, at: [1.7, 0, 0.9], size: [0.3, 1.1, 2] },
    ...[45, 135, 225, 315].map((way): Part => {
        const [y, z] = [
            Math.cos((way * Math.PI) / 180) * 2.6,
            Math.sin((way * Math.PI) / 180) * 2.6,
        ];
        return {
            shape: 'box',
            color: '#ffd98a',
            at: [1.75, y, 7 + z],
            size: [0.15, 4.4, 1.1],
            turn: [way, 0, 0],
        };
    }),
];
export const lighthouse: Part[] = [
    { shape: 'rock', color: '#b9a38f', at: [0, 0, 0], size: [7, 7, 3] },
    ...[0, 1, 2, 3].map(
        (i): Part => ({
            shape: 'pillar',
            color: i % 2 ? WHITE : RED,
            at: [0, 0, 2.6 + i * 2.2],
            size: [3.4 - i * 0.42, 3.4 - i * 0.42, 2.2],
            top: 0.88,
        }),
    ),
    {
        shape: 'pillar',
        color: '#fff0a0',
        at: [0, 0, 11],
        size: [1.5, 1.5, 1.3],
        glows: true,
    },
    { shape: 'cone', color: NAVY, at: [0, 0, 12.3], size: [2.5, 2.5, 1.4] },
];
export const boat = (sail: string): Part[] => [
    { shape: 'hull', color: WHITE, at: [0, 0, 0.45], size: [5, 2, 1.2] },
    { shape: 'hull', color: sail, at: [0, 0, 0.95], size: [5.1, 2.1, 0.25] },
    {
        shape: 'pillar',
        color: '#8a6244',
        at: [0.4, 0, 3.4],
        size: [0.2, 0.2, 5],
    },
    { shape: 'cone', color: sail, at: [-0.7, 0, 3.6], size: [2.6, 0.2, 4.4] },
    { shape: 'cone', color: WHITE, at: [1.3, 0, 3.1], size: [1.6, 0.2, 3.3] },
];
export const cloud = (color: string): Part[] => [
    { shape: 'ball', color, at: [0, 0, 0], size: [8, 6, 4.4] },
    { shape: 'ball', color, at: [4, 0.5, -0.5], size: [6, 4.6, 3.2] },
    { shape: 'ball', color, at: [-4, -0.5, -0.6], size: [6.4, 5, 3] },
    { shape: 'ball', color, at: [1.2, 1, 1.5], size: [5, 4.4, 3.6] },
];
export const airship = (one: string, two: string): Part[] => [
    { shape: 'ball', color: one, at: [0, 0, 6], size: [7, 7, 7.6] },
    { shape: 'pillar', color: two, at: [0, 0, 6], size: [7, 7, 1.5] },
    {
        shape: 'cone',
        color: two,
        at: [0, 0, 2.2],
        size: [4, 4, 2.6],
        turn: [180, 0, 0],
    },
    { shape: 'box', color: '#b9824e', at: [0, 0, 0.2], size: [1.6, 1.6, 1.2] },
];
