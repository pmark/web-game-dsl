/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import {
    glowPicture,
    paintSky,
    ridge,
    weather,
} from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { TICKS_PER_SECOND, land, levels, pilot } from './spec';

/** The copter, with its rotor `wide` across to make it spin. */
const copter = (wide: number) =>
    svgPicture(
        64,
        40,
        `<path d="M10 20 34 17v8L12 23Z" fill="#c9472f"/><path d="M4 12h6l4 11H9Z" fill="#a83a2b"/><circle cx="8" cy="15" r="5.500" fill="#ffffff70"/><path d="M27 14c5-4 17-4 23 1 5 4 7 9 5 13-2 3-6 4-10 4H34c-7 0-11-4-11-9 0-4 1-7 4-9Z" fill="#e8593a"/><path d="M23 24c8 3 24 4 32.500 2-1 4-6 6-10.500 6H34c-6 0-10-3-11-8Z" fill="#b8402c"/><path d="M42 14c5 0 11 5 12 11-5 1-10 1-13 0-2-4-2-8 1-11Z" fill="#cfeef5"/><path d="M44 16c3 0 6 3 7 6" stroke="#fff" stroke-width="1.600" fill="none"/><rect x="28" y="17" width="8" height="7" rx="2" fill="#ffd98a"/><path d="M29 38h26M34 32l-2 6m18-6 2 6" stroke="#4a3a4a" stroke-width="2" stroke-linecap="round"/><path d="M40 12V6" stroke="#4a3a4a" stroke-width="3"/><ellipse cx="40" cy="5.500" rx="${wide}" ry="1.500" fill="#4a3a4a" opacity=".75"/>`,
    );

const hiker = (coat: string, arms: string) =>
    svgPicture(
        18,
        24,
        `<path d="${arms}" stroke="${coat}" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M6 18v5m6-5v5" stroke="#3b3550" stroke-width="3" stroke-linecap="round"/><rect x="4" y="9" width="10" height="11" rx="4" fill="${coat}"/><circle cx="9" cy="6" r="4" fill="#f3c9a5"/><path d="M4.500 5c0-6 9-6 9 0Z" fill="#ffd05c"/><circle cx="9" cy="1" r="1.300" fill="#fff"/>`,
    );
const UP = 'M5 12 2 6m11 6 3-6';
const DOWN = 'M5 12 2 16m11-4 3 4';

const yeti = (arms: string) =>
    svgPicture(
        40,
        40,
        `<path d="${arms}" stroke="#a9c6e0" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M20 3c9 0 13 7 13 16 0 11-2 20-13 20S7 30 7 19C7 10 11 3 20 3Z" fill="#c3daee"/><path d="M7 26c4 5 22 5 26 0-1 8-4 13-13 13S8 34 7 26Z" fill="#a9c6e0"/><ellipse cx="20" cy="15" rx="9" ry="7.500" fill="#5b7fb0"/><circle cx="16.500" cy="13.500" r="2.300" fill="#fff"/><circle cx="23.500" cy="13.500" r="2.300" fill="#fff"/><circle cx="16.500" cy="13" r="1.100" fill="#1b2440"/><circle cx="23.500" cy="13" r="1.100" fill="#1b2440"/><path d="M16 18.500h8l-1.500 2-1.500-2-1 2-1-2-1.500 2Z" fill="#fff"/>`,
    );

export const game: GameDefinition = {
    title: 'Yeti Airlift',
    cabinet: {
        panel: '#5a93bd',
        trim: '#16304a',
        marquee: '#f2fbff',
        buttons: ['#e0482e', '#ffc91f'],
    },
    instructions:
        'Hold and slide to fly. Come down gently beside hikers and they climb in, until four are aboard. Take them to the lodge before the storm. Your rotor blows down: hover over a yeti to drop its own snowballs on it, or over a snowman to free who is inside.',
    floor: '#5c7690',
    ticksPerSecond: TICKS_PER_SECOND,
    view: {
        width: 28,
        height: 42,
        follows: 'copter',
        closest: 1.7,
        within: 13,
    },
    fades: { counter: 'calm', from: 40 },
    scene(g) {
        paintSky(g, ['#1f4668', '#3f7f97', '#9cc3bd', '#f6d8b8']);
    },
    layers: [
        ridge({
            depth: 0.1,
            color: '#8fb7bf',
            top: 23,
            high: 3.4,
            wide: 22,
            sharp: true,
        }),
        ridge({
            depth: 0.26,
            color: '#5f93a8',
            top: 26,
            high: 3,
            wide: 27,
            sharp: true,
        }),
        weather({
            depth: 0.4,
            color: '#ffffff80',
            count: 20,
            size: 0.16,
            speed: { x: -1.2, y: 2.4 },
        }),
        ridge({ depth: 0.5, color: '#3d6f8a', top: 29, high: 1.8, wide: 30 }),
        weather({
            depth: 0.8,
            color: '#ffffffd0',
            count: 12,
            size: 0.24,
            speed: { x: -2.4, y: 4.4 },
        }),
    ],
    land: {
        of: land,
        colors: ['#eef5fb', '#bcd6e8', '#7fa9c6'],
        line: '#ffffff',
    },
    pilot,
    exhaust: {
        styles: {
            snow: {
                colors: ['#ffffffc0', '#e4f1fa90', '#cfe3f060'],
                size: 0.2,
                weight: 0.3,
            },
        },
        spray: { style: 'snow', spread: 0.5, speed: 9, count: 40, seconds: 1 },
    },
    radar: {
        height: 3.4,
        line: '#ffffff80',
        dots: {
            lodge: '#ffd98a',
            yeti: '#9fd8ff',
            snowman: '#ffffff',
            waiting: '#ffb45e',
            walker: '#ffb45e',
            copter: '#ff4a2e',
        },
    },
    sprites: {
        pictures: {
            copter1: copter(21),
            copter2: copter(9),
            wave1: hiker('#8a4f9e', UP),
            wave2: hiker('#8a4f9e', DOWN),
            walk1: hiker('#8a4f9e', 'M5 12 3 17m10-5 4 1'),
            walk2: hiker('#8a4f9e', 'M5 12 1 13m12-1 2 5'),
            yeti1: yeti('M9 20 3 9m28 11 6-11'),
            yeti2: yeti('M9 20 3 30m28-10 6 9'),
            snowman: svgPicture(
                26,
                32,
                '<circle cx="13" cy="22" r="10" fill="#f4f9fd"/><path d="M23 22a10 10 0 0 1-19 4c7 3 14 1 16-11 2 2 3 4 3 7Z" fill="#c3daee"/><circle cx="13" cy="9" r="6.500" fill="#f4f9fd"/><path d="M8 6c0-6 10-6 10 0Z" fill="#ffd05c"/><circle cx="11" cy="9" r="1" fill="#1b2440"/><circle cx="15" cy="9" r="1" fill="#1b2440"/><path d="M4 18-1 13m23 5 5-5" stroke="#8a4f9e" stroke-width="2.500" stroke-linecap="round"/>',
            ),
            mound: svgPicture(
                44,
                30,
                '<path d="M1 30C4 12 12 5 22 5s18 7 21 25Z" fill="#f4f9fd"/><path d="M43 30c-2-11-5-18-10-22 2 12-8 19-31 17l-1 5Z" fill="#c3daee"/><path d="M11 8 8 0m24 8 4-8" stroke="#a9c6e0" stroke-width="6" stroke-linecap="round"/><circle cx="17" cy="17" r="2" fill="#1b2440"/><circle cx="27" cy="17" r="2" fill="#1b2440"/>',
            ),
            ball: svgPicture(
                20,
                20,
                '<circle cx="10" cy="10" r="9.500" fill="#fff"/><path d="M19.500 10A9.500 9.500 0 0 1 2 15c8 3 15-1 14-12 2 2 3.500 4 3.500 7Z" fill="#9dbdd8"/>',
            ),
            lodge: svgPicture(
                64,
                48,
                '<path d="M10 48V26h44v22Z" fill="#9a5a45"/><path d="M10 32h44M10 38h44M10 44h44" stroke="#7d4538" stroke-width="1.500"/><path d="M4 29 32 7l28 22-4 3L32 13 8 32Z" fill="#fff"/><path d="M8 30 32 11l24 19Z" fill="#7d4538"/><path d="M27 48V35h10v13Z" fill="#4d2c33"/><path d="M14 34h8v7h-8Zm28 0h8v7h-8ZM29 20h6v6h-6Z" fill="#ffd98a"/><path d="M46 17V7h6v14Z" fill="#7d4538"/><path d="M45 5h8v3h-8Z" fill="#fff"/>',
            ),
            jolt: glowPicture('#ff5d4a', 0.9),
            draft: glowPicture('#ffffff', 0.22),
        },
        kinds: {
            ground: null,
            knock: null,
            rider: null,
            draft: 'draft',
            lodge: { pictures: ['lodge'], size: 1.05 },
            waiting: { pictures: ['wave1', 'wave2'], every: 9, size: 1.3 },
            walker: { pictures: ['walk1', 'walk2'], every: 5, size: 1.3 },
            snowman: { pictures: ['snowman'], size: 1.25 },
            yeti: { pictures: ['yeti1', 'yeti2'], every: 14, size: 1.25 },
            buried: { pictures: ['mound'], size: 1.3 },
            snowball: { pictures: ['ball'], size: 1.3 },
            slush: { pictures: ['ball'], size: 1.3 },
            copter: {
                pictures: ['copter1', 'copter2'],
                every: 2,
                size: 2,
                faces: 'right',
                leans: 0.9,
            },
        },
        statuses: { jolted: { pictures: ['jolt'], size: 2.4 } },
    },
    bursts: {
        bursts: {
            aboard: {
                colors: ['#ffd98a', '#8a4f9e'],
                count: 9,
                speed: 5,
                ring: 1.8,
            },
            points: { colors: ['#ffd98a'], says: '+{score}', seconds: 1.1 },
            jolt: {
                colors: ['#ff8a5c', '#fff'],
                count: 14,
                speed: 9,
                shake: 0.5,
            },
            flump: {
                colors: ['#ffffff', '#c3daee', '#9dbdd8'],
                count: 26,
                speed: 9,
                falls: 16,
                seconds: 0.9,
                shake: 0.15,
            },
        },
        cues: [
            { on: 'spawn', who: 'rider', burst: 'aboard' },
            { on: 'status', status: 'jolted', burst: 'jolt' },
            { on: 'spawn', who: 'buried', burst: 'flump' },
            { on: 'defeat', who: 'snowman', burst: 'flump' },
            { on: 'counter', counter: 'home', at: 'lodge', burst: 'points' },
        ],
    },
    sound: {
        sounds: {
            aboard: { wave: 'triangle', notes: [440, 587], seconds: 0.18 },
            home: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.3 },
            jolt: {
                wave: 'noise',
                notes: [300],
                slide: 0.4,
                seconds: 0.25,
                volume: 0.5,
            },
            throw: {
                wave: 'sine',
                notes: [260],
                slide: 1.6,
                seconds: 0.12,
                volume: 0.2,
            },
            flump: {
                wave: 'noise',
                notes: [420],
                slide: 0.3,
                seconds: 0.4,
                volume: 0.4,
            },
            won: {
                wave: 'triangle',
                notes: [392, 523, 659, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [330, 247, 185], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'rider', sound: 'aboard' },
            { on: 'counter', counter: 'home', sound: 'home' },
            { on: 'status', status: 'jolted', sound: 'jolt' },
            { on: 'spawn', who: 'snowball', sound: 'throw' },
            { on: 'spawn', who: 'buried', sound: 'flump' },
            { on: 'defeat', who: 'snowman', sound: 'flump' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Aboard', counter: 'aboard', color: '#c79ad6' },
        { label: 'Storm', counter: 'calm', color: '#ffd98a', low: 12 },
        { label: 'Hull', counter: 'hull', color: '#ff8a5c', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
