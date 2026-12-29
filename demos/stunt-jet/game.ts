/** How it looks and sounds. The rules are in `spec.ts` and the way around in `course.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { createCourse } from '../../src/gamespec/flight';
import { randomFrom } from '../../src/gamespec/random';
import {
    type Prop,
    type Scene3DOptions,
    type Setting,
    createScene3D,
} from '../../src/gamespec/scene3d';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import { ace } from './bot';
import { SPEED, SWINGS, WORLD, course, views } from './course';
import {
    airship,
    boat,
    cloud,
    house,
    lighthouse,
    models,
    palm,
    pine,
    windmill,
} from './models';
import { LEVELS, TICKS, flightOf, specFor } from './spec';

/** Morning, late afternoon and night, one for each level. */
const SKIES = [
    {
        haze: '#bfe9f7',
        light: '#fff1d0',
        shade: '#e9f2ff',
        shallow: '#7fe3d3',
        deep: '#2a94c4',
        cloud: '#ffffff',
    },
    {
        haze: '#ffc9a3',
        light: '#ffd29a',
        shade: '#f0c4d6',
        shallow: '#ffbf9e',
        deep: '#a8628f',
        cloud: '#fff0e0',
    },
    {
        haze: '#2b3672',
        light: '#a9b8ff',
        shade: '#aeb8ff',
        shallow: '#4aa3b8',
        deep: '#1c2f66',
        cloud: '#8f9be0',
    },
] as const;

const MIDDLE = WORLD / 2;
const flown = createCourse(course);
/** Places under the course, one every few units. */
const under = Array.from(
    { length: 240 },
    (_, i) => flown.at((i / 240) * flown.length).at,
);

const smooth = (from: number, to: number, value: number) => {
    const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return part * part * (3 - 2 * part);
};
const bumps = ({ x, y }: Point) =>
    Math.sin(x * 0.13 + Math.sin(y * 0.09) * 1.7) *
    Math.sin(y * 0.15 + Math.sin(x * 0.08) * 1.3);

/** An island with a round mountain, low and flat wherever the jet comes by. */
function height(at: Point): number {
    const [x, y] = [at.x - MIDDLE, at.y - MIDDLE];
    const out = Math.hypot(x, y);
    const way = Math.atan2(y, x);
    const shore = 91 + 8 * Math.sin(3 * way + 1) + 5 * Math.sin(5 * way);
    const inland = shore - out;
    if (inland < 0) return Math.max(-3.5, inland * 0.22);
    const hill = 27 * (1 - smooth(4, 46, Math.hypot(x + 6, y - 4)));
    // The top is a bowl.
    const bowl = 9 * (1 - smooth(2, 10, Math.hypot(x + 6, y - 4)));
    const rolling = (3.4 + 3.2 * bumps(at)) * smooth(12, 34, inland);
    return 0.12 * Math.min(8, inland) + rolling + hill - bowl;
}

function colorOf(high: number, at: Point): string {
    const out = Math.hypot(at.x - MIDDLE + 6, at.y - MIDDLE - 4);
    if (high < -0.6) return '#8fd8c8';
    if (high < 1.05) return '#ffe3ab';
    if (out < 7) return '#ff9a5c';
    if (high > 22) return '#fff4e2';
    if (high > 15) return '#c9a58c';
    return bumps({ x: at.x * 2, y: at.y * 2 }) > 0.15 ? '#8fd06c' : '#a8dc78';
}

function settingOf(spec: GameSpec): Setting {
    const sky = SKIES[((spec.seed ?? 1) - 1) % SKIES.length];
    const random = randomFrom(5, 'island');
    /** Finds places that suit, and turns each a little differently. */
    const scatter = (
        count: number,
        suits: (high: number, at: Point) => boolean,
        apart = 0,
    ) => {
        const found: { x: number; y: number; size: number; turn: number }[] =
            [];
        for (let i = 0; i < 6000 && found.length < count; i++) {
            const at = { x: random.next() * WORLD, y: random.next() * WORLD };
            if (!suits(height(at), at)) continue;
            if (
                found.some(
                    (one) => Math.hypot(one.x - at.x, one.y - at.y) < apart,
                )
            )
                continue;
            found.push({
                ...at,
                size: 0.85 + random.next() * 0.6,
                turn: random.next() * 360,
            });
        }
        return found;
    };
    const near = ({ x, y }: Point) =>
        Math.min(...under.map((spot) => Math.hypot(spot.x - x, spot.y - y)));
    /** On the water, wherever the sea floor is. */
    const afloat = (count: number, apart: number) =>
        scatter(count, (high, at) => high < -1.5 && near(at) > 12, apart).map(
            (at) => ({
                ...at,
                up: -height(at),
            }),
        );
    /** In the air, out of the way of the jet and of the camera. */
    const aloft = (count: number, low: number, high: number) =>
        scatter(
            count,
            (_, at) =>
                near(at) > 34 ||
                (Math.hypot(at.x - MIDDLE, at.y - MIDDLE) < 46 &&
                    near(at) > 30),
            20,
        ).map((at) => ({
            ...at,
            up: low + random.next() * (high - low) - height(at),
        }));
    const [village, fleet, balloons] = [
        scatter(26, (high, at) => high > 1.1 && high < 6 && near(at) < 26, 7),
        afloat(14, 16),
        aloft(6, 26, 34),
    ];
    const half = <T>(all: readonly T[], which: number) =>
        all.filter((_, i) => i % 2 === which);
    const mills = scatter(
        4,
        (high, at) => high > 1.5 && high < 7 && near(at) > 11 && near(at) < 24,
        40,
    );
    const props: Prop[] = [
        { parts: palm, at: scatter(90, (high) => high > 0.35 && high < 1.3) },
        { parts: pine, at: scatter(90, (high) => high > 2.5 && high < 14) },
        { parts: house('#ff7a5c'), at: half(village, 0) },
        { parts: house('#4b9be0'), at: half(village, 1) },
        { parts: windmill, at: mills.map((at) => ({ ...at, size: 1 })) },
        { parts: boat('#ff7a5c'), at: half(fleet, 0) },
        { parts: boat('#ffc93a'), at: half(fleet, 1) },
        {
            parts: lighthouse,
            at: afloat(3, 60).map((at) => ({
                ...at,
                up: at.up - 0.3,
                size: 1.1,
            })),
        },
        { parts: cloud(sky.cloud), at: aloft(26, 18, 46) },
        { parts: airship('#ff7a5c', '#fff6e6'), at: half(balloons, 0) },
        { parts: airship('#8b7bea', '#ffd23e'), at: half(balloons, 1) },
    ];
    return {
        haze: sky.haze,
        light: sky.light,
        shade: sky.shade,
        size: { width: WORLD, height: WORLD },
        land: { height, color: colorOf, step: 3.4, margin: 90 },
        water: { shallow: sky.shallow, deep: sky.deep, foam: '#ffffff' },
        props,
    };
}

export const options: Scene3DOptions = {
    camera: { follows: 'jet', distance: 62, wide: 25 },
    models,
    flight: {
        follows: 'jet',
        speed: SPEED,
        course,
        views,
        swings: SWINGS,
        things: flightOf,
        rolls: 'hoops',
        smoke: {
            from: [
                [-1.2, 2.2, -0.1],
                [-1.2, -2.2, -0.1],
            ],
            colors: [
                '#ffffff',
                '#ff8fb0',
                '#ffd23e',
                '#6fd8c4',
                '#8fb4ff',
                '#ffab6b',
            ],
            counter: 'hoops',
            seconds: 4.2,
            size: 0.42,
        },
    },
    bursts: {
        bursts: {
            hoop: {
                colors: ['#ffd23e', '#fff6e6', '#ff8fb0', '#6fd8c4'],
                count: 24,
                speed: 13,
                falls: 9,
                size: 0.55,
                seconds: 0.9,
            },
            star: {
                colors: ['#fff3b0', '#ffd23e'],
                count: 9,
                speed: 7,
                falls: 4,
                size: 0.35,
                seconds: 0.5,
            },
            pop: {
                colors: ['#8b7bea', '#ff8fb0', '#22b8a6', '#ffffff'],
                says: '+3',
                count: 26,
                speed: 12,
                falls: 16,
                size: 0.5,
                seconds: 0.8,
            },
            won: {
                colors: ['#ffd23e', '#ff5647', '#6fd8c4', '#8b7bea', '#ffffff'],
                count: 160,
                speed: 22,
                falls: 8,
                size: 0.7,
                seconds: 2.4,
            },
        },
        cues: [
            { on: 'counter', counter: 'hoops', at: 'jet', burst: 'hoop' },
            { on: 'counter', counter: 'balloons', at: 'jet', burst: 'pop' },
            { on: 'remove', who: 'star', burst: 'star' },
            { on: 'won', at: 'jet', burst: 'won' },
        ],
    },
    setting: settingOf,
};

const ringPicture = (color: string, wide = 44) =>
    svgPicture(
        60,
        60,
        `<ellipse cx="30" cy="30" rx="${
            wide / 2
        }" ry="25" fill="none" stroke="#fff6e6" stroke-width="8"/><ellipse cx="30" cy="30" rx="${
            wide / 2
        }" ry="25" fill="none" stroke="${color}" stroke-width="8" stroke-dasharray="14 13"/>`,
    );
const starPicture = svgPicture(
    40,
    40,
    '<path d="m20 2 5 12 13 1-10 8 4 13-12-7-12 7 4-13L2 15l13-1Z" fill="#ffd23e" stroke="#b5761a" stroke-width="2" stroke-linejoin="round"/>',
);
const balloonPicture = svgPicture(
    40,
    60,
    '<path d="M20 38v20" stroke="#fff6e6" stroke-width="2"/><ellipse cx="20" cy="20" rx="17" ry="19" fill="#8b7bea"/><path d="m15 42 5-5 5 5Z" fill="#8b7bea"/><ellipse cx="14" cy="13" rx="4" ry="6" fill="#fff" opacity=".6"/>',
);
/** The same in every view, for a device that can't draw in 3D. */
const flatLooks = Object.fromEntries(
    specFor(1)
        .kinds.filter(({ id }) => id !== 'jet')
        .map(({ id }) => {
            const picture = id.startsWith('hoop')
                ? id.endsWith('Won')
                    ? 'won'
                    : id.includes('Side')
                      ? 'side'
                      : id.includes('Above')
                          ? 'over'
                          : 'ring'
                : id.startsWith('star')
                  ? 'star'
                  : 'balloon';
            // What is still far away is small.
            const size =
                (picture === 'star' ? 1.2 : 1.3) * (/Far/.test(id) ? 0.5 : 1);
            return [id, { pictures: [picture], size }];
        }),
);

export const game: GameDefinition = {
    title: 'Stunt Jet',
    instructions:
        'Slide your thumb to fly. Go through the hoops, and pick up the stars!',
    ticksPerSecond: TICKS,
    cabinet: {
        panel: '#3aa7d8',
        trim: '#143a5c',
        marquee: '#ffd23e',
        buttons: ['#ff5647', '#ffc93a'],
    },
    floor: '#8ed3ee',
    scene(g, u) {
        g.fillStyle = '#ffffff70';
        for (let i = 0; i < 9; i++) {
            const [x, y] = [(i * 7.3) % 20, (i * 11.9) % 28];
            g.beginPath();
            g.ellipse(x * u, y * u, 2.4 * u, 0.8 * u, 0, 0, Math.PI * 2);
            g.fill();
        }
    },
    sprites: {
        pictures: {
            jet: svgPicture(
                80,
                60,
                '<path d="m30 34-16 20h12l22-18Z" fill="#fff6e6" stroke="#27406e" stroke-width="2"/><path d="M8 12h10l12 14H12Z" fill="#27406e"/><path d="M8 24h44c14 0 22 6 24 9-3 5-12 8-24 8H14Z" fill="#ff5647" stroke="#27406e" stroke-width="2"/><path d="M42 24c4-8 16-7 20 1Z" fill="#7fd8ff" stroke="#27406e" stroke-width="2"/>',
            ),
            ring: ringPicture('#ff5647', 50),
            side: ringPicture('#2f8fe0', 16),
            over: svgPicture(
                60,
                60,
                '<ellipse cx="30" cy="30" rx="25" ry="8" fill="none" stroke="#fff6e6" stroke-width="8"/><ellipse cx="30" cy="30" rx="25" ry="8" fill="none" stroke="#ff8a2b" stroke-width="8" stroke-dasharray="14 13"/>',
            ),
            won: ringPicture('#ffd23e', 50),
            star: starPicture,
            balloon: balloonPicture,
        },
        kinds: { ...flatLooks, jet: { pictures: ['jet'], size: 1.6 } },
    },
    scene3d: (canvas, force) => createScene3D(canvas, options, force),
    tally: [
        { label: 'Hoops', counter: 'hoops', goal: 'goal', color: '#ff5647' },
        { label: 'Stars', counter: 'stars', color: '#ffd23e' },
    ],
    score: 'stars',
    sound: {
        sounds: {
            hoop: [
                {
                    wave: 'triangle',
                    notes: [523, 659, 784, 1047],
                    seconds: 0.34,
                    volume: 0.3,
                },
                {
                    wave: 'noise',
                    notes: [900],
                    slide: 3,
                    seconds: 0.35,
                    volume: 0.08,
                },
            ],
            star: {
                wave: 'sine',
                notes: [880, 1320],
                seconds: 0.11,
                volume: 0.18,
            },
            pop: [
                {
                    wave: 'noise',
                    notes: [1500],
                    slide: 0.2,
                    seconds: 0.08,
                    volume: 0.25,
                },
                {
                    wave: 'sine',
                    notes: [420],
                    slide: 2,
                    seconds: 0.14,
                    volume: 0.2,
                },
            ],
            lost: {
                wave: 'triangle',
                notes: [523, 440, 392],
                seconds: 0.6,
                volume: 0.22,
            },
            won: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047, 784, 1047, 1319],
                seconds: 1.1,
                volume: 0.32,
            },
        },
        cues: [
            { on: 'counter', counter: 'hoops', sound: 'hoop' },
            { on: 'counter', counter: 'balloons', sound: 'pop' },
            { on: 'counter', counter: 'stars', sound: 'star' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    bot: ace,
    spec: specFor(1),
    next: (level) => (level <= LEVELS ? specFor(level) : undefined),
};
