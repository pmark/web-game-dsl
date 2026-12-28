/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { glowPicture, paintSky, ripples } from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { TICKS_PER_SECOND, levels, pilot } from './spec';

/** Ice from above, on its own shadow under the water. */
const ice = (outline: string, facets: string) =>
    svgPicture(
        60,
        60,
        `<path d="${outline}" transform="translate(2.500 4)" fill="#0b2b45" opacity=".55"/><path d="${outline}" fill="#7fc6cf"/><path d="${outline}" transform="translate(30 28) scale(.88) translate(-30 -30)" fill="#e2f6f1"/>${facets}`,
    );
const BERG = 'M18 4 41 3 55 17 57 38 43 55 22 57 5 42 3 21Z';
const NEST = 'M23 3 45 7 57 25 52 46 34 57 12 52 3 33 8 13Z';
const facets =
    '<path d="m18 9 14 15 20-6-12-12Z" fill="#fff"/><path d="m32 24 20-6 1 19-14 5Z" fill="#c4e8e6"/><path d="m32 24 7 18-17 11-14-13Z" fill="#f4e4ea"/>';

/** A whirlpool. It turns by taking turns. */
const eye = (turn: number) =>
    svgPicture(
        60,
        60,
        `<radialGradient id="p"><stop offset=".25" stop-color="#04142a" stop-opacity=".9"/><stop offset="1" stop-color="#0d3352" stop-opacity="0"/></radialGradient><circle cx="30" cy="30" r="30" fill="url(#p)"/><g transform="translate(30 30) rotate(${turn}) scale(.6) translate(-30 -30)" fill="none" stroke-linecap="round"><circle cx="30" cy="30" r="10" fill="#071a30"/>${[
            0, 120, 240,
        ]
            .map(
                (a) =>
                    `<path transform="rotate(${a} 30 30)" d="M30 20c9 0 13 8 10 15-4 9-18 10-24 0" stroke="#a9e6e0" stroke-width="2.200" opacity=".75"/><path transform="rotate(${a} 30 30)" d="M30 9c15 0 23 13 19 25" stroke="#6fc3c8" stroke-width="1.800" opacity=".5"/>`,
            )
            .join('')}</g>`,
    );
const TURNS = [0, 15, 30, 45, 60, 75, 90, 105];

export const game: GameDefinition = {
    title: 'Polar Eddy',
    cabinet: {
        panel: '#4d9fd0',
        trim: '#0c2038',
        marquee: '#e8f7ff',
        buttons: ['#e5582a', '#ffc91f'],
    },
    instructions:
        'Hold and slide to sail. The sea goes on in every direction, and you shoot whatever is near and ahead of your bow. When radar arcs pulse there, turn to the ice that is near. Ice splits when it breaks. Whirlpools drag your ship, your shots and the ice, and crush what reaches the middle. Pick up the seals. Each one is worth more than the last.',
    floor: '#0c2038',
    ticksPerSecond: TICKS_PER_SECOND,
    view: {
        width: 28,
        height: 42,
        follows: 'ship',
        closest: 1.3,
        within: 11,
        ahead: 0.6,
    },
    scene(g) {
        paintSky(g, ['#1d5a72', '#1a4a6b', '#253f6d', '#3d3b6e']);
    },
    layers: [
        ripples({ depth: 1, color: '#c9f0ec4a', width: 0.13, every: 4.5 }),
    ],
    pilot,
    exhaust: {
        styles: {
            foam: {
                colors: ['#ffffff', '#c9f0ec', '#8fd0d4', '#5a9fb4'],
                size: 0.27,
                weight: 0.6,
            },
        },
        spray: {
            style: 'foam',
            spread: 0.3,
            speed: 2.4,
            count: 240,
            seconds: 2.2,
        },
        wake: { back: 1.55, side: 0.5 },
    },
    scanner: '#c9f7e4',
    radar: {
        height: 7,
        line: '#ffffff50',
        dots: {
            eye: '#0a1d33',
            berg: '#e2f6f1',
            nest: '#ffc2cf',
            floe: '#b9e2e2',
            chip: '#8fc9cf',
            seal: '#ffc2cf',
            whaler: '#ff8a6a',
            ship: '#ffe08a',
        },
    },
    sprites: {
        pictures: {
            ship: svgPicture(
                52,
                32,
                '<path d="M4 6h28c9 1 15 5 18 10-3 5-9 9-18 10H4c-2-6-2-14 0-20Z" transform="translate(-1 2)" fill="#0b2b45" opacity=".5"/><path d="M4 6h28c9 1 15 5 18 10-3 5-9 9-18 10H4c-2-6-2-14 0-20Z" fill="#d9503f"/><path d="M7 9h24c7 1 11 4 14 7-3 3-7 6-14 7H7c-1-4-1-10 0-14Z" fill="#f7dfc0"/><path d="M12 11h13v10H12Z" fill="#fffaf0"/><path d="M22 12h4v8h-4Z" fill="#2c4a6e"/><circle cx="16" cy="16" r="3" fill="#2c4a6e"/><circle cx="16" cy="16" r="1.500" fill="#ffb85c"/><path d="M31 15h12v2H31Z" fill="#2c4a6e"/>',
            ),
            berg: ice(BERG, facets),
            nest: ice(
                NEST,
                `${facets}<path d="M20 34c0-6 5-8 9-8 7 0 11 5 14 12-4 3-18 4-22 1Z" fill="#5d5872"/><circle cx="26" cy="31" r="1.300" fill="#fff"/>`,
            ),
            floe: ice(
                'M20 5 44 8 56 26 48 48 26 56 6 44 5 20Z',
                '<path d="m20 9 12 17 18-12-8-4Z" fill="#fff"/><path d="m32 26 18-12 1 15-6 15Z" fill="#c4e8e6"/><path d="m32 26 13 18-18 8L9 41Z" fill="#f4e4ea"/>',
            ),
            chip: ice(
                'M26 5 50 16 54 38 34 56 10 48 5 24Z',
                '<path d="m26 9 5 20 19-9Z" fill="#fff"/><path d="m31 29 19 7-17 16-20-6Z" fill="#f4e4ea"/>',
            ),
            seal: svgPicture(
                44,
                26,
                '<path d="M3 5c4 1 6 4 7 6 5-5 14-6 22-4 6 1 10 3 10 6s-4 5-10 6c-8 2-17 1-22-4-1 2-3 5-7 6 1-3 1-5 0-8 1-3 1-5 0-8Z" fill="#6b6480"/><path d="M14 9c6-3 14-3 19-1-5 2-14 3-19 1Z" fill="#a59cb4"/><path d="m20 18-3 6 7-4Zm0-11-3-5 7 3Z" fill="#544d6b"/><circle cx="37" cy="10.500" r="1.400" fill="#1a1a30"/><circle cx="37" cy="15.500" r="1.400" fill="#1a1a30"/><path d="M40 13h3" stroke="#1a1a30" stroke-width="2"/>',
            ),
            whaler: svgPicture(
                56,
                34,
                '<path d="M3 8c10-4 26-5 36-2 7 2 12 6 14 11-2 5-7 9-14 11-10 3-26 2-36-2-1-6-1-12 0-18Z" fill="#2a2140"/><path d="M7 11c9-3 22-3 30-1 5 1 9 4 11 7-2 3-6 6-11 7-8 2-21 2-30-1Z" fill="#6b4a63"/><path d="M13 12h12v10H13Z" fill="#a8606a"/><circle cx="33" cy="17" r="4" fill="#2a2140"/><path d="M33 16h15v2H33Z" fill="#e8c9b0"/>',
            ),
            harpoon: svgPicture(
                36,
                12,
                '<path d="M0 6h28" stroke="#e8c9b0" stroke-width="2.200"/><path d="m24 1 12 5-12 5 4-5Z" fill="#ff8a6a"/>',
            ),
            pool: {
                ring: '#a5e0de60',
                width: 0.14,
                rings: 2,
                arcs: 3,
                turns: 1.1,
            },
            ...Object.fromEntries(
                TURNS.map((turn, i) => [`eye${i}`, eye(turn)]),
            ),
            bolt: glowPicture('#fff1b8', 1),
            jolt: glowPicture('#ff6a55', 0.9),
        },
        kinds: {
            knock: null,
            horizon: null,
            pool: { pictures: ['pool'], size: 1 },
            eye: {
                pictures: TURNS.map((_, i) => `eye${i}`),
                every: 3,
                size: 3.8,
            },
            seal: { pictures: ['seal'], size: 1.7, heads: true },
            berg: { pictures: ['berg'], size: 1.08 },
            nest: { pictures: ['nest'], size: 1.08 },
            floe: { pictures: ['floe'], size: 1.1 },
            chip: { pictures: ['chip'], size: 1.15 },
            bolt: { pictures: ['bolt'], size: 1.9 },
            harpoon: { pictures: ['harpoon'], size: 3, heads: true },
            whaler: { pictures: ['whaler'], size: 1.7, heads: true },
            ship: { pictures: ['ship'], size: 1.75, heads: true },
        },
        statuses: { jolted: { pictures: ['jolt'], size: 2.6 } },
    },
    trails: { bolt: { color: '#fff1b8', seconds: 0.2, width: 0.22 } },
    bursts: {
        bursts: {
            crack: {
                colors: ['#ffffff', '#c4e8e6', '#f4e4ea', '#7fc6cf'],
                count: 22,
                speed: 9,
                seconds: 0.7,
                shake: 0.12,
            },
            shatter: {
                colors: ['#ffffff', '#c4e8e6', '#f4e4ea'],
                count: 14,
                speed: 7,
                seconds: 0.6,
            },
            seal: {
                colors: ['#ffc2cf', '#fff'],
                says: '+{score}',
                count: 14,
                speed: 6,
                seconds: 1,
            },
            sunk: {
                colors: ['#ffb85c', '#ff8a6a', '#6b4a63', '#ffffff'],
                count: 30,
                speed: 10,
                seconds: 0.9,
                ring: 4,
                shake: 0.4,
            },
            jolt: {
                colors: ['#ff6a55', '#ffffff'],
                count: 14,
                speed: 9,
                shake: 0.6,
            },
        },
        cues: [
            { on: 'defeat', who: 'berg', burst: 'crack' },
            { on: 'defeat', who: 'nest', burst: 'crack' },
            { on: 'defeat', who: 'floe', burst: 'crack' },
            { on: 'defeat', who: 'chip', burst: 'shatter' },
            { on: 'defeat', who: 'whaler', burst: 'sunk' },
            { on: 'remove', who: 'seal', burst: 'seal' },
            { on: 'status', status: 'jolted', burst: 'jolt' },
        ],
    },
    sound: {
        sounds: {
            // The crack and the thump of a small machine gun.
            bolt: [
                {
                    wave: 'noise',
                    notes: [600],
                    slide: 0.4,
                    seconds: 0.035,
                    volume: 0.14,
                },
                {
                    wave: 'triangle',
                    notes: [110],
                    slide: 0.5,
                    seconds: 0.05,
                    volume: 0.28,
                },
            ],
            crack: [
                {
                    wave: 'noise',
                    notes: [1400],
                    slide: 0.2,
                    seconds: 0.3,
                    volume: 0.35,
                },
                {
                    wave: 'triangle',
                    notes: [880, 660],
                    seconds: 0.2,
                    volume: 0.12,
                },
            ],
            seal: {
                wave: 'triangle',
                notes: [523, 659, 784],
                seconds: 0.25,
            },
            sunk: {
                wave: 'noise',
                notes: [220],
                slide: 0.3,
                seconds: 0.6,
                volume: 0.5,
            },
            jolt: {
                wave: 'noise',
                notes: [260],
                slide: 0.4,
                seconds: 0.3,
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
            { on: 'defeat', who: 'ice', sound: 'crack' },
            { on: 'defeat', who: 'whaler', sound: 'sunk' },
            { on: 'remove', who: 'seal', sound: 'seal' },
            { on: 'status', status: 'jolted', sound: 'jolt' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Ice', of: 'ice', color: '#c4e8e6' },
        { label: 'Hull', counter: 'hull', color: '#ff8a6a', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
