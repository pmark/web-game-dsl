/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import { glowPicture, paintSky } from '../../src/gamespec/scenery';
import type { GameSpec } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import {
    FENCE,
    HEIGHT,
    ROW,
    TICKS_PER_SECOND,
    TOP,
    WIDTH,
    levels,
    pilot,
} from './spec';

const INK = '#33211f';
const line = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

/** A wagon from above, going to the right, with its cargo on it. */
const wagon = (side: string, cargo: string) =>
    svgPicture(
        64,
        48,
        `<g ${line}><path d="M0 24h64" stroke-width="4"/><path d="M12 4h12M40 4h12M12 44h12M40 44h12" stroke-width="6"/><rect x="5" y="6" width="54" height="36" rx="6" fill="${side}"/><rect x="10" y="11" width="44" height="26" rx="4" fill="#6b4632"/>${cargo}</g>`,
    );

const engine = svgPicture(
    72,
    48,
    `<g ${line}><path d="M12 4h12M40 4h12M12 44h12M40 44h12" stroke-width="6"/><path d="M58 8 70 16v16L58 40Z" fill="#e2ae4f"/><rect x="24" y="9" width="38" height="30" rx="14" fill="#a8483a"/><path d="M36 9v30M48 9v30" stroke="#e2ae4f" stroke-width="3"/><rect x="3" y="5" width="24" height="38" rx="5" fill="#7a2f33"/><rect x="7" y="10" width="16" height="28" rx="3" fill="#c96a4e"/><circle cx="55" cy="24" r="6.500" fill="#3d2b2b"/><circle cx="55" cy="24" r="3" fill="#0f0a0a"/><circle cx="37" cy="24" r="4.500" fill="#e2ae4f"/></g>`,
);

const hay = (light: string, mid: string, dark: string) =>
    `<rect x="7" y="8" width="42" height="40" rx="9" fill="${mid}" ${line}/><path d="M12 15c10-4 22-4 32 0M12 24h32M12 33h32M14 41c8 3 20 3 28 0" stroke="${light}" stroke-width="2.500" fill="none"/><path d="M20 8v40M36 8v40" stroke="${dark}" stroke-width="3"/>`;

const wasp = (up: number) =>
    svgPicture(
        52,
        52,
        `<g ${line}><ellipse cx="17" cy="${
            22 - up
        }" rx="13" ry="6" transform="rotate(${
            25 + up * 4
        } 17 22)" fill="#f6f1e6" opacity=".85"/><ellipse cx="35" cy="${
            22 - up
        }" rx="13" ry="6" transform="rotate(${
            -25 - up * 4
        } 35 22)" fill="#f6f1e6" opacity=".85"/><path d="M26 16c9 0 11 9 9 17-2 7-6 12-9 15-3-3-7-8-9-15-2-8 0-17 9-17Z" fill="#f0b63f"/><path d="M17.500 26h17M17.500 33h17M21 40h10" stroke-width="4"/><circle cx="26" cy="12" r="7" fill="#f0b63f"/><circle cx="23" cy="11" r="1.600" fill="${INK}"/><circle cx="29" cy="11" r="1.600" fill="${INK}"/></g>`,
    );
const crow = (out: number) =>
    svgPicture(
        72,
        48,
        `<g ${line}><path d="M30 18C20 ${8 - out} 8 ${10 - out} 1 ${
            20 - out
        }c9 0 8 6 13 6 5 1 11 1 17 1ZM42 18C52 ${8 - out} 64 ${10 - out} 71 ${
            20 - out
        }c-9 0-8 6-13 6-5 1-11 1-17 1Z" fill="#3d3a52"/><path d="M36 6c8 0 9 10 8 19l-8 6-8-6c-1-9 0-19 8-19Z" fill="#524e6b"/><path d="m32 31 4 11 4-11Z" fill="#e2ae4f"/><circle cx="32.500" cy="25" r="1.800" fill="#fff"/><circle cx="39.500" cy="25" r="1.800" fill="#fff"/></g>`,
    );

const squirrel = [0, 1].map((step) =>
    svgPicture(
        64,
        72,
        `<g ${line}><path d="M42 58c14 6 21-4 17-17-3-9-12-10-13-3 5 0 6 7 0 8-6 2-10 7-4 12Z" fill="#c9693a"/><path d="M51 38c5 1 6 9 1 13" stroke="#f0c08c" fill="none" stroke-width="3"/><ellipse cx="22" cy="${
            step ? 62 : 64
        }" rx="6" ry="4.500" fill="#8a4529"/><ellipse cx="38" cy="${
            step ? 64 : 62
        }" rx="6" ry="4.500" fill="#8a4529"/><path d="M30 28c12 0 16 12 15 22-1 9-7 13-15 13s-14-4-15-13c-1-10 3-22 15-22Z" fill="#c9693a"/><ellipse cx="30" cy="51" rx="9" ry="10" fill="#f6dcb5"/><path d="M19 15 17 3l9 6M41 15l2-12-9 6" fill="#c9693a"/><path d="M30 8c10 0 14 7 14 13s-6 11-14 11-14-5-14-11S20 8 30 8Z" fill="#d97f49"/><path d="M30 20c5 0 8 3 7 6s-4 5-7 5-6-2-7-5 2-6 7-6Z" fill="#f6dcb5" stroke="none"/><circle cx="23.500" cy="18" r="2.200" fill="${INK}"/><circle cx="36.500" cy="18" r="2.200" fill="${INK}"/><path d="M28 23h4l-2 2.500Z" fill="${INK}"/><path d="M17 42c-4-5-4-10-1-14M43 42c4-5 4-10 1-14" fill="none" stroke-width="7"/><path d="M17 42c-4-5-4-10-1-14M43 42c4-5 4-10 1-14" fill="none" stroke="#c9693a" stroke-width="4"/></g>`,
    ),
);
const acorn = (size: number) =>
    `<g transform="translate(${size / 2} ${size / 2}) scale(${
        size / 30
    })"><path d="M0-13C7-8 9-1 8 3H-8C-9-1-7-8 0-13Z" fill="#e0a562" ${line}/><path d="M-10 3c0 8 20 8 20 0Z" fill="#7a4a30" ${line}/><path d="M0 9v4" ${line}/></g>`;

/** Garden beds under the rows of the track, a lawn below the fence, and the tunnel. */
function scene(g: CanvasRenderingContext2D, u: number, spec: GameSpec) {
    paintSky(g, ['#59613f', '#515c40', '#46553f', '#3c4a3b']);
    const random = randomFrom(3, 'garden');
    const dots = (
        count: number,
        from: number,
        to: number,
        colors: readonly string[],
        most: number,
    ) => {
        for (let i = 0; i < count; i++) {
            g.fillStyle = random.pick(colors);
            g.beginPath();
            g.ellipse(
                random.next() * WIDTH * u,
                (from + random.next() * (to - from)) * u,
                (0.08 + random.next() * most) * u,
                (0.05 + random.next() * most * 0.5) * u,
                random.next() * 3,
                0,
                7,
            );
            g.fill();
        }
    };
    // Furrows, one for each row of track.
    for (let y = TOP; y < FENCE - 0.6; y += ROW) {
        g.fillStyle = '#6b4f3d';
        g.beginPath();
        g.roundRect(0.25 * u, (y - 0.6) * u, 19.5 * u, 1.2 * u, 0.5 * u);
        g.fill();
        g.fillStyle = '#7d5f48';
        g.fillRect(0.7 * u, (y - 0.42) * u, 18.6 * u, 0.12 * u);
        g.fillStyle = '#574033';
        g.fillRect(0.7 * u, (y + 0.32) * u, 18.6 * u, 0.12 * u);
    }
    dots(150, 1.4, FENCE - 0.8, ['#86694f', '#54402f', '#7b8a52'], 0.09);
    // Mown stripes on the lawn.
    for (let x = 0; x < WIDTH; x += 4) {
        g.fillStyle = '#ffffff0a';
        g.fillRect(x * u, FENCE * u, 2 * u, (HEIGHT - FENCE) * u);
    }
    dots(
        70,
        FENCE + 0.8,
        HEIGHT,
        ['#c9693a', '#d99a4a', '#a8483a', '#6d7d4b', '#6d7d4b'],
        0.17,
    );
    // The picket fence.
    g.fillStyle = '#00000026';
    g.fillRect(0, (FENCE + 0.35) * u, WIDTH * u, 0.3 * u);
    g.fillStyle = '#cdb893';
    g.fillRect(0, (FENCE - 0.2) * u, WIDTH * u, 0.18 * u);
    g.fillRect(0, (FENCE + 0.18) * u, WIDTH * u, 0.18 * u);
    g.fillStyle = '#eadbb8';
    for (let x = 0.2; x < WIDTH; x += 0.8) {
        g.beginPath();
        g.moveTo(x * u, (FENCE + 0.55) * u);
        g.lineTo(x * u, (FENCE - 0.4) * u);
        g.lineTo((x + 0.2) * u, (FENCE - 0.65) * u);
        g.lineTo((x + 0.4) * u, (FENCE - 0.4) * u);
        g.lineTo((x + 0.4) * u, (FENCE + 0.55) * u);
        g.fill();
    }
    // The hill that the trains come out of.
    const at = spec.spawns.find(({ kind }) => kind === 'engine')?.at;
    if (!at) return;
    for (const [wide, color] of [
        [2.3, '#2f3b30'],
        [2, '#66734a'],
        [1.25, '#8b8378'],
        [0.95, '#1d1819'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc((at.x < 10 ? 0 : WIDTH) * u, at.y * u, wide * u, 0, 7);
        g.fill();
    }
}

export const game: GameDefinition = {
    title: 'Freight Line',
    cabinet: {
        panel: '#8fa65a',
        trim: '#20281f',
        marquee: '#ffe9a8',
        buttons: ['#c8452c', '#ffc91f'],
    },
    instructions:
        'Hold and slide anywhere to run. The squirrel throws acorns by itself at whatever is above it. Stop every wagon, and don’t let one touch you. A hit breaks the train in two and spills its cargo: hay blocks the way, honey slows wagons down, and fireworks take their neighbors with them and set hay alight.',
    floor: '#46553f',
    ticksPerSecond: TICKS_PER_SECOND,
    scene,
    pilot,
    sprites: {
        pictures: {
            engine,
            hay: wagon(
                '#4f7a78',
                '<rect x="13" y="12" width="38" height="24" rx="5" fill="#e3b85c"/><path d="M17 18c10-3 20-3 30 0M17 25h30M17 31h30" stroke="#f7dd96" stroke-width="2.200" fill="none"/><path d="M25 12v24M39 12v24" stroke="#a8743a" stroke-width="2.500"/>',
            ),
            rockets: wagon(
                '#a8483a',
                [15, 24, 33]
                    .map(
                        (y) =>
                            `<path d="M14 ${
                                y - 3.5
                            }h26l9 3.500-9 3.500H14Z" fill="#f6dcb5"/><path d="M40 ${
                                y - 3.5
                            }l9 3.500-9 3.500Z" fill="#d9503f"/><path d="M22 ${
                                y - 3.5
                            }v7M30 ${
                                y - 3.5
                            }v7" stroke="#d9503f" stroke-width="2.500"/>`,
                    )
                    .join(''),
            ),
            honey: wagon(
                '#7d6a94',
                [21, 43]
                    .map(
                        (x) =>
                            `<circle cx="${x}" cy="24" r="10.500" fill="#f0b63f"/><circle cx="${x}" cy="24" r="6" fill="#ffdd85"/>`,
                    )
                    .join(''),
            ),
            pumpkin: svgPicture(
                56,
                56,
                `<g ${line}><ellipse cx="28" cy="30" rx="25" ry="22" fill="#d9713a"/><ellipse cx="28" cy="30" rx="16" ry="22" fill="#e88a48"/><ellipse cx="28" cy="30" rx="7" ry="22" fill="#f3a35e"/><path d="M27 12c-1-5 2-8 6-9" stroke="#5f7040" stroke-width="5" fill="none"/><path d="M30 12c6-6 14-4 16 1-6 3-12 3-16-1Z" fill="#7b8a52"/></g>`,
            ),
            bale: svgPicture(56, 56, hay('#f7dd96', '#e3b85c', '#a8743a')),
            burning0: svgPicture(
                56,
                56,
                `${hay(
                    '#ffb45e',
                    '#b5603a',
                    '#6b2f2a',
                )}<path d="M28 4c3 9 15 12 15 24a15 14 0 0 1-30 0c0-6 4-9 7-13 1 4 2 6 4 6 2-6 1-11 4-17Z" fill="#f07a3c"/><path d="M28 20c2 5 8 7 8 13a8 8 0 0 1-16 0c0-5 6-7 8-13Z" fill="#ffe09a"/>`,
            ),
            burning1: svgPicture(
                56,
                56,
                `${hay(
                    '#ffb45e',
                    '#b5603a',
                    '#6b2f2a',
                )}<path d="M25 5c-1 8 5 10 9 16 2-1 3-3 3-6 4 4 6 8 6 13a15 14 0 0 1-30 0c0-10 10-14 12-23Z" fill="#f07a3c"/><path d="M26 21c0 5 9 7 9 13a8 8 0 0 1-15 0c0-6 5-7 6-13Z" fill="#ffe09a"/>`,
            ),
            blast: glowPicture('#ffd98a', 0.85),
            puddle: svgPicture(
                96,
                96,
                '<path d="M48 6c14-3 20 9 30 14s16 20 9 31-7 25-22 31-22-3-34 4S10 76 9 62 3 38 15 27 32 9 48 6Z" fill="#e8a838" opacity=".62"/><path d="M30 26c10-8 22-8 30-3M22 40c1-4 3-7 5-9" stroke="#fff0c0" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7"/>',
            ),
            squirrel0: squirrel[0],
            squirrel1: squirrel[1],
            acorn: svgPicture(30, 30, acorn(30)),
            nuts: svgPicture(
                60,
                60,
                `<circle cx="30" cy="30" r="29" fill="#ffe9b0" opacity=".35"/><g transform="translate(3 14)">${acorn(
                    30,
                )}</g><g transform="translate(27 14)">${acorn(
                    30,
                )}</g><g transform="translate(15 26)">${acorn(30)}</g>`,
            ),
            wasp0: wasp(0),
            wasp1: wasp(4),
            crow0: crow(0),
            crow1: crow(8),
            nutty: glowPicture('#ffe9b0', 0.5),
            bumped: glowPicture('#ff8a72', 0.7),
        },
        kinds: {
            knock: null,
            sight: null,
            pawLeft: null,
            pawRight: null,
            fence: null,
            ground: null,
            puddle: { pictures: ['puddle'], size: 1.1 },
            pumpkin: { pictures: ['pumpkin'], size: 1.1 },
            bale: { pictures: ['bale'], size: 1.1 },
            burning: { pictures: ['burning0', 'burning1'], size: 1.2 },
            engine: { pictures: ['engine'], size: 1.25, heads: true },
            hay: { pictures: ['hay'], size: 1.12, heads: true },
            rockets: { pictures: ['rockets'], size: 1.12, heads: true },
            honey: { pictures: ['honey'], size: 1.12, heads: true },
            blast: { pictures: ['blast'], size: 1.2 },
            crow: { pictures: ['crow0', 'crow1'], every: 4, size: 1.7 },
            wasp: { pictures: ['wasp0', 'wasp1'], every: 1, size: 1.6 },
            acorn: { pictures: ['acorn'], size: 1.7 },
            nuts: { pictures: ['nuts'], size: 1.5 },
            squirrel: {
                pictures: ['squirrel0', 'squirrel1'],
                every: 4,
                size: 1.7,
            },
        },
        statuses: {
            nutty: { pictures: ['nutty'], size: 2 },
            bumped: { pictures: ['bumped'], size: 2 },
        },
    },
    bursts: {
        bursts: {
            chaff: {
                colors: ['#f7dd96', '#e3b85c'],
                count: 10,
                speed: 6,
                seconds: 0.6,
            },
            bang: {
                colors: ['#ffe9b0', '#f07a3c', '#d9503f', '#8fb8b0'],
                count: 26,
                speed: 13,
                ring: 2.6,
                shake: 0.25,
                seconds: 0.7,
            },
            splash: { colors: ['#f0b63f', '#ffdd85'], count: 12, speed: 5 },
            pulp: { colors: ['#f3a35e', '#d9713a'], count: 9, speed: 6 },
            points: {
                colors: ['#ffe9b0', '#f0b63f'],
                count: 10,
                says: '+{score}',
                seconds: 0.9,
            },
            nutty: { colors: ['#ffe9b0'], count: 18, ring: 3, seconds: 0.7 },
            bumped: { colors: ['#ff8a72', '#f6dcb5'], count: 18, shake: 0.5 },
        },
        cues: [
            { on: 'defeat', who: 'hay', burst: 'chaff' },
            { on: 'defeat', who: 'honey', burst: 'splash' },
            { on: 'spawn', who: 'blast', burst: 'bang' },
            { on: 'defeat', who: 'pumpkin', burst: 'pulp' },
            { on: 'defeat', who: 'bale', burst: 'chaff' },
            { on: 'defeat', who: 'wasp', burst: 'points' },
            { on: 'defeat', who: 'crow', burst: 'points' },
            { on: 'status', status: 'nutty', burst: 'nutty' },
            { on: 'status', status: 'bumped', burst: 'bumped' },
        ],
    },
    sound: {
        sounds: {
            // Low and short, so that many in a row don't tire the ear.
            throw: {
                wave: 'sine',
                notes: [150],
                slide: 0.6,
                seconds: 0.04,
                volume: 0.22,
            },
            wood: {
                wave: 'noise',
                notes: [600],
                slide: 0.5,
                seconds: 0.09,
                volume: 0.3,
            },
            bang: {
                wave: 'noise',
                notes: [320],
                slide: 0.25,
                seconds: 0.35,
                volume: 0.5,
            },
            honey: {
                wave: 'sine',
                notes: [262],
                slide: 0.6,
                seconds: 0.16,
                volume: 0.35,
            },
            sting: {
                wave: 'triangle',
                notes: [523, 659],
                seconds: 0.16,
                volume: 0.35,
            },
            nutty: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 0.35,
                volume: 0.4,
            },
            bumped: {
                wave: 'triangle',
                notes: [165, 110],
                slide: 0.7,
                seconds: 0.35,
                volume: 0.55,
            },
            // A steam whistle.
            whistle: {
                wave: 'triangle',
                notes: [587, 494],
                seconds: 0.5,
                volume: 0.25,
            },
            won: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 0.9,
                volume: 0.45,
            },
            lost: { wave: 'sine', notes: [294, 247, 196, 147], seconds: 1.1 },
        },
        cues: [
            { on: 'spawn', who: 'acorn', sound: 'throw' },
            { on: 'spawn', who: 'engine', sound: 'whistle' },
            { on: 'spawn', who: 'blast', sound: 'bang' },
            { on: 'defeat', who: 'hay', sound: 'wood' },
            { on: 'defeat', who: 'honey', sound: 'honey' },
            { on: 'defeat', who: 'wasp', sound: 'sting' },
            { on: 'defeat', who: 'crow', sound: 'sting' },
            { on: 'status', status: 'nutty', sound: 'nutty' },
            { on: 'status', status: 'bumped', sound: 'bumped' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Wagons', of: 'train', color: '#e3b85c' },
        { label: 'Lives', counter: 'lives', color: '#e07a5a', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
