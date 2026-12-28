/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import { glowPicture, paintSky } from '../../src/gamespec/scenery';
import type { Tones } from '../../src/gamespec/sound';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { HEIGHT, PANE, ROSE, TICKS_PER_SECOND, WIDTH, levels } from './spec';

const WINDOW = 9.55;
const LEAD = '#241c33';

/** A pane from its dark edge to its light middle, with a `mark` on it. */
const pane = (deep: string, mid: string, light: string, mark = '') =>
    svgPicture(
        PANE.width * 40,
        PANE.height * 40,
        `<defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs><rect width="78" height="44" rx="5" fill="${LEAD}"/><rect x="3" y="3" width="72" height="38" rx="3" fill="url(#a)"/><path d="M8 34 28 6h9L17 38Z" fill="#fff" opacity=".2"/><path d="M42 38 64 6h4L46 38Z" fill="#fff" opacity=".12"/>${mark}`,
    );

const lamp = svgPicture(
    100,
    100,
    `<defs><radialGradient id="a" cy=".9" r=".9"><stop stop-color="#fff6d8"/><stop offset=".5" stop-color="#ffcf7d"/><stop offset="1" stop-color="#c9713f"/></radialGradient></defs><path d="M2 50a48 48 0 0 1 96 0Z" fill="url(#a)" stroke="#5a3a35" stroke-width="3"/><path d="M50 50V3M50 50 17 16M50 50 83 16M50 50 5 34M50 50 95 34" stroke="#5a3a35" stroke-width="2.200"/><path d="M26 50a24 24 0 0 1 48 0Z" fill="#fff1c4" stroke="#5a3a35" stroke-width="2.200"/><path d="M0 48h100l-7 9H7Z" fill="#d8a45c"/><path d="M12 57h76c-6 13-20 19-38 19S18 70 12 57Z" fill="#8d5a3c"/><path d="M20 59h42c-8 7-30 8-42 0Z" fill="#c08a52"/><path d="M36 76h28l7 9H29Z" fill="#6d4433"/>`,
);

const petals = (count: number, from: number, long: number, fill: string) =>
    Array.from(
        { length: count },
        (_, i) =>
            `<path transform="rotate(${
                (360 / count) * i + from
            } 50 50)" d="M50 50C${50 - long * 0.42} ${50 - long * 0.5} ${
                50 - long * 0.3
            } ${50 - long} 50 ${50 - long}s${long * 0.3} ${
                long * 0.5
            } 0 ${long}Z" fill="${fill}" stroke="${LEAD}" stroke-width="2.200"/>`,
    ).join('');
const rose = svgPicture(
    100,
    100,
    `<circle cx="50" cy="50" r="49" fill="${LEAD}"/>${petals(
        8,
        22.5,
        46,
        '#8a3552',
    )}${petals(8, 0, 38, '#cf5f6d')}${petals(
        6,
        12,
        25,
        '#f0a08c',
    )}<circle cx="50" cy="50" r="9" fill="#ffe2a6" stroke="${LEAD}" stroke-width="2"/>`,
);

/** A dark wall with a round opening, and the morning outside. */
function scene(g: CanvasRenderingContext2D, u: number) {
    paintSky(g, ['#2a2340', '#33284a', '#241d38', '#1b1630']);
    const random = randomFrom(9, 'wall');
    // Stones, a little uneven.
    for (let y = 0; y < HEIGHT; y += 1.6)
        for (let x = (y / 1.6) % 2 ? -1.5 : 0; x < WIDTH; x += 3) {
            g.fillStyle = random.next() < 0.5 ? '#ffffff07' : '#00000014';
            g.fillRect((x + 0.06) * u, (y + 0.06) * u, 2.88 * u, 1.48 * u);
        }
    // The colors that the window throws on the floor.
    for (const [x, y, wide, color] of [
        [6, 24.5, 3.6, '#e9a94b14'],
        [12.5, 25.5, 4.2, '#c85a6a14'],
        [9.5, 27.5, 4.8, '#4a9aa214'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(x * u, y * u, wide * u, wide * 0.55 * u, 0, 0, 7);
        g.fill();
    }
    g.save();
    g.beginPath();
    g.arc(ROSE.x * u, ROSE.y * u, WINDOW * u, 0, 7);
    g.clip();
    const sky = g.createLinearGradient(0, 0, 0, 19 * u);
    for (const [at, color] of [
        [0, '#4d6796'],
        [0.4, '#a48bab'],
        [0.68, '#eba890'],
        [0.85, '#f7cd95'],
    ] as const)
        sky.addColorStop(at, color);
    g.fillStyle = sky;
    g.fillRect(0, 0, WIDTH * u, 20 * u);
    for (const [wide, color] of [
        [4.6, '#fff0c21f'],
        [3, '#fff0c233'],
        [1.5, '#fff6da'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(13.4 * u, 14.2 * u, wide * u, 0, 7);
        g.fill();
    }
    g.fillStyle = '#ffffff30';
    for (const [x, y, wide] of [
        [5, 5.4, 2.6],
        [7.4, 5.9, 2.2],
        [14.6, 7.2, 3],
        [3.8, 11.2, 2.4],
    ]) {
        g.beginPath();
        g.ellipse(x * u, y * u, wide * u, 0.28 * u, 0, 0, 7);
        g.fill();
    }
    // Hills, the farthest first.
    for (const [y, tall, turn, color] of [
        [15.6, 0.9, 0.5, '#b98098'],
        [16.7, 0.8, 2.4, '#7d6489'],
        [17.9, 0.6, 4.1, '#4a4a70'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, 20 * u);
        for (let x = 0; x <= WIDTH; x += 0.25)
            g.lineTo(
                x * u,
                (y +
                    tall * Math.sin(x * 0.55 + turn) +
                    0.3 * Math.sin(x * 1.7 + turn)) *
                    u,
            );
        g.lineTo(WIDTH * u, 20 * u);
        g.fill();
    }
    g.restore();
    // The stone ring round the window.
    for (const [far, wide, color] of [
        [0.18, 0.5, '#50415f'],
        [0.05, 0.16, '#8a7288'],
        [0.4, 0.1, '#1b1630'],
    ] as const) {
        g.strokeStyle = color;
        g.lineWidth = wide * u;
        g.beginPath();
        g.arc(ROSE.x * u, ROSE.y * u, (WINDOW + far) * u, 0, 7);
        g.stroke();
    }
}

const drop = (fill: string, light: string) =>
    svgPicture(
        40,
        40,
        `<path d="M20 2 36 17 25 38 8 30 4 12Z" fill="${fill}" stroke="${LEAD}" stroke-width="2"/><path d="M20 2 22 20 4 12ZM22 20 25 38 8 30Z" fill="${light}" opacity=".55"/>`,
    );
const shatter = (colors: readonly string[]) =>
    ({
        colors,
        count: 9,
        speed: 7,
        falls: 16,
        size: 0.42,
        seconds: 0.6,
    }) as const;

/** Every sort of pane has a burst and a sound by its own name. */
const SORTS = ['honey', 'plum', 'sea', 'ruby', 'frost', 'gold', 'lens'];

/** A low knock that falls, with a dull tap on top that a phone can play, and what else a sort adds. */
const thud = (note: number, ...more: Tones): Tones => [
    { wave: 'sine', notes: [note], slide: 0.45, seconds: 0.13, volume: 0.7 },
    {
        wave: 'noise',
        notes: [note * 3],
        slide: 0.4,
        seconds: 0.05,
        volume: 0.35,
    },
    ...more,
];

export const game: GameDefinition = {
    title: 'Rose Window',
    cabinet: {
        panel: '#c25a86',
        trim: '#1b1630',
        marquee: '#ffe0c4',
        buttons: ['#7a3fc0', '#ffc91f'],
    },
    instructions:
        'Slide to move the lamp under the light. Its left side sends the light left, and its right side sends it right. Clear out all the old glass to let the morning in. Red glass burns, frost lets the light straight through, and hot cinders shrink your lamp.',
    floor: '#1b1630',
    ticksPerSecond: TICKS_PER_SECOND,
    scene,
    sprites: {
        pictures: {
            lamp,
            rose,
            ball: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="19" fill="#ffb45e" opacity=".35"/><circle cx="20" cy="20" r="14" fill="#7a4238"/><circle cx="20" cy="20" r="12.500" fill="#fff3cf"/><circle cx="17" cy="16" r="5" fill="#fff"/>',
            ),
            hot: glowPicture('#ff7a3c', 0.9),
            pull: {
                ring: '#ffe9c230',
                width: 0.07,
                rings: 2,
                arcs: 3,
                turns: 1,
            },
            honey: pane('#b9722c', '#e6a548', '#f8d58d'),
            plum: pane('#56305f', '#8d4f80', '#c58bab'),
            sea: pane('#235c6b', '#3f8d94', '#8cc9bf'),
            ruby: pane(
                '#8e1f33',
                '#cc3a44',
                '#f28b72',
                '<path d="M39 8c7 8 11 12 11 19a11 10 0 0 1-22 0c0-4 2-7 5-9 0 4 2 5 4 5 1-5-1-9 2-15Z" fill="#ffd38a" stroke="#6b1730" stroke-width="1.500"/>',
            ),
            frost: pane(
                '#7fb0cd',
                '#c3e3ee',
                '#f6fdff',
                '<path d="M39 7v30M26 14.500l26 15M52 14.500l-26 15M35 9l4 4 4-4M35 35l4-4 4 4" stroke="#3f7fa6" stroke-width="2.600" fill="none" stroke-linecap="round"/>',
            ),
            gold: pane(
                '#d9a441',
                '#fbe39a',
                '#fffbe0',
                `<circle cx="31" cy="22" r="7" fill="#fff" stroke="#8a5a24" stroke-width="2"/><circle cx="48" cy="22" r="7" fill="#fff" stroke="#8a5a24" stroke-width="2"/>`,
            ),
            lens: pane(
                '#5d7a4a',
                '#9dbb74',
                '#e0ecb0',
                '<path d="M20 22h38M27 15l-8 7 8 7M51 15l8 7-8 7" stroke="#2f4a2c" stroke-width="3.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
            ),
            burning: pane('#ff7a3c', '#ffb45e', '#fff0b8'),
            cracks: svgPicture(
                PANE.width * 40,
                PANE.height * 40,
                '<rect x="3" y="3" width="72" height="38" rx="3" fill="#e8f7ff" opacity=".5"/><path d="M30 3 36 18 22 27 28 41M36 18l18 6 4 17M54 24 74 14M22 27 4 22" stroke="#fff" stroke-width="2" fill="none"/>',
            ),
            fire0: svgPicture(
                48,
                48,
                '<path d="M25 2c4 11 17 16 17 29a18 16 0 0 1-36 0c0-7 4-11 8-15 1 5 3 7 5 7 2-7 1-14 6-21Z" fill="#ef6a3a" opacity=".85"/><path d="M25 18c3 6 9 9 9 16a10 10 0 0 1-20 0c0-4 3-7 5-9 1 3 2 4 3 4 1-4 1-7 3-11Z" fill="#ffd98a"/>',
            ),
            fire1: svgPicture(
                48,
                48,
                '<path d="M22 3c-2 10 6 12 11 19 3-1 3-4 3-7 4 5 6 10 6 16a18 16 0 0 1-36 0c0-12 13-17 16-28Z" fill="#ef6a3a" opacity=".85"/><path d="M23 19c0 6 10 9 10 16a9 9 0 0 1-19 0c0-7 7-9 9-16Z" fill="#ffd98a"/>',
            ),
            chill: {
                ring: '#e8f7ffb0',
                width: 0.14,
                rings: 2,
                arcs: 6,
                turns: 6,
            },
            steam: { ring: '#fff6ecc0', width: 0.5, rings: 3 },
            stone: svgPicture(
                128,
                36,
                '<rect width="128" height="36" rx="7" fill="#1a1428"/><rect x="2" y="2" width="124" height="29" rx="6" fill="#756a86"/><rect x="2" y="2" width="124" height="9" rx="4.500" fill="#a497b0"/><path d="M34 12v18M66 12v18M96 12v18" stroke="#4e455f" stroke-width="2.500"/>',
            ),
            shard: drop('#e6a548', '#fbe0a2'),
            fallingLens: svgPicture(
                44,
                44,
                '<circle cx="22" cy="22" r="21" fill="#2f4a2c"/><circle cx="22" cy="22" r="18" fill="#c9de95"/><path d="M8 22h28M14 16l-6 6 6 6M30 16l6 6-6 6" stroke="#2f4a2c" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
            ),
            cinder: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="19" fill="#ff7a3c" opacity=".35"/><path d="M20 6 32 14 31 28 19 34 8 26 9 13Z" fill="#3a1f2c"/><path d="M20 6 22 18 31 28M22 18 9 13M22 18 19 34" stroke="#ff9a4a" stroke-width="2.600" fill="none"/>',
            ),
            soot: glowPicture('#ff5a3c', 0.55),
        },
        kinds: {
            knock: null,
            floor: null,
            well: { pictures: ['pull'], size: 0.62 },
            rose: { pictures: ['rose'], size: 1.1 },
            stone: { pictures: ['stone'], size: 1 },
            honey: 'honey',
            plum: 'plum',
            sea: 'sea',
            ruby: 'ruby',
            frost: 'frost',
            gold: 'gold',
            lens: 'lens',
            burning: 'burning',
            chill: 'chill',
            fire: { pictures: ['fire0', 'fire1'], every: 3, size: 0.9 },
            steam: 'steam',
            shard: { pictures: ['shard'], size: 1.2 },
            fallingLens: { pictures: ['fallingLens'], size: 1.3 },
            cinder: { pictures: ['cinder'], size: 1.7 },
            lamp: 'lamp',
            ball: { pictures: ['ball'], size: 1.45 },
        },
        statuses: {
            hot: { pictures: ['hot'], size: 3 },
            brittle: { pictures: ['cracks'], size: 1 },
            scorched: { pictures: ['soot'], size: 1.3 },
        },
    },
    trails: { ball: { color: '#ffe3a8', width: 0.42, seconds: 0.45 } },
    bursts: {
        bursts: {
            honey: shatter(['#f8d58d', '#e6a548']),
            plum: shatter(['#c58bab', '#8d4f80']),
            sea: shatter(['#8cc9bf', '#3f8d94']),
            ruby: shatter(['#f28b72', '#cc3a44']),
            frost: shatter(['#ffffff', '#c3e3ee']),
            gold: { ...shatter(['#fffbe0', '#fbe39a']), ring: 3 },
            lens: shatter(['#e0ecb0', '#9dbb74']),
            steam: {
                colors: ['#fff6ec', '#dcd3e6'],
                count: 26,
                speed: 9,
                falls: -5,
                size: 0.7,
                seconds: 0.9,
            },
            ember: {
                colors: ['#ffb45e', '#ef6a3a'],
                count: 8,
                speed: 5,
                falls: -8,
                seconds: 0.6,
            },
            caught: {
                colors: ['#fbe0a2'],
                count: 10,
                says: '+{score}',
                seconds: 0.8,
            },
            scorched: {
                colors: ['#ff9a4a', '#3a1f2c'],
                count: 16,
                shake: 0.35,
            },
            lost: {
                colors: ['#ffe3a8', '#ffb45e'],
                count: 22,
                speed: 9,
                falls: 8,
                shake: 0.4,
                seconds: 0.9,
            },
        },
        cues: [
            ...SORTS.map((who) => ({ on: 'remove', who, burst: who }) as const),
            { on: 'spawn', who: 'steam', burst: 'steam' },
            { on: 'expire', who: 'burning', burst: 'ember' },
            { on: 'remove', who: 'ball', burst: 'lost' },
            { on: 'status', status: 'wide', burst: 'caught' },
            { on: 'status', status: 'scorched', burst: 'scorched' },
        ],
    },
    sound: {
        sounds: {
            honey: thud(185),
            plum: thud(140),
            sea: thud(240),
            ruby: thud(165, {
                wave: 'noise',
                notes: [260],
                slide: 0.4,
                seconds: 0.2,
                volume: 0.35,
            }),
            // A crack of ice.
            frost: thud(210, {
                wave: 'noise',
                notes: [2600],
                slide: 0.3,
                seconds: 0.07,
                volume: 0.3,
            }),
            // A small gong.
            gold: thud(125, {
                wave: 'triangle',
                notes: [311],
                slide: 0.97,
                seconds: 0.55,
                volume: 0.3,
            }),
            // It gives, and springs back.
            lens: thud(150, {
                wave: 'sine',
                notes: [150, 225],
                slide: 1.5,
                seconds: 0.2,
                volume: 0.4,
            }),
            fire: {
                wave: 'noise',
                notes: [500],
                slide: 0.4,
                seconds: 0.25,
                volume: 0.25,
            },
            chill: {
                wave: 'sine',
                notes: [587, 784],
                seconds: 0.3,
                volume: 0.16,
            },
            steam: {
                wave: 'noise',
                notes: [2200],
                slide: 0.4,
                seconds: 0.5,
                volume: 0.3,
            },
            wide: {
                wave: 'triangle',
                notes: [392, 494, 587],
                seconds: 0.3,
                volume: 0.4,
            },
            scorched: {
                wave: 'triangle',
                notes: [196, 147],
                slide: 0.7,
                seconds: 0.3,
                volume: 0.5,
            },
            lost: {
                wave: 'sine',
                notes: [330, 262, 196],
                seconds: 0.6,
                volume: 0.45,
            },
            won: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 1,
                volume: 0.45,
            },
            over: {
                wave: 'sine',
                notes: [294, 233, 165],
                seconds: 1,
                volume: 0.45,
            },
        },
        cues: [
            ...SORTS.map((who) => ({ on: 'remove', who, sound: who }) as const),
            { on: 'spawn', who: 'fire', sound: 'fire' },
            { on: 'spawn', who: 'chill', sound: 'chill' },
            { on: 'spawn', who: 'steam', sound: 'steam' },
            { on: 'status', status: 'wide', sound: 'wide' },
            { on: 'status', status: 'scorched', sound: 'scorched' },
            { on: 'remove', who: 'ball', sound: 'lost' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'over' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Glass', of: 'glass', color: '#8cc9bf' },
        { label: 'Lights', counter: 'lives', color: '#ffcf7d', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
