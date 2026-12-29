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

export const sprites: SpriteTable = {
    pictures: {
        keg: keg('#d9483b', '#ff8069', '#9c2c2c', '#f2c14e', BULLSEYE),
        tar: keg('#5b5470', '#8d86a6', '#37314a', '#c9a27a', DROP),
        sparkler: keg('#2f8fd0', '#8fd6ff', '#1c5c94', '#ffe58a', STAR),
        magnet: keg('#a04bd0', '#dca2ff', '#692b91', '#ffffff', HORSESHOE),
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
        pull: 'pull',
        blaze: { pictures: ['tarfire', 'ember'], every: 2, size: 1.15 },
        fire: { pictures: ['blast', 'ember'], every: 2, size: 1.1 },
        puff: { pictures: ['pop', 'ember'], every: 2, size: 1.15 },
        keg: { pictures: ['keg'], size: 1.2 },
        tar: { pictures: ['tar'], size: 1.2 },
        magnet: { pictures: ['magnet'], size: 1.2 },
        sparkler: { pictures: ['sparkler'], size: 1.2 },
        slime: { pictures: ['slime', 'slimeLow'], every: 4, faces: 'left' },
        hop: { pictures: ['slimelet'], size: 1.3, faces: 'left' },
        slimelet: { pictures: ['slimelet'], size: 1.2, faces: 'left' },
        spark: 'spark',
        hand: { pictures: ['hand', 'handDown'], every: 5, size: 1.1 },
        smoke: 'smoke',
        burnt: { pictures: ['burnt'], size: 18 },
        match: { pictures: ['match', 'matchHigh'], every: 2, size: 20 },
    },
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
        { on: 'defeat', who: 'slime', sound: 'splat' },
        { on: 'defeat', who: 'slimelet', sound: 'splat' },
        { on: 'state', state: 'enough', sound: 'enough' },
        { on: 'won', sound: 'win' },
        { on: 'lost', sound: 'lose' },
    ],
};
