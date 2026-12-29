import { glowPicture } from '../../src/gamespec/scenery';
import type { SoundTable } from '../../src/gamespec/sound';
import type { SpriteTable } from '../../src/gamespec/sprites';
import { svgPicture } from '../../src/gamespec/sprites';

/** K ink, W white. The rest differ from picture to picture. */
const INK = { K: '#1b1626', W: '#ffffff' };
const slime = { ...INK, G: '#36a76e', L: '#8fe3b0', D: '#227a4e' };

/** Four rows of four for the sign on a keg. */
const BULLSEYE = ['.WW.', 'WKKW', 'WKKW', '.WW.'];
const DROP = ['.K..', '.KK.', 'KKKK', '.KK.'];
const STAR = ['W..W', '.WW.', '.WW.', 'W..W'];
const HORSESHOE = ['WW.W', 'W..W', 'W..W', '.WW.'];
const COIN = ['.WW.', 'WYYW', 'WYYW', '.WW.'];
const BUBBLES = ['W...', '..WW', '..WW', 'W...'];
const CROSS = ['K..K', '.KK.', '.KK.', 'K..K'];

/** A keg in another color, with a sign that tells what is in it. */
const keg = (
    R: string,
    L: string,
    D: string,
    Y: string,
    sign: readonly string[],
) => {
    const row = (i: number) => sign[i].replaceAll('.', 'R');
    return {
        pixels: [
            '...KKKKKKKK...',
            '..KRRRRRRRRK..',
            '.KLRRRRRRRRDK.',
            '.KYYYYYYYYYYK.',
            'KLRRRRRRRRRRDK',
            `KLRRR${row(0)}RRRDK`,
            `KLRRR${row(1)}RRRDK`,
            `KLRRR${row(2)}RRRDK`,
            `KLRRR${row(3)}RRRDK`,
            'KLRRRRRRRRRRDK',
            '.KYYYYYYYYYYK.',
            '.KLRRRRRRRRDK.',
            '..KRRRRRRRRK..',
            '...KKKKKKKK...',
        ],
        colors: { ...INK, R, L, D, Y },
    };
};

/** A match in a 40 by 40 picture, with its head in the middle, where the tap is. */
const stick = (color: string) =>
    `<path d="M21 21l13 16" stroke="#15161c" stroke-width="7" stroke-linecap="round"/><path d="M21 21l13 16" stroke="${color}" stroke-width="4" stroke-linecap="round"/>`;
const flame = (high: number) =>
    `<path d="M20 ${
        3 - high
    }q10 11 7 18a7.5 7.5 0 0 1-14 0q-2-6 3-10q1 3 3 3q2-5 1-11z" fill="#ff7a2f" stroke="#15161c" stroke-width="1.5"/><path d="M20 ${
        13 - high
    }q5 6 3 10a4 4 0 0 1-7 0q-1-4 4-10z" fill="#ffe58a"/>`;

/** A hand that points at the top left, `up` a little before it taps. */
const pointing = (up: number) =>
    `<g transform="translate(${up} ${up})" fill="#fff" stroke="#15161c" stroke-width="2" stroke-linejoin="round"><path d="M10 11a3 3 0 0 1 6 0v10l1-1a3 3 0 0 1 5 1a3 3 0 0 1 5 1a3 3 0 0 1 5 2v6q0 7-8 7h-4q-5 0-8-5l-5-8a3 3 0 0 1 4-3l0-1z"/></g>`;

const LINE = 'stroke="#15161c" stroke-width="3" stroke-linejoin="round"';

/** A rocket that stands up, because up is where it flies. */
const rocket = (fire: string) =>
    svgPicture(
        60,
        80,
        `${fire}<path d="M18 46 6 62v10l14-8Zm24 0 12 16v10l-14-8Z" fill="#d9483b" ${LINE}/><path d="M30 4q15 14 15 36v26H15V40Q15 18 30 4Z" fill="#f4f1ea" ${LINE}/><path d="M30 4q10 9 13 21H17Q20 13 30 4Z" fill="#d9483b" ${LINE}/><circle cx="30" cy="40" r="7" fill="#58b7e8" ${LINE}/>`,
    );
/** A duck to keep safe, in its own color or in soot. */
const duck = (coat: string, wing: string, eye: string, more = '') =>
    svgPicture(
        90,
        80,
        `<path d="M8 40q-6-12 2-16 8 12 22 12 8-2 12-6a20 20 0 1 1 32 12q6 28-26 30Q12 74 8 40Z" fill="${coat}" ${LINE}/><path d="M24 48q16-8 28 2-8 14-22 10-6-4-6-12Z" fill="${wing}" ${LINE}/><path d="m76 24 13 5-13 7Z" fill="#f28a2e" ${LINE}/>${eye}${more}`,
    );
const ROUND_EYE =
    '<circle cx="66" cy="22" r="4.500" fill="#15161c"/><circle cx="67.500" cy="20.500" r="1.500" fill="#fff"/>';
const DIZZY =
    '<path d="m61 17 9 9m0-9-9 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>';
/** See-through, so that you can tell what is under it. */
const cloud = (rain: number) =>
    svgPicture(
        100,
        100,
        `<circle cx="50" cy="50" r="49" fill="#bfe0ff" opacity=".2"/><circle cx="50" cy="50" r="48" fill="none" stroke="#d8ecff" stroke-width="1.500" stroke-dasharray="5 5" opacity=".75"/><g stroke="#a5d8ff" stroke-width="2.500" stroke-linecap="round">${[
            [22, 60],
            [36, 72],
            [50, 60],
            [64, 72],
            [78, 60],
            [30, 48],
            [70, 48],
        ]
            .map(([x, y]) => `<path d="M${x} ${y + rain}l-3 8"/>`)
            .join(
                '',
            )}</g><path d="M26 44a12 12 0 0 1 3-23 17 17 0 0 1 31-5 14 14 0 0 1 16 28Z" fill="#f3f8ff" opacity=".82" stroke="#6d8bb0" stroke-width="2"/>`,
    );
/** Water that turns, with a hole in the middle. */
const pool = svgPicture(
    100,
    100,
    `<circle cx="50" cy="50" r="49" fill="#071326" opacity=".35"/><g fill="none" stroke="#a9e4f2" stroke-width="3" stroke-linecap="round" opacity=".6">${[
        0, 120, 240,
    ]
        .map(
            (turn) =>
                `<path transform="rotate(${turn} 50 50)" d="M50 50q4-16 20-14 18 6 14 26"/>`,
        )
        .join('')}</g><circle cx="50" cy="50" r="6" fill="#050d1b"/>`,
);
const rock = svgPicture(
    100,
    100,
    '<path d="M50 3 79 13l18 28-5 31-24 22-33 2L8 76 3 43l18-30Z" fill="#424b5e"/><path d="M50 3 79 13l18 28-11 18-33 9-32-7L3 43l18-30Z" fill="#8490a3"/><path d="M26 17 49 8l25 8 7 13-24 8-29-5Z" fill="#aeb9c8"/><path d="m32 48 12 8m20-8-5 12" stroke="#5c677a" stroke-width="4" stroke-linecap="round"/>',
);
/** A big round bomb with its fuse, for the biggest bang. */
const bomb = svgPicture(
    100,
    100,
    '<path d="M66 20q8-14 22-10" fill="none" stroke="#15161c" stroke-width="9" stroke-linecap="round"/><path d="M66 20q8-14 22-10" fill="none" stroke="#e8c48a" stroke-width="5" stroke-linecap="round"/><rect x="50" y="13" width="26" height="16" rx="4" transform="rotate(28 63 21)" fill="#7d8799" stroke="#15161c" stroke-width="3"/><circle cx="47" cy="57" r="40" fill="#3b4258" stroke="#cdd6ea" stroke-width="3"/><path d="M20 47q5-17 22-21" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/><path d="m50 40 5 12 13 1-10 8 4 13-12-7-11 7 3-13-10-8 13-1Z" fill="#ffc94d"/>',
);
/** What a dive looks like from above. */
const sunk = svgPicture(
    100,
    100,
    '<rect x="22" y="18" width="56" height="64" rx="16" fill="#041022" opacity=".4"/><g fill="none" stroke="#c9f1ff" stroke-width="3.500" opacity=".85"><circle cx="38" cy="38" r="7"/><circle cx="60" cy="50" r="9"/><circle cx="42" cy="66" r="5"/></g>',
);

export const sprites: SpriteTable = {
    pictures: {
        keg: keg('#d9483b', '#ff8069', '#9c2c2c', '#f2c14e', BULLSEYE),
        tar: keg('#776d94', '#aaa2c6', '#4b4364', '#c9a27a', DROP),
        sparkler: keg('#2f8fd0', '#8fd6ff', '#1c5c94', '#ffe58a', STAR),
        magnet: keg('#a04bd0', '#dca2ff', '#692b91', '#ffffff', HORSESHOE),
        gold: keg('#f5b82e', '#fff0a0', '#b97a12', '#fff7cf', COIN),
        mini: keg('#f0803a', '#ffc08a', '#a94c1c', '#ffe7b0', CROSS),
        diver: keg('#2fa79b', '#93ebdc', '#1b685f', '#ffd98a', BUBBLES),
        sunk,
        boomer: bomb,
        rocket: rocket(''),
        missile: rocket(
            '<path d="M20 66h20l-10 14Z" fill="#ffd45e" stroke="#ff7a2f" stroke-width="3"/>',
        ),
        rock,
        pool,
        cloud: cloud(0),
        cloudLow: cloud(6),
        duck: duck('#ffd34d', '#f0b429', ROUND_EYE),
        duckLow: duck(
            '#ffd34d',
            '#f0b429',
            '<path d="M61 22h10" stroke="#15161c" stroke-width="3" stroke-linecap="round"/>',
        ),
        sooty: duck('#4a4652', '#35323c', DIZZY),
        drops: svgPicture(
            60,
            60,
            '<g fill="#bfe6ff" stroke="#2c6fa8" stroke-width="2"><path d="M14 8q7 9 0 14-7-5 0-14Z"/><path d="M46 14q7 9 0 14-7-5 0-14Z"/></g>',
        ),
        slime: {
            pixels: [
                '................',
                '.....KKKKKK.....',
                '...KKGGGGGGKK...',
                '..KGLLGGGGGGGK..',
                '.KGLLGGGGGGGGGK.',
                '.KGLGGGGGGGGGGK.',
                'KGGGGWWGGGWWGGGK',
                'KGGGGWKGGGWKGGGK',
                'KGGGGWKGGGWKGGGK',
                'KGGGGGGGGGGGGGGK',
                'KGGGGGGKKKGGGGGK',
                'KDGGGGGGGGGGGGDK',
                '.KDDGGGGGGGGDDK.',
                '..KKKKKKKKKKKK..',
            ],
            colors: slime,
        },
        slimeLow: {
            pixels: [
                '................',
                '................',
                '................',
                '....KKKKKKKK....',
                '..KKGGGGGGGGKK..',
                '.KGLLGGGGGGGGGK.',
                'KGLLGGGGGGGGGGGK',
                'KGGGGWWGGGWWGGGK',
                'KGGGGWKGGGWKGGGK',
                'KGGGGWKGGGWKGGGK',
                'KGGGGGGGGGGGGGGK',
                'KDGGGGGKKKGGGGDK',
                'KDDGGGGGGGGGGDDK',
                '.KKKKKKKKKKKKKK.',
            ],
            colors: slime,
        },
        slimelet: {
            pixels: [
                '..KKKKKK..',
                '.KLGGGGGK.',
                'KLGGGGGGGK',
                'KGGWKGWKGK',
                'KGGWKGWKGK',
                'KGGGGGGGGK',
                'KGGGKKGGGK',
                'KDGGGGGGDK',
                '.KKKKKKKK.',
            ],
            colors: { ...slime, G: '#7ddc9f', L: '#d3ffe2', D: '#4fae76' },
        },
        blast: {
            pixels: [
                '.....O....O.....',
                '..O..OO..OO..O..',
                '...OOYOOOOYOO...',
                '...OYYYYYYYYO...',
                '.OOYYYWWWWYYYOO.',
                '..OYYWWWWWWYYO..',
                '..OYWWWWWWWWYO..',
                'OOYYWWWWWWWWYYOO',
                '..OYWWWWWWWWYO..',
                '..OYYWWWWWWYYO..',
                '.OOYYYWWWWYYYOO.',
                '...OYYYYYYYYO...',
                '...OOYOOOOYOO...',
                '..O..OO..OO..O..',
                '.....O....O.....',
            ],
            colors: { W: '#fffbe0', Y: '#ffd45e', O: '#ff7a2f' },
        },
        ember: glowPicture('#ff9a3c', 0.85),
        tarfire: glowPicture('#ff5a36', 0.9),
        pop: glowPicture('#9dffc4', 0.9),
        spark: { circle: '#fff3b0' },
        smoke: glowPicture('#c9d3dc', 0.7),
        match: svgPicture(40, 40, stick('#e8c48a') + flame(0)),
        matchHigh: svgPicture(40, 40, stick('#e8c48a') + flame(2)),
        matches: svgPicture(
            40,
            40,
            `<g transform="translate(-11 2)">${stick(
                '#e8c48a',
            )}<circle cx="20" cy="19" r="4.500" fill="#d9483b" stroke="#15161c" stroke-width="1.500"/></g>${stick(
                '#e8c48a',
            )}${flame(0)}`,
        ),
        burnt: svgPicture(
            40,
            40,
            `${stick(
                '#8a7458',
            )}<path d="M20 20l3 4" stroke="#15161c" stroke-width="6" stroke-linecap="round"/><path d="M19 15q-4-4 0-7t0-7" fill="none" stroke="#dfe6ec" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,
        ),
        hand: svgPicture(40, 40, pointing(3)),
        handDown: svgPicture(
            40,
            40,
            `<circle cx="13" cy="10" r="8" fill="none" stroke="#ffe07a" stroke-width="2.5"/>${pointing(
                0,
            )}`,
        ),
        pull: {
            ring: '#dca2ffcc',
            width: 0.14,
            rings: 3,
            arcs: 4,
            turns: 14,
        },
    },
    kinds: {
        pool: 'pool',
        pull: 'pull',
        sunk: { pictures: ['sunk'], size: 1.2 },
        rock: { pictures: ['rock'], size: 1.05 },
        boom: { pictures: ['blast', 'ember'], every: 2, size: 1.1 },
        star: { pictures: ['blast', 'pop'], every: 2, size: 1.1 },
        pop: { pictures: ['blast', 'ember'], every: 2, size: 1.1 },
        blaze: { pictures: ['tarfire', 'ember'], every: 2, size: 1.15 },
        fire: { pictures: ['blast', 'ember'], every: 2, size: 1.1 },
        puff: { pictures: ['pop', 'ember'], every: 2, size: 1.15 },
        keg: { pictures: ['keg'], size: 1.2 },
        tar: { pictures: ['tar'], size: 1.2 },
        magnet: { pictures: ['magnet'], size: 1.2 },
        mini: { pictures: ['mini'], size: 1.25 },
        boomer: { pictures: ['boomer'], size: 1.1 },
        gold: { pictures: ['gold'], size: 1.2, glow: '#ffe07a' },
        diver: { pictures: ['diver'], size: 1.2 },
        rocket: { pictures: ['rocket'], size: 1.7 },
        sparkler: { pictures: ['sparkler'], size: 1.2 },
        slime: { pictures: ['slime', 'slimeLow'], every: 4, faces: 'left' },
        hop: { pictures: ['slimelet'], size: 1.3, faces: 'left' },
        slimelet: { pictures: ['slimelet'], size: 1.2, faces: 'left' },
        spark: 'spark',
        missile: { pictures: ['missile'], size: 2.5 },
        duck: {
            pictures: ['duck', 'duck', 'duck', 'duck', 'duckLow'],
            every: 8,
            size: 1.3,
            faces: 'right',
        },
        sooty: { pictures: ['sooty'], size: 1.3 },
        cloud: { pictures: ['cloud', 'cloudLow'], every: 4 },
        hand: { pictures: ['hand', 'handDown'], every: 5, size: 1.1 },
        smoke: 'smoke',
        burnt: { pictures: ['burnt'], size: 18 },
        match: { pictures: ['match', 'matchHigh'], every: 2, size: 20 },
        matches: { pictures: ['matches'], size: 20 },
    },
    statuses: { wet: 'drops' },
};

export const sound: SoundTable = {
    sounds: {
        boom: [
            {
                wave: 'noise',
                notes: [1800],
                slide: 0.08,
                seconds: 0.55,
                volume: 0.45,
            },
            {
                wave: 'sine',
                notes: [140],
                slide: 0.25,
                seconds: 0.5,
                volume: 0.5,
            },
        ],
        bigBoom: [
            {
                wave: 'noise',
                notes: [1100],
                slide: 0.06,
                seconds: 0.9,
                volume: 0.5,
            },
            {
                wave: 'sine',
                notes: [90],
                slide: 0.25,
                seconds: 0.8,
                volume: 0.6,
            },
        ],
        pop: {
            wave: 'noise',
            notes: [3000],
            slide: 0.15,
            seconds: 0.15,
            volume: 0.35,
        },
        whoosh: {
            wave: 'noise',
            notes: [700],
            slide: 5,
            seconds: 0.6,
            volume: 0.3,
        },
        quack: {
            wave: 'sawtooth',
            notes: [420, 330],
            slide: 0.75,
            seconds: 0.4,
            volume: 0.35,
        },
        gold: {
            wave: 'triangle',
            notes: [1047, 1568],
            seconds: 0.3,
            volume: 0.45,
        },
        splat: {
            wave: 'triangle',
            notes: [520],
            slide: 0.25,
            seconds: 0.22,
            volume: 0.5,
        },
        pfft: {
            wave: 'noise',
            notes: [900],
            slide: 0.3,
            seconds: 0.18,
            volume: 0.35,
        },
        fizz: {
            wave: 'noise',
            notes: [5000],
            slide: 0.4,
            seconds: 0.3,
            volume: 0.2,
        },
        pull: {
            wave: 'sine',
            notes: [120],
            slide: 3,
            seconds: 0.4,
            volume: 0.4,
        },
        enough: {
            wave: 'triangle',
            notes: [784, 988, 1319],
            seconds: 0.4,
            volume: 0.5,
        },
        win: {
            wave: 'square',
            notes: [523, 659, 784, 1047],
            seconds: 0.7,
            volume: 0.25,
        },
        lose: {
            wave: 'triangle',
            notes: [392, 330, 262],
            slide: 0.9,
            seconds: 0.8,
            volume: 0.5,
        },
    },
    cues: [
        { on: 'spawn', who: 'fire', sound: 'boom' },
        { on: 'spawn', who: 'blaze', sound: 'boom' },
        { on: 'defeat', who: 'sparkler', sound: 'fizz' },
        { on: 'spawn', who: 'smoke', sound: 'pfft' },
        { on: 'spawn', who: 'pull', sound: 'pull' },
        { on: 'spawn', who: 'boom', sound: 'bigBoom' },
        { on: 'spawn', who: 'star', sound: 'boom' },
        { on: 'spawn', who: 'pop', sound: 'pop' },
        { on: 'spawn', who: 'missile', sound: 'whoosh' },
        { on: 'spawn', who: 'sooty', sound: 'quack' },
        { on: 'defeat', who: 'gold', sound: 'gold' },
        { on: 'defeat', who: 'slime', sound: 'splat' },
        { on: 'defeat', who: 'slimelet', sound: 'splat' },
        { on: 'state', state: 'enough', sound: 'enough' },
        { on: 'won', sound: 'win' },
        { on: 'lost', sound: 'lose' },
    ],
};
