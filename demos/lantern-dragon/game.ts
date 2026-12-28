/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { glowPicture, paintSky } from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { HEIGHT, TICKS_PER_SECOND, WIDTH, levels, pilot } from './spec';

/** A joint of the dragon from above, with a light in it. It goes to the right. */
const joint = (light: string, core: string) =>
    svgPicture(
        48,
        48,
        `<path d="M14 9C20 1 30 0 36 4c-5 2-7 5-8 9ZM14 39c6 8 16 9 22 5-5-2-7-5-8-9Z" fill="#f0b45a"/>
<path d="M4 24C6 12 16 7 26 8c10 1 17 8 19 16-2 8-9 15-19 16C16 41 6 36 4 24Z" fill="#c23b3f"/>
<path d="M10 24c1-8 8-11 15-10 7 0 12 5 13 10-1 5-6 10-13 10-7 1-14-2-15-10Z" fill="${light}"/>
<path d="M17 24c0-5 4-7 8-6 4 0 7 3 7 6s-3 6-7 6c-4 1-8-1-8-6Z" fill="${core}"/>
<path d="M12 13c-4 6-4 16 0 22M37 13c4 6 4 16 0 22" stroke="#7d2238" stroke-width="2" fill="none"/>`,
    );

/** A paper lantern on a string. */
const lantern = (paper: string, core: string) =>
    svgPicture(
        40,
        48,
        `<path d="M20 0v7M20 39v8M16 39v6M24 39v6" stroke="#f0b45a" stroke-width="1.800"/>
<path d="M13 6h14v4H13ZM13 36h14v4H13Z" fill="#8a3f4a"/>
<path d="M12 10h16c7 3 10 8 10 13s-3 10-10 13H12C5 33 2 28 2 23s3-10 10-13Z" fill="${paper}"/>
<ellipse cx="20" cy="23" rx="9" ry="11" fill="${core}"/>
<path d="M12 10c-5 8-5 18 0 26M28 10c5 8 5 18 0 26M20 10v26" stroke="#0002" stroke-width="1.500" fill="none"/>`,
    );

const INK = (more: string) =>
    svgPicture(
        48,
        48,
        `<path d="M24 3c6 0 7 5 11 6 5 1 8 4 7 9-1 4 3 6 2 11-1 6-7 5-9 9-2 5-6 7-11 7s-7-5-11-6c-6-1-9-5-8-10 1-4-2-7 0-12C7 12 12 12 15 8c2-3 5-5 9-5Z" fill="#8f7bb8"/>
<path d="M24 5c5 0 6 5 10 6 5 1 7 3 6 8-1 4 3 6 2 10-1 5-7 4-9 8-1 4-5 6-9 6s-6-4-10-5c-5-1-8-4-7-9 1-4-2-7 0-10 2-5 6-5 9-8 2-3 4-6 8-6Z" fill="#17102b"/>${more}`,
    );
const EYES =
    '<ellipse cx="18" cy="22" rx="3.200" ry="4" fill="#f3e6ff"/><ellipse cx="30" cy="22" rx="3.200" ry="4" fill="#f3e6ff"/><circle cx="18.500" cy="23" r="1.600" fill="#17102b"/><circle cx="29.500" cy="23" r="1.600" fill="#17102b"/>';

/** Flat scrolls of cloud, as on old prints. */
function cloud(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
    g.beginPath();
    for (const [dx, dy, r] of [
        [0, 0, 0.16],
        [0.18, -0.1, 0.2],
        [0.42, -0.17, 0.25],
        [0.68, -0.08, 0.19],
        [0.88, 0.01, 0.14],
    ]) {
        g.moveTo(x + (dx + r) * w, y + dy * w);
        g.arc(x + dx * w, y + dy * w, r * w, 0, Math.PI * 2);
    }
    g.rect(x - 0.3 * w, y, w * 1.5, 0.15 * w);
    g.fill();
}

function scene(g: CanvasRenderingContext2D, u: number) {
    paintSky(g, ['#1c2550', '#343467', '#5d4377', '#96587a']);
    g.fillStyle = '#ffffff70';
    for (let i = 0; i < 46; i++) {
        const size = (0.06 + ((i * 7) % 5) * 0.018) * u;
        g.fillRect(
            ((i * 0.618) % 1) * WIDTH * u,
            ((i * 0.381) % 1) * HEIGHT * 0.7 * u,
            size,
            size,
        );
    }
    // The moon.
    for (const [r, color] of [
        [6.2, '#f6dcb612'],
        [4.9, '#f6dcb61c'],
        [3.6, '#cdbcc4'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(18.5 * u, 7 * u, r * u, 0, Math.PI * 2);
        g.fill();
    }
    for (const [x, y, w, color] of [
        [13, 11, 9, '#4a427a'],
        [-1, 17, 9, '#453f77'],
        [14, 25, 11, '#5d4a80'],
        [-2, 32, 12, '#6b4f82'],
    ] as const) {
        g.fillStyle = color;
        cloud(g, x * u, y * u, w * u);
    }
    // Roofs at the bottom, with a few warm windows.
    for (const [x, y, w, color] of [
        [-2, 37.6, 11, '#3f2b58'],
        [14, 37.2, 12, '#3f2b58'],
        [6, 38.6, 11, '#2c1f45'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo((x - 0.8) * u, (y + 0.5) * u);
        g.quadraticCurveTo(
            (x + w * 0.3) * u,
            (y + 0.3) * u,
            (x + w / 2) * u,
            (y - 1.8) * u,
        );
        g.quadraticCurveTo(
            (x + w * 0.7) * u,
            (y + 0.3) * u,
            (x + w + 0.8) * u,
            (y + 0.5) * u,
        );
        g.lineTo((x + w) * u, HEIGHT * u);
        g.lineTo(x * u, HEIGHT * u);
        g.fill();
        g.fillStyle = '#ffc67a';
        for (const part of [0.35, 0.5, 0.65])
            g.fillRect(
                (x + w * part - 0.2) * u,
                (y + 0.85) * u,
                0.4 * u,
                0.5 * u,
            );
    }
}

export const game: GameDefinition = {
    title: 'Lantern Dragon',
    cabinet: {
        panel: '#c0392f',
        trim: '#1a1030',
        marquee: '#ffd66b',
        buttons: ['#e07a12', '#ffe28a'],
    },
    instructions:
        'Slide to turn. The dragon never stops. Eat lanterns to grow, but don’t bite yourself. Fire lanterns shoot the ink that comes to put you out, wind holds it off, and frost freezes it so you can eat it. When the moon gate opens, lead your line through. The longer it is, the more it is worth.',
    floor: '#1c2550',
    ticksPerSecond: TICKS_PER_SECOND,
    scene,
    pilot,
    sprites: {
        pictures: {
            head: svgPicture(
                72,
                64,
                `<path d="M22 20C10 14 6 6 8 1c5 6 13 8 24 12ZM22 44C10 50 6 58 8 63c5-6 13-8 24-12Z" fill="#f7d08a"/>
<path d="M8 32c-3-8 2-14 8-17-1 5 1 7 4 8-4 5-4 13 0 18-3 1-5 3-4 8-6-3-11-9-8-17Z" fill="#f0b45a"/>
<path d="M13 32c0-13 11-20 24-19 13 0 20 7 30 11 3 4 3 12 0 16-10 4-17 11-30 11-13 1-24-6-24-19Z" fill="#d9453f"/>
<path d="M48 21c7 1 12 4 18 6 2 3 2 7 0 10-6 2-11 5-18 6-3-7-3-15 0-22Z" fill="#f4a261"/>
<path d="M18 32h28" stroke="#f7d08a" stroke-width="5" stroke-linecap="round"/>
<circle cx="42" cy="19" r="6" fill="#fff6e0"/><circle cx="42" cy="45" r="6" fill="#fff6e0"/>
<circle cx="44" cy="19" r="3" fill="#2a1638"/><circle cx="44" cy="45" r="3" fill="#2a1638"/>
<circle cx="62" cy="28.500" r="1.500" fill="#7d2238"/><circle cx="62" cy="35.500" r="1.500" fill="#7d2238"/>
<path d="M60 24c2-7 7-9 11-8M60 40c2 7 7 9 11 8" stroke="#f7d08a" stroke-width="2.200" fill="none" stroke-linecap="round"/>`,
            ),
            neck: joint('#e8664f', '#f0b45a'),
            ember: joint('#ffb054', '#fff0c2'),
            gust: joint('#63c9a8', '#ddfbe9'),
            chill: joint('#86bdf0', '#eef8ff'),
            fire: lantern('#f58a4b', '#ffe3a0'),
            wind: lantern('#48b394', '#d3f8e2'),
            frost: lantern('#6fa8e6', '#ecf7ff'),
            blot: INK(EYES),
            blotch: INK(
                `${EYES}<path d="M17 32c4 4 10 4 14 0" stroke="#f3e6ff" stroke-width="2" fill="none"/>`,
            ),
            icicle: svgPicture(
                48,
                48,
                `<path d="M14 3h20l11 12v18L34 45H14L3 33V15Z" fill="#bfe3fb"/><path d="M15 6h18l4 5-26 25-5-4V16Z" fill="#fff" opacity=".6"/><circle cx="24" cy="25" r="11" fill="#4a3f7a" opacity=".55"/><circle cx="20" cy="23" r="2" fill="#fff"/><circle cx="28" cy="23" r="2" fill="#fff"/>`,
            ),
            spark: glowPicture('#ffd27a', 1),
            blaze: glowPicture('#ff8a4a', 1),
            sore: glowPicture('#ff5a5a', 0.8),
            gate: svgPicture(
                80,
                80,
                `<radialGradient id="m"><stop offset=".2" stop-color="#fff3cf"/><stop offset="1" stop-color="#f7c987"/></radialGradient>
<circle cx="40" cy="40" r="38" fill="#a5303c"/><circle cx="40" cy="40" r="34" fill="#f0b45a"/><circle cx="40" cy="40" r="31" fill="url(#m)"/>
<path d="M40 14c10 8 10 18 0 26s-10 18 0 26" stroke="#f0b45a" stroke-width="2.500" fill="none"/>`,
            ),
            breeze: {
                ring: '#7fe0c066',
                width: 0.1,
                rings: 2,
                arcs: 3,
                turns: 1,
            },
            cold: {
                ring: '#b9deff70',
                width: 0.1,
                rings: 1,
                arcs: 6,
                turns: 0.3,
            },
        },
        kinds: {
            knock: null,
            well: null,
            pit: null,
            fireHook: null,
            windHook: null,
            frostHook: null,
            breeze: { pictures: ['breeze'], size: 1 },
            cold: { pictures: ['cold'], size: 1 },
            gate: { pictures: ['gate'], size: 1.15 },
            fire: { pictures: ['fire'], size: 1.35 },
            wind: { pictures: ['wind'], size: 1.35 },
            frost: { pictures: ['frost'], size: 1.35 },
            icicle: { pictures: ['icicle'], size: 1.15 },
            blot: { pictures: ['blot'], size: 1.25 },
            blotch: { pictures: ['blotch'], size: 1.2 },
            spark: { pictures: ['spark'], size: 3 },
            neck: { pictures: ['neck'], size: 1.15, heads: true },
            ember: { pictures: ['ember'], size: 1.25, heads: true },
            gust: { pictures: ['gust'], size: 1.25, heads: true },
            chill: { pictures: ['chill'], size: 1.25, heads: true },
            head: { pictures: ['head'], size: 1.7, heads: true },
        },
        statuses: {
            sore: { pictures: ['sore'], size: 2.6 },
            fanned: { pictures: ['blaze'], size: 2.6 },
        },
    },
    trails: { spark: { color: '#ffc46b', seconds: 0.2, width: 0.18 } },
    bursts: {
        bursts: {
            lit: {
                colors: ['#fff3cf', '#f0b45a', '#f58a4b'],
                count: 14,
                speed: 7,
            },
            ink: { colors: ['#8f7bb8', '#17102b'], count: 14, speed: 7 },
            crunch: {
                colors: ['#ffffff', '#bfe3fb', '#8f7bb8'],
                count: 14,
                speed: 8,
                says: '+{score}',
                seconds: 0.8,
            },
            open: {
                colors: ['#fff3cf', '#f0b45a', '#d9453f'],
                count: 30,
                speed: 9,
                ring: 5,
                says: 'The gate is open',
                seconds: 1.6,
            },
            home: {
                colors: ['#fff3cf', '#f0b45a'],
                count: 8,
                speed: 7,
                says: '+{score}',
                seconds: 0.9,
            },
            sore: { colors: ['#ff8a6a', '#fff3cf'], count: 16, shake: 0.5 },
        },
        cues: [
            { on: 'status', status: 'lit', burst: 'lit' },
            { on: 'defeat', who: 'ink', burst: 'ink' },
            { on: 'remove', who: 'ink', burst: 'ink' },
            { on: 'remove', who: 'icicle', burst: 'crunch' },
            { on: 'spawn', who: 'gate', burst: 'open' },
            { on: 'counter', counter: 'row', at: 'gate', burst: 'home' },
            { on: 'status', status: 'sore', burst: 'sore' },
        ],
    },
    sound: {
        sounds: {
            // Two soft notes, as on a small bronze bell.
            lit: {
                wave: 'triangle',
                notes: [392, 587],
                seconds: 0.22,
                volume: 0.4,
            },
            spark: {
                wave: 'noise',
                notes: [420],
                slide: 0.4,
                seconds: 0.05,
                volume: 0.13,
            },
            ink: {
                wave: 'sine',
                notes: [180],
                slide: 0.5,
                seconds: 0.18,
                volume: 0.35,
            },
            crunch: {
                wave: 'noise',
                notes: [1500],
                slide: 0.3,
                seconds: 0.14,
                volume: 0.3,
            },
            open: {
                wave: 'sine',
                notes: [196, 294, 392],
                seconds: 1.1,
                volume: 0.5,
            },
            home: {
                wave: 'triangle',
                notes: [523, 784],
                seconds: 0.2,
                volume: 0.35,
            },
            sore: {
                wave: 'triangle',
                notes: [165, 110],
                slide: 0.6,
                seconds: 0.35,
                volume: 0.6,
            },
            won: {
                wave: 'triangle',
                notes: [294, 392, 440, 587],
                seconds: 0.8,
            },
            lost: { wave: 'sine', notes: [294, 220, 147], seconds: 1 },
        },
        cues: [
            { on: 'status', status: 'lit', sound: 'lit' },
            { on: 'spawn', who: 'spark', sound: 'spark' },
            { on: 'defeat', who: 'ink', sound: 'ink' },
            { on: 'remove', who: 'icicle', sound: 'crunch' },
            { on: 'spawn', who: 'gate', sound: 'open' },
            { on: 'counter', counter: 'row', sound: 'home' },
            { on: 'status', status: 'sore', sound: 'sore' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Lanterns', of: 'line', color: '#ffc67a' },
        { label: 'Hearts', counter: 'hearts', color: '#ff8a6a', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
