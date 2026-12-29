/** Everything in the air and on the island, as lists of plain shapes. Forward, left and up. */
import type { Part, Triple } from '../../src/gamespec/models';
import type { Model } from '../../src/gamespec/scene3d';

const RED = '#ef4d3a';
const WHITE = '#fff3dc';
const NAVY = '#33305e';
const SUN = '#ffbf3f';

/** A part and its twin on the other side. */
const both = (part: Part): Part[] => {
    const [x, y, z] = part.at ?? [0, 0, 0];
    const [a, b, c] = part.turn ?? [0, 0, 0];
    const other: Part = { ...part, at: [x, -y, z], turn: [-a, b, -c] };
    if (!part.folds || !part.hinge) return [part, other];
    const [d, e, f] = part.folds;
    const [u, v, w] = part.hinge;
    return [part, { ...other, folds: [-d, e, -f], hinge: [u, -v, w] }];
};
/** The same parts, all this many times larger. */
const larger = (parts: readonly Part[], times: number): Part[] => {
    const by = ([x, y, z]: Triple): Triple => [x * times, y * times, z * times];
    return parts.map((part) => ({
        ...part,
        at: by(part.at ?? [0, 0, 0]),
        size: typeof part.size === 'number' ? part.size * times : by(part.size),
        ...(part.hinge && { hinge: by(part.hinge) }),
        ...(part.flung && {
            flung: { ...part.flung, floor: part.flung.floor * times },
        }),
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
        color: WHITE,
        at: [-0.1, 0, 0],
        size: [1.15, 1.25, 2.5],
        turn: ALONG,
        top: 0.92,
    },
    {
        shape: 'cone',
        color: RED,
        at: [1.75, 0, 0],
        size: [1.06, 1.15, 1.3],
        turn: ALONG,
    },
    {
        shape: 'pillar',
        color: RED,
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
        color: '#6fc3d6',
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
    {
        shape: 'hull',
        color: '#ffb545',
        at: [-0.45, 0, -0.12],
        size: [2, 4.6, 0.2],
    },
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
    // The wheels under the wings fold in to the middle, and the one in front to the back.
    ...both({
        shape: 'pillar',
        color: '#dfe6ee',
        at: [-0.5, 0.95, -0.72],
        size: [0.17, 0.17, 0.95],
        hinge: [-0.5, 0.95, -0.25],
        folds: [-96, 0, 0],
    }),
    ...both({
        shape: 'pillar',
        color: '#2b2f3a',
        at: [-0.5, 0.95, -1.27],
        size: [0.62, 0.62, 0.32],
        turn: [90, 0, 0],
        hinge: [-0.5, 0.95, -0.25],
        folds: [-96, 0, 0],
    }),
    ...both({
        shape: 'pillar',
        color: SUN,
        at: [-0.5, 1.13, -1.27],
        size: [0.3, 0.3, 0.06],
        turn: [90, 0, 0],
        hinge: [-0.5, 0.95, -0.25],
        folds: [-96, 0, 0],
    }),
    {
        shape: 'pillar',
        color: '#dfe6ee',
        at: [1.3, 0, -0.75],
        size: [0.15, 0.15, 0.95],
        hinge: [1.3, 0, -0.25],
        folds: [0, 98, 0],
    },
    {
        shape: 'pillar',
        color: '#2b2f3a',
        at: [1.3, 0, -1.3],
        size: [0.54, 0.54, 0.26],
        turn: [90, 0, 0],
        hinge: [1.3, 0, -0.25],
        folds: [0, 98, 0],
    },
];

/** The same jet in pieces. Each flies off by itself, and the middle burns. */
const wreck: Part[] = (() => {
    const piece = (
        parts: readonly Part[],
        hinge: Triple,
        flung: NonNullable<Part['flung']>,
    ): Part[] =>
        parts.map(({ folds: _, slides: __, ...part }) => ({
            ...part,
            hinge,
            flung,
        }));
    const ahead = (part: Part) => part.at?.[0] ?? 0;
    const wheels = jet.filter(({ folds }) => folds);
    const rest = jet.filter(
        ({ folds, shape, glows }) => !folds && shape !== 'hull' && !glows,
    );
    const nose = rest.filter((part) => ahead(part) > 0.9);
    const tips = rest.filter(
        ({ color, at = [0, 0, 0] }) => color === RED && Math.abs(at[1]) > 1.5,
    );
    const suns = rest.filter(
        ({ color, shape }) => color === SUN && shape === 'pillar',
    );
    const tail = rest.filter(
        (part) => ahead(part) < -1.2 && part.shape === 'box',
    );
    const middle = rest.filter(
        (part) => ![nose, tips, suns, tail].some((one) => one.includes(part)),
    );
    const sides = [1, -1].flatMap((side) => {
        const here = ({ at = [0, 0, 0] }: Part) => at[1] * side > 0.1;
        return [
            ...piece(
                [
                    {
                        shape: 'box',
                        color: '#ffb545',
                        at: [-0.5, side * 1.25, -0.12],
                        size: [1.3, 1.5, 0.2],
                    },
                    ...[...tips, ...suns].filter(here),
                ],
                [-0.5, side * 1.4, -0.1],
                {
                    by: [side * 2 - 1, side * 6, 11],
                    floor: -1.4,
                    turns: [side * -380, 25, side * 50],
                },
            ),
            ...piece(tail.filter(here), [-1.4, side * 0.6, 0.5], {
                by: [-6, side * 3, 13],
                floor: -1.25,
                turns: [side * 450, 200, 0],
            }),
            ...piece(wheels.filter(here), [-0.5, side * 0.95, -1.27], {
                by: [4, side * 8, 7],
                floor: -1.3,
                turns: [side * 82, 0, side * 400],
            }),
        ];
    });
    /** Low and high flames, which begin with the crash. */
    const flames = [
        { at: [0.5, 0.1, 0.3], tall: 1.5, color: '#f26a3d', starts: 0 },
        { at: [0.1, -0.3, 0.3], tall: 1.9, color: SUN, starts: 0.4 },
        { at: [-0.6, 0.25, 0.3], tall: 1.6, color: '#f26a3d', starts: 0.7 },
        { at: [-0.2, 0.1, 0.3], tall: 1.2, color: '#fff2a8', starts: 0.2 },
    ] as const;
    return [
        ...sides,
        ...piece(nose, [1.5, 0, 0], {
            by: [7, 1.5, 9],
            floor: -1.05,
            turns: [30, 372, 40],
        }),
        ...piece(
            [
                ...middle,
                // Where the nose was.
                {
                    shape: 'pillar',
                    color: NAVY,
                    at: [1.15, 0, 0],
                    size: [1.1, 1.2, 0.06],
                    turn: ALONG,
                },
            ],
            [0, 0, 0],
            { by: [0, 0, 5], floor: -0.95, turns: [14, 7, -24] },
        ),
        ...flames.map(
            ({ at, tall, color, starts }): Part => ({
                shape: 'cone',
                color,
                at,
                size: [0.7, 0.7, tall],
                glows: true,
                slides: { far: [0, 0, 1.1], every: 0.55, starts },
            }),
        ),
    ];
})();

/** A blown-up ring of eight pieces, standing up across the way. */
const hoop = (one: string, two: string): Part[] =>
    Array.from({ length: 12 }, (_, i): Part => {
        const way = (i / 12) * Math.PI * 2;
        return {
            shape: 'pillar',
            color: i % 2 ? one : two,
            at: [0, Math.cos(way) * 3.9, Math.sin(way) * 3.9],
            size: [0.95, 0.95, 2.2],
            turn: [(way * 180) / Math.PI, 0, 0],
            // As bright from behind as from the side.
            glows: true,
        };
    });
const star: Part[] = [
    {
        shape: 'star',
        color: '#ffd23e',
        size: [3, 3, 1],
        turn: [90, 0, 90],
        // It turns to and fro, so that it is never seen from its edge.
        swings: { far: 28, every: 1.6 },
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

const ring = hoop(WHITE, RED);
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
        color: SUN,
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
export const models: Readonly<Record<string, Model>> = {
    jet: { parts: larger(jet, 1.25), shadow: 4 },
    jetWet: { parts: larger(wet, 1.25) },
    jetDown: { parts: larger(jet, 1.25), shadow: 4 },
    wreck: { parts: larger(wreck, 1.25), shadow: 3 },
    hoop: { parts: ring },
    hoopFar: { parts: ring },
    hoopPast: { parts: ring },
    hoopWon: { parts: hoop('#ffd23e', '#fff3b0') },
    star: { parts: star },
    starFar: { parts: star },
    starPast: { parts: star },
    balloon: { parts: balloon('#c65fb0') },
    balloonFar: { parts: balloon('#c65fb0') },
    balloonPast: { parts: balloon('#c65fb0') },
    /** Points down to the airstrip. */
    sink: {
        parts: [
            {
                shape: 'cone',
                color: SUN,
                at: [3, -3.5, -1],
                size: [0.5, 1.8, 1.1],
                turn: [180, 0, 0],
                glows: true,
                slides: { far: [0, 0, -1.2], every: 0.8 },
            },
            {
                shape: 'box',
                color: SUN,
                at: [3, -3.5, 0],
                size: [0.4, 0.7, 1],
                glows: true,
                slides: { far: [0, 0, -1.2], every: 0.8 },
            },
        ],
    },
    /** Points up, for whoever hasn't found the stick yet. */
    lever: {
        parts: [
            {
                shape: 'cone',
                color: SUN,
                at: [0, 0, -8],
                size: [0.5, 2, 1.2],
                glows: true,
                slides: { far: [0, 0, 1.6], every: 1.1 },
            },
            {
                shape: 'box',
                color: SUN,
                at: [0, 0, -9.1],
                size: [0.4, 0.8, 1.1],
                glows: true,
                hinge: [0, 0, -8],
                slides: { far: [0, 0, 1.6], every: 1.1 },
            },
        ],
    },
};

/** What stands on the island. */
/** A tree with a few large leaves of one color. */
export const maple = (color: string): Part[] => [
    {
        shape: 'pillar',
        color: '#4a2f35',
        at: [0, 0, 1],
        size: [0.45, 0.45, 2.2],
        top: 0.6,
    },
    { shape: 'rock', color, at: [0, 0, 2.9], size: [2.6, 2.6, 2.2] },
    {
        shape: 'rock',
        color,
        at: [0.7, 0.5, 2.2],
        size: [1.6, 1.6, 1.3],
        turn: [0, 0, 40],
    },
];
export const boulder: Part[] = [
    { shape: 'rock', color: '#c08fae', at: [0, 0, 0.3], size: [2.4, 2, 1.7] },
];
export const pine: Part[] = [
    { shape: 'cone', color: '#2f4a3a', at: [0, 0, 1.7], size: [2.8, 2.8, 3.4] },
    { shape: 'cone', color: '#39593f', at: [0, 0, 3.5], size: [2, 2, 3] },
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
        color: '#6fc3d6',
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
/** The airstrip, this long, with its stripes and lamps. It lies forward. */
export const airstrip = (long: number): Part[] => [
    { shape: 'box', color: '#4f4768', at: [0, 0, -0.42], size: [long, 12, 1] },
    ...both({
        shape: 'box',
        color: WHITE,
        at: [0, 5.5, -0.39],
        size: [long - 2, 0.3, 1],
    }),
    ...Array.from(
        { length: Math.floor(long / 8) },
        (_, i): Part => ({
            shape: 'box',
            color: WHITE,
            at: [(i + 0.5) * 8 - long / 2, 0, -0.39],
            size: [4, 0.5, 1],
        }),
    ),
    ...[-1, 1].flatMap((end) =>
        [1.2, 2.6, 4].flatMap((y) =>
            both({
                shape: 'box',
                color: WHITE,
                at: [end * (long / 2 - 4), y, -0.38],
                size: [5, 0.8, 1],
            }),
        ),
    ),
    ...Array.from({ length: Math.floor(long / 10) }, (_, i) =>
        both({
            shape: 'ball',
            color: i % 2 ? SUN : '#7fe8ff',
            at: [(i + 0.5) * 10 - long / 2, 6.7, 0.2],
            size: 0.55,
            glows: true,
        }),
    ).flat(),
];
export const tower: Part[] = [
    {
        shape: 'pillar',
        color: WHITE,
        at: [0, 0, 4],
        size: [3, 3, 8],
        top: 0.75,
    },
    {
        shape: 'pillar',
        color: '#6fc3d6',
        at: [0, 0, 8.8],
        size: [3.6, 3.6, 1.8],
        top: 1.2,
    },
    { shape: 'pillar', color: RED, at: [0, 0, 10], size: [4.8, 4.8, 0.6] },
    { shape: 'pillar', color: NAVY, at: [0, 0, 11], size: [0.15, 0.15, 1.8] },
    { shape: 'ball', color: RED, at: [0, 0, 12], size: 0.5, glows: true },
];
export const hangar: Part[] = [
    {
        shape: 'pillar',
        color: '#84508f',
        at: [0, 0, 0.6],
        size: [9, 9, 9],
        turn: ALONG,
    },
    {
        shape: 'pillar',
        color: WHITE,
        at: [0.1, 0, 0.6],
        size: [7, 7, 9],
        turn: ALONG,
    },
    {
        shape: 'pillar',
        color: NAVY,
        at: [0.2, 0, 0.5],
        size: [6, 6, 9],
        turn: ALONG,
    },
];
/** A striped sock that swings in the wind. */
export const windsock: Part[] = [
    {
        shape: 'pillar',
        color: '#dfe6ee',
        at: [0, 0, 2.2],
        size: [0.2, 0.2, 4.6],
    },
    ...[0, 1, 2, 3].map(
        (i): Part => ({
            shape: 'pillar',
            color: i % 2 ? WHITE : '#ff8a2b',
            at: [0.6 + i * 0.75, 0, 4.2 - i * 0.12],
            size: [1.1 - i * 0.18, 1.1 - i * 0.18, 0.76],
            turn: ALONG,
            hinge: [0, 0, 4.2],
            swings: { far: 16, every: 2.3 },
        }),
    ),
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
    { shape: 'hull', color: '#ffb545', at: [0, 0, 0.45], size: [5, 2, 1.2] },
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
