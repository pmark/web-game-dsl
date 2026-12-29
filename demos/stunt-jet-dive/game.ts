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
import { STRIP, WORLD, course, flight } from './course';
import {
    airship,
    airstrip,
    boat,
    boulder,
    cloud,
    coral,
    fan,
    hangar,
    house,
    kelp,
    lighthouse,
    maple,
    models,
    pine,
    tower,
    whale,
    windmill,
    windsock,
    wreckage,
} from './models';
import { LEVELS, TICKS, specFor, things } from './spec';

/** Noon, sunset and night, one for each level. Painted like a picture book: plain skies, and shade that is a color of its own. */
const SKIES = [
    {
        haze: '#6d9fd6',
        light: '#ffe9c4',
        shade: '#b9a5e6',
        shallow: '#69c2ae',
        deep: '#2f8d92',
        cloud: '#fbeede',
        under: '#2b8fa3',
    },
    {
        haze: '#f3a765',
        light: '#ffc98a',
        shade: '#b77fd0',
        shallow: '#e58f86',
        deep: '#74508f',
        cloud: '#ffe3c2',
        under: '#7a4f93',
    },
    {
        haze: '#3a3a78',
        light: '#b9b4ff',
        shade: '#7f78d6',
        shallow: '#3f8f99',
        deep: '#23365f',
        cloud: '#8d86cf',
        under: '#1d3f73',
    },
] as const;

/** Autumn trees. */
const LEAVES_OF = ['#f26a3d', '#ffb545', '#b8323a'];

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

/** How far a place is from the airstrip. */
const offStrip = ({ x, y }: Point) =>
    Math.hypot(
        Math.max(0, Math.abs(x - STRIP.x) - 7),
        Math.max(0, STRIP.from - y, y - STRIP.to),
    );

/** An island with a round mountain, low and flat wherever the jet comes by. */
function height(at: Point): number {
    const flat = 1 - smooth(5, 14, offStrip(at));
    return flat * STRIP.high + (1 - flat) * wild(at);
}
function wild(at: Point): number {
    const [x, y] = [at.x - MIDDLE, at.y - MIDDLE];
    const out = Math.hypot(x, y);
    const way = Math.atan2(y, x);
    const shore = 91 + 8 * Math.sin(3 * way + 1) + 5 * Math.sin(5 * way);
    const inland = shore - out;
    if (inland < 0) return Math.max(-22 + 2.5 * bumps(at), inland * 0.85);
    const hill = 27 * (1 - smooth(4, 46, Math.hypot(x + 6, y - 4)));
    // The top is a bowl.
    const bowl = 9 * (1 - smooth(2, 10, Math.hypot(x + 6, y - 4)));
    const rolling = (3.4 + 3.2 * bumps(at)) * smooth(12, 34, inland);
    return 0.12 * Math.min(8, inland) + rolling + hill - bowl;
}

/** Each side of the island is one plain color, as if cut from paper: moss, rust, wine, amber and forest. */
const SIDES = [
    '#b9c069',
    '#c4692c',
    '#96403a',
    '#dd8d3e',
    '#5b7a45',
    '#b9c069',
    '#a9503c',
];

function colorOf(high: number, at: Point): string {
    const [x, y] = [at.x - MIDDLE + 6, at.y - MIDDLE - 4];
    const out = Math.hypot(x, y);
    const wavy = bumps({ x: at.x * 1.4, y: at.y * 1.4 });
    if (high < -16)
        return bumps({ x: at.x * 1.7, y: at.y * 1.7 }) > 0.25
            ? '#c65fb0'
            : '#e8b56a';
    if (high < -7) return '#3f8f99';
    if (high < -0.6) return '#7cc4a8';
    if (offStrip(at) < 9) return '#b9c069';
    // Tall, dry grass along the shore.
    if (high < 1.05) return '#f2ac4e';
    if (out < 7) return '#f0793a';
    // The mountain is purple, and its top is pink.
    if (high > 21 + wavy * 2) return '#e3a3c4';
    if (out < 43 + wavy * 7)
        return high > 13 + wavy * 5 ? '#b56aa8' : '#84508f';
    const way =
        Math.atan2(y, x) / (2 * Math.PI) + 0.5 + wavy * 0.025 + out * 0.0008;
    return SIDES[Math.floor(way * SIDES.length) % SIDES.length];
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
            if (!suits(height(at), at) || offStrip(at) < 12) continue;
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
    const reef = (high: number, at: Point) => high < -16 && near(at) < 30;
    const [village, fleet, balloons] = [
        scatter(26, (high, at) => high > 1.1 && high < 6 && near(at) < 26, 7),
        afloat(14, 16),
        aloft(6, 26, 34),
    ];
    const maples = scatter(84, (high) => high > 0.8 && high < 7);
    const third = <T>(all: readonly T[], which: number) =>
        all.filter((_, i) => i % 3 === which);
    const half = <T>(all: readonly T[], which: number) =>
        all.filter((_, i) => i % 2 === which);
    const mills = scatter(
        4,
        (high, at) => high > 1.5 && high < 7 && near(at) > 11 && near(at) < 24,
        40,
    );
    const beside = (off: number, y: number, turn = 0) => ({
        x: STRIP.x + off,
        y,
        turn,
    });
    const props: Prop[] = [
        {
            parts: airstrip(STRIP.to - STRIP.from),
            at: [beside(0, (STRIP.from + STRIP.to) / 2, 90)],
        },
        { parts: tower, at: [beside(-13, 106)] },
        { parts: hangar, at: [beside(-15, 124), beside(-15, 135)] },
        ...['#ef4d3a', '#ffbf3f', '#6fd8c4', '#c65fb0'].map((color, i) => ({
            parts: fan(color, i * 0.17),
            at: Array.from({ length: 18 }, (_, n) => ({
                x:
                    STRIP.x +
                    (n % 2 ? 8.6 : -8.6) +
                    ((n * 7 + i * 3) % 5) * 0.5 * (n % 2 ? 1 : -1),
                y: 112 + n * 3.6 + i * 0.9,
                turn: n % 2 ? 180 : 0,
            })),
        })),
        { parts: coral('#ff8fb0'), at: scatter(70, reef, 5) },
        { parts: coral('#ffbf3f'), at: scatter(60, reef, 5) },
        { parts: kelp, at: scatter(90, reef, 4) },
        { parts: wreckage, at: scatter(3, reef, 60) },
        { parts: whale, at: afloat(5, 40) },
        { parts: windsock, at: [beside(-9.5, 112, 60), beside(-9.5, 160, 60)] },
        {
            parts: boulder,
            at: scatter(40, (high) => high > -0.4 && high < 0.7),
        },
        ...LEAVES_OF.map((color, i) => ({
            parts: maple(color),
            at: third(maples, i),
        })),
        { parts: pine, at: scatter(80, (high) => high > 2.5 && high < 14) },
        { parts: house('#96403a'), at: half(village, 0) },
        { parts: house('#3d6f9e'), at: half(village, 1) },
        { parts: windmill, at: mills.map((at) => ({ ...at, size: 1 })) },
        { parts: boat('#f26a3d'), at: half(fleet, 0) },
        { parts: boat('#fbeede'), at: half(fleet, 1) },
        {
            parts: lighthouse,
            at: afloat(3, 60).map((at) => ({
                ...at,
                up: at.up - 0.3,
                size: 1.1,
            })),
        },
        { parts: cloud(sky.cloud), at: aloft(26, 18, 46) },
        { parts: airship('#b8323a', '#ffb545'), at: half(balloons, 0) },
        { parts: airship('#84508f', '#e3a3c4'), at: half(balloons, 1) },
    ];
    return {
        paint: true,
        haze: sky.haze,
        light: sky.light,
        shade: sky.shade,
        size: { width: WORLD, height: WORLD },
        land: { height, color: colorOf, step: 3.4, margin: 90 },
        water: {
            shallow: sky.shallow,
            deep: sky.deep,
            foam: '#d9f0e2',
            under: sky.under,
        },
        props,
    };
}

export const options: Scene3DOptions = {
    camera: { follows: 'jet', distance: 62, wide: 25 },
    models,
    flight: {
        ...flight,
        follows: ['jet', 'jetWet', 'jetDown', 'wreck'],
        // It hits hard, and skids no farther than this.
        stops: { state: 'crashed', ticks: 24 },
        sights: {},
        things,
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
                colors: ['#c65fb0', '#ff8fb0', '#22b8a6', '#ffffff'],
                says: '+3',
                count: 26,
                speed: 12,
                falls: 16,
                size: 0.5,
                seconds: 0.8,
            },
            // The afterburners shake the camera and leave clouds that it flies through.
            rush: {
                colors: ['#fff3dc', '#ffbf3f', '#f26a3d', '#e3a3c4'],
                count: 26,
                speed: 9,
                falls: -1,
                size: 1.5,
                seconds: 1.1,
                puffs: true,
                shake: 0.5,
            },
            burner: {
                colors: ['#fff3dc', '#f0dcd8', '#e3a3c4', '#ffbf3f', '#f26a3d'],
                count: 9,
                speed: 3.5,
                falls: -0.5,
                size: 1.15,
                seconds: 0.85,
                puffs: true,
            },
            crash: {
                colors: ['#ef4d3a', '#ffbf3f', '#fff3dc', '#84508f'],
                // Few and short, so that the pieces can be seen.
                count: 22,
                speed: 15,
                falls: 2,
                size: 1.4,
                seconds: 0.7,
                puffs: true,
                shake: 1.2,
            },
            fire: {
                colors: ['#33305e', '#5d5380', '#f26a3d'],
                count: 5,
                speed: 1.6,
                falls: -7,
                size: 1.1,
                seconds: 1.4,
                puffs: true,
            },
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
            party: {
                colors: ['#ffd23e', '#ff5647', '#6fd8c4', '#c65fb0', '#ffffff'],
                count: 90,
                speed: 14,
                falls: 8,
                size: 0.5,
                seconds: 2,
            },
            // Where the wheels meet the ground.
            dust: {
                colors: ['#fff3dc', '#e8d5dc'],
                count: 8,
                speed: 4,
                falls: -0.5,
                size: 0.5,
                puffs: true,
                seconds: 0.5,
            },
            won: {
                colors: ['#ffd23e', '#ff5647', '#6fd8c4', '#c65fb0', '#ffffff'],
                count: 160,
                speed: 22,
                falls: 8,
                size: 0.7,
                seconds: 2.4,
            },
        },
        cues: [
            { on: 'counter', counter: 'go', at: 'flyer', burst: 'rush' },
            { on: 'counter', counter: 'burn', at: 'flyer', burst: 'burner' },
            { on: 'state', state: 'rolling', at: 'flyer', burst: 'dust' },
            { on: 'state', state: 'landed', at: 'flyer', burst: 'party' },
            { on: 'counter', counter: 'dives', at: 'flyer', burst: 'splash' },
            { on: 'counter', counter: 'leaps', at: 'flyer', burst: 'splash' },
            { on: 'state', state: 'crashed', at: 'flyer', burst: 'crash' },
            { on: 'counter', counter: 'fire', at: 'flyer', burst: 'fire' },
            { on: 'counter', counter: 'hoops', at: 'flyer', burst: 'hoop' },
            { on: 'counter', counter: 'balloons', at: 'flyer', burst: 'pop' },
            { on: 'remove', who: 'star', burst: 'star' },
            { on: 'won', at: 'flyer', burst: 'won' },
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
    '<path d="M20 38v20" stroke="#fff6e6" stroke-width="2"/><ellipse cx="20" cy="20" rx="17" ry="19" fill="#c65fb0"/><path d="m15 42 5-5 5 5Z" fill="#c65fb0"/><ellipse cx="14" cy="13" rx="4" ry="6" fill="#fff" opacity=".6"/>',
);
/** What only the rules know. */
const UNSEEN = /^(edge|floor|floorUp|lid|lidDown|settler|clock|sea|sky|open)$/;
/** The same in every view, for a device that can't draw in 3D. */
const flatLooks = Object.fromEntries(
    specFor(1)
        .kinds.filter(({ id }) => !/^(jet|wreck)/.test(id))
        .map(({ id }) => {
            // What has gone past can't be touched, so it isn't there.
            if (UNSEEN.test(id) || id.endsWith('Past')) return [id, null];
            const picture = id.replace('Far', '');
            // What is still far away is small.
            const size =
                (picture === 'star' ? 1.2 : 1.3) * (/Far/.test(id) ? 0.5 : 1);
            return [id, { pictures: [picture], size }];
        }),
);

export const game: GameDefinition = {
    title: 'Stunt Jet: Splash',
    instructions:
        'Slide your thumb up to take off. Dive into the sea and leap out again, through the hoops!',
    ticksPerSecond: TICKS,
    cabinet: {
        panel: '#2f8d92',
        trim: '#33305e',
        marquee: '#ffbf3f',
        buttons: ['#ef4d3a', '#ffbf3f'],
    },
    floor: '#6d9fd6',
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
            wreck: svgPicture(
                80,
                60,
                '<path d="m4 54 20-14 10 14Z" fill="#fff6e6" stroke="#27406e" stroke-width="2"/><path d="M26 54V40l8-6 6 8 8-6 4 18Z" fill="#33305e"/><path d="m56 54 2-14c10 0 16 6 18 10l-4 4Z" fill="#ff5647" stroke="#27406e" stroke-width="2"/><path d="M30 38c-4-12 6-14 6-26 8 8 14 16 8 26Z" fill="#ffbf3f"/>',
            ),
            hoop: ringPicture('#ff5647', 16),
            hoopWon: ringPicture('#ffd23e', 16),
            ground: svgPicture(
                190,
                190,
                '<path d="M0 90h190v10H0Z" fill="#4f4768"/><path d="M4 95h182" stroke="#fff3dc" stroke-width="1.6" stroke-dasharray="12 8"/>',
            ),
            sink: svgPicture(
                60,
                60,
                '<path d="M30 54 52 28H39V6H21v22H8Z" fill="#ffc93a" stroke="#143a5c" stroke-width="3" stroke-linejoin="round"/>',
            ),
            lever: svgPicture(
                60,
                60,
                '<g transform="translate(21 30) scale(.3)"><path d="M30 6 52 32H39v22H21V32H8Z" fill="#ffc93a" stroke="#143a5c" stroke-width="3" stroke-linejoin="round"/></g>',
            ),
            star: starPicture,
            balloon: balloonPicture,
        },
        kinds: {
            ...flatLooks,
            jet: { pictures: ['jet'], size: 1.6 },
            jetDown: { pictures: ['jet'], size: 1.6 },
            jetWet: { pictures: ['jet'], size: 1.6 },
            wreck: { pictures: ['wreck'], size: 1.6 },
        },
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
            // The engine, louder and higher as it rolls.
            go: [
                {
                    wave: 'sawtooth',
                    notes: [60],
                    slide: 5,
                    seconds: 1.5,
                    volume: 0.14,
                },
                {
                    wave: 'noise',
                    notes: [500],
                    slide: 4,
                    seconds: 1.8,
                    volume: 0.4,
                },
                {
                    wave: 'noise',
                    notes: [140],
                    slide: 0.6,
                    seconds: 1.1,
                    volume: 0.45,
                },
            ],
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
            // A crowd, as well as noise can do it.
            cheer: [
                {
                    wave: 'noise',
                    notes: [900, 1500, 1200, 1700, 1300, 900],
                    seconds: 2.6,
                    volume: 0.16,
                },
                {
                    wave: 'triangle',
                    notes: [523, 659, 784, 659, 784, 1047],
                    seconds: 1.4,
                    volume: 0.16,
                },
            ],
            hurry: {
                wave: 'square',
                notes: [660, 520, 660],
                seconds: 0.12,
                volume: 0.07,
            },
            crash: [
                {
                    wave: 'noise',
                    notes: [900],
                    slide: 0.12,
                    seconds: 1,
                    volume: 0.45,
                },
                {
                    wave: 'triangle',
                    notes: [130],
                    slide: 0.3,
                    seconds: 0.7,
                    volume: 0.3,
                },
            ],
            gear: [
                {
                    wave: 'square',
                    notes: [150],
                    slide: 1.5,
                    seconds: 1.2,
                    volume: 0.05,
                },
                { wave: 'noise', notes: [700], seconds: 0.09, volume: 0.2 },
            ],
            stops: {
                wave: 'sawtooth',
                notes: [190],
                slide: 0.3,
                seconds: 1.4,
                volume: 0.07,
            },
            // The wreck crackles.
            fire: {
                wave: 'noise',
                notes: [900, 2400, 1300],
                seconds: 0.22,
                volume: 0.07,
            },
            touch: {
                wave: 'noise',
                notes: [1700],
                slide: 0.6,
                seconds: 0.32,
                volume: 0.22,
            },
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
            { on: 'counter', counter: 'go', sound: 'go' },
            { on: 'counter', counter: 'gear', sound: 'gear' },
            { on: 'state', state: 'rolling', sound: 'touch' },
            { on: 'state', state: 'rolling', sound: 'cheer' },
            { on: 'counter', counter: 'dives', sound: 'dive' },
            { on: 'counter', counter: 'leaps', sound: 'leap' },
            { on: 'counter', counter: 'hurry', sound: 'hurry' },
            { on: 'state', state: 'crashed', sound: 'crash' },
            { on: 'counter', counter: 'fire', sound: 'fire' },
            { on: 'counter', counter: 'home', sound: 'stops' },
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
