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

const lamb = (wool: string, shade: string, legs: string, horns = '') =>
    svgPicture(
        32,
        26,
        `<path d="${legs}" stroke="#3a2c3f" stroke-width="3" stroke-linecap="round"/><path d="M6 18c-5-2-4-9 1-9 0-5 7-7 10-4 4-3 9 0 9 4 4 1 4 8-1 9-2 4-7 4-9 2-3 3-9 2-10-2Z" fill="${wool}"/><path d="M6 18c4 2 14 2 20-2 0 1-1 2-1 2-2 4-7 4-9 2-3 3-9 2-10-2Z" fill="${shade}"/><path d="M23 7c4-1 8 2 8 6 0 3-3 5-6 4s-4-8-2-10Z" fill="#3a2c3f"/><circle cx="27" cy="11" r="1.300" fill="#fff"/>${horns}`,
    );
const STAND = 'M10 19v5m5-5v5m5-5v5';
const KICK = 'M10 19 6 23m9-4-1 5m6-5 5 4';

const saucer = (lamps: readonly string[], inside = '') =>
    svgPicture(
        48,
        30,
        `<path d="M14 14C14 1 34 1 34 14Z" fill="#ffd9c2" opacity=".75"/>${inside}<path d="M1 18c0-4 10-7 23-7s23 3 23 7-10 7-23 7S1 22 1 18Z" fill="#f0705a"/><path d="M1 18c4 4 40 4 46 0 0 4-10 7-23 7S1 22 1 18Z" fill="#b8435a"/><path d="M15 24h18l-4 4H19Z" fill="#7d2f55"/>${lamps
            .map(
                (color, i) =>
                    `<circle cx="${
                        9 + i * 10
                    }" cy="17.500" r="2" fill="${color}"/>`,
            )
            .join('')}`,
    );
const ONE = ['#ffe08a', '#fff6d8', '#ffe08a', '#fff6d8'];
const TWO = ['#fff6d8', '#ffe08a', '#fff6d8', '#ffe08a'];
const CAUGHT =
    '<circle cx="23" cy="10" r="4.500" fill="#fff"/><circle cx="26.500" cy="9" r="2.200" fill="#3a2c3f"/>';

export const game: GameDefinition = {
    title: 'Lambs Away',
    cabinet: {
        panel: '#5fb39a',
        trim: '#10262f',
        marquee: '#fff3cf',
        buttons: ['#d9534a', '#ffc91f'],
    },
    instructions:
        'Hold and slide to fly around a little round world. Near a saucer or a ram, you shoot the way you face. Saucers beam up your flock, and the beam bends your shots too. Shoot a saucer with a lamb inside, catch the lamb and set it down on the grass. If one gets away, an angry ram comes back.',
    floor: '#0d1f28',
    ticksPerSecond: TICKS_PER_SECOND,
    view: {
        width: 30,
        height: 42,
        follows: 'ship',
        closest: 1.35,
        within: 11,
        ahead: 0.6,
    },
    scene(g, u) {
        paintSky(g, ['#12303f', '#21595c', '#6fa27c', '#f0dc94']);
        g.fillStyle = '#fff3c4';
        g.beginPath();
        g.arc(8 * u, 12 * u, 1.9 * u, 0, Math.PI * 2);
        g.fill();
    },
    layers: [
        weather({
            depth: 0.06,
            color: '#fff6d8a0',
            count: 36,
            size: 0.13,
            speed: { x: 0, y: 0 },
        }),
        ridge({ depth: 0.12, color: '#5f9a7c', top: 27, high: 2, wide: 21 }),
        ridge({ depth: 0.3, color: '#3f7a6b', top: 30, high: 1.8, wide: 27 }),
        ridge({ depth: 0.55, color: '#28585a', top: 32, high: 1.4, wide: 24 }),
    ],
    land: {
        of: land,
        colors: ['#8fb859', '#4f8a56', '#2b5a50'],
        line: '#d9e58a',
    },
    pilot,
    exhaust: {
        styles: {
            puff: {
                colors: ['#fff6d8', '#ffd08a', '#f0705a90'],
                size: 0.2,
                weight: 1,
            },
        },
        spray: {
            style: 'puff',
            spread: 0.2,
            speed: 9,
            count: 90,
            seconds: 0.6,
        },
    },
    radar: {
        height: 3.4,
        line: '#ffffff70',
        dots: {
            lamb: '#ffffff',
            saucer: '#ff8a70',
            laden: '#ff4a4a',
            ram: '#ff4a4a',
            ship: '#ffe08a',
        },
    },
    sprites: {
        pictures: {
            ship: svgPicture(
                56,
                30,
                '<path d="M8 6h7l9 9H9Z" fill="#2f7f86"/><path d="M5 17c4-6 14-8 26-8 12 0 20 4 24 9-6 5-16 7-27 7S8 22 5 17Z" fill="#fff1d0"/><path d="M5 17c10 4 40 5 50 1-6 5-16 7-27 7S8 22 5 17Z" fill="#e0b98a"/><path d="M30 10c8 0 14 2 17 6-6 2-13 2-18 0-1-2 0-5 1-6Z" fill="#2f7f86"/><path d="M34 11.500c4 0 7 1 9 2.500" stroke="#fff" stroke-width="1.500" fill="none"/><path d="M16 20h16l-7 7H12Z" fill="#f0705a"/>',
            ),
            bolt: svgPicture(
                30,
                8,
                '<rect width="30" height="8" rx="4" fill="#fff3a8" opacity=".6"/><rect x="5" y="2" width="22" height="4" rx="2" fill="#fff"/>',
            ),
            lamb: lamb('#ffffff', '#d5dfd2', STAND),
            kick: lamb('#ffffff', '#d5dfd2', KICK),
            ram1: lamb(
                '#ff9a7a',
                '#d9584f',
                KICK,
                '<path d="M24 7c-3-5 4-7 5-3m-1 3c2-5 6-1 3 2" stroke="#ffe08a" stroke-width="2.500" fill="none"/>',
            ),
            ram2: lamb(
                '#ff9a7a',
                '#d9584f',
                STAND,
                '<path d="M24 7c-3-5 4-7 5-3m-1 3c2-5 6-1 3 2" stroke="#ffe08a" stroke-width="2.500" fill="none"/>',
            ),
            saucer1: saucer(ONE),
            saucer2: saucer(TWO),
            laden1: saucer(ONE, CAUGHT),
            laden2: saucer(TWO, CAUGHT),
            beam: svgPicture(
                40,
                40,
                '<linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></linearGradient><path d="M17 20h6l14 20H3Z" fill="url(#g)"/>',
            ),
            jolt: glowPicture('#ff5d4a', 0.9),
        },
        kinds: {
            ground: null,
            knock: null,
            sky: null,
            // Drawn small, because large see-through pictures are slow.
            beam: { pictures: ['beam'], size: 0.62 },
            lamb: { pictures: ['lamb'], size: 1.2 },
            towed: { pictures: ['kick', 'lamb'], every: 6, size: 1.3 },
            ram: {
                pictures: ['ram1', 'ram2'],
                every: 4,
                size: 1.4,
                faces: 'right',
            },
            saucer: { pictures: ['saucer1', 'saucer2'], every: 8, size: 1.3 },
            laden: { pictures: ['laden1', 'laden2'], every: 4, size: 1.3 },
            bolt: { pictures: ['bolt'], size: 2.4 },
            ship: {
                pictures: ['ship'],
                size: 1.6,
                faces: 'right',
                leans: 0.4,
            },
        },
        statuses: { jolted: { pictures: ['jolt'], size: 2.4 } },
    },
    bursts: {
        bursts: {
            catch: {
                colors: ['#ffffff', '#ffe08a'],
                count: 9,
                speed: 5,
                ring: 1.8,
            },
            safe: { colors: ['#ffe08a'], says: 'Safe!', seconds: 1 },
            pop: {
                colors: ['#f0705a', '#ffe08a', '#fff6d8', '#7d2f55'],
                count: 26,
                speed: 11,
                falls: 14,
                seconds: 0.9,
                shake: 0.2,
            },
            wool: {
                colors: ['#ffffff', '#d5dfd2'],
                count: 18,
                speed: 5,
                falls: 4,
                seconds: 1.2,
            },
            jolt: {
                colors: ['#f0705a', '#fff'],
                count: 14,
                speed: 9,
                shake: 0.5,
            },
        },
        cues: [
            { on: 'spawn', who: 'towed', burst: 'catch' },
            { on: 'remove', who: 'towed', burst: 'safe' },
            { on: 'defeat', who: 'raider', burst: 'pop' },
            { on: 'defeat', who: 'lamb', burst: 'wool' },
            { on: 'status', status: 'jolted', burst: 'jolt' },
        ],
    },
    sound: {
        sounds: {
            // The crack and the thump of a small machine gun.
            bolt: [
                {
                    wave: 'noise',
                    notes: [650],
                    slide: 0.4,
                    seconds: 0.035,
                    volume: 0.16,
                },
                {
                    wave: 'triangle',
                    notes: [120],
                    slide: 0.5,
                    seconds: 0.045,
                    volume: 0.3,
                },
            ],
            catch: { wave: 'triangle', notes: [523, 784], seconds: 0.18 },
            safe: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.3 },
            pop: {
                wave: 'noise',
                notes: [600],
                slide: 0.3,
                seconds: 0.35,
                volume: 0.4,
            },
            taken: { wave: 'sine', notes: [300], slide: 2.2, seconds: 0.5 },
            jolt: {
                wave: 'noise',
                notes: [300],
                slide: 0.4,
                seconds: 0.25,
                volume: 0.5,
            },
            won: {
                wave: 'triangle',
                notes: [392, 523, 659, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [330, 247, 185], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'bolt', sound: 'bolt' },
            { on: 'spawn', who: 'towed', sound: 'catch' },
            { on: 'remove', who: 'towed', sound: 'safe' },
            { on: 'defeat', who: 'raider', sound: 'pop' },
            { on: 'spawn', who: 'laden', sound: 'taken' },
            { on: 'status', status: 'jolted', sound: 'jolt' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Flock', counter: 'flock', color: '#ffffff', low: 2 },
        { label: 'Hull', counter: 'hull', color: '#ff8a70', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
