/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import {
    glowPicture as glow,
    paintSky,
    ridge,
} from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { TICKS_PER_SECOND, land, levels, pilot } from './spec';

const plum = (skin: string, shade: string) =>
    svgPicture(
        20,
        22,
        `<path d="M10 5c5-3 9 1 9 7s-4 9-9 9-9-3-9-9 4-10 9-7Z" fill="${skin}"/><path d="M19 12c0 6-4 9-9 9-3 0-6-1-7.500-3.500C9 20 16 17 17 7c1.300 1.200 2 3 2 5Z" fill="${shade}" opacity=".6"/><path d="M10 6c0-3 2-5 5-5-0 3-2 5-5 5Z" fill="#7fb58a"/><ellipse cx="6" cy="10" rx="1.600" ry="2.600" fill="#fff" opacity=".55"/>`,
    );

export const game: GameDefinition = {
    title: 'Far Orchard',
    cabinet: {
        panel: '#d97f4e',
        trim: '#1c1a38',
        marquee: '#ffe0b0',
        buttons: ['#b03a5e', '#ffc91f'],
    },
    instructions:
        'Hold and slide to fly. Let go and you fall. Touch fruit to tow it, then bring it home before dark. Each one in a line is worth more. Spitters knock fruit off, but it only falls. Fly close and your ship shoots back.',
    floor: '#15132e',
    ticksPerSecond: TICKS_PER_SECOND,
    view: { width: 28, height: 42, follows: 'ship', closest: 1.75, within: 13 },
    fades: { counter: 'light', from: 40 },
    scene(g, u) {
        paintSky(g, ['#2b2a5c', '#6a4a80', '#d8837c', '#ffd59a']);
        g.fillStyle = '#ffe9c2';
        g.beginPath();
        g.arc(20 * u, 21 * u, 2.6 * u, 0, Math.PI * 2);
        g.fill();
    },
    layers: [
        ridge({ depth: 0.12, color: '#a4627f', top: 24, high: 2.2, wide: 20 }),
        ridge({ depth: 0.3, color: '#6f4672', top: 26, high: 2.4, wide: 26 }),
        ridge({ depth: 0.55, color: '#4a355f', top: 28, high: 2.2, wide: 31 }),
    ],
    land: {
        of: land,
        colors: ['#3f7a6b', '#2b5560', '#1d2f4a'],
        line: '#a8e0b0',
    },
    pilot,
    exhaust: {
        styles: {
            dust: { colors: ['#f7d9b099'], size: 0.16, weight: 0.4 },
            fire: {
                colors: ['#fff6d8', '#ffc27a', '#ef7f76', '#8a5194'],
                size: 0.22,
                weight: 0.5,
                becomes: 'dust',
            },
        },
        spray: {
            style: 'fire',
            spread: 0.22,
            speed: 11,
            count: 190,
            seconds: 0.8,
        },
    },
    radar: {
        height: 3.4,
        line: '#ffffff70',
        dots: {
            home: '#ffe08a',
            spitter: '#ff8d7a',
            fruit: '#ffb0d0',
            windfall: '#ffb0d0',
            ship: '#ffffff',
        },
    },
    sprites: {
        pictures: {
            ship: svgPicture(
                40,
                34,
                '<path d="M12 26 7 33M28 26l5 7M4 33h7m18 0h7" stroke="#e9d9c6" stroke-width="2.200" stroke-linecap="round"/><path d="M20 3c9 0 14 7 14 14 0 6-6 10-14 10S6 23 6 17C6 10 11 3 20 3Z" fill="#fff1dc"/><path d="M34 17c0 6-6 10-14 10S6 23 6 17c4 4 24 4 28 0Z" fill="#e58b72"/><path d="M20 7c5 0 8 3 8.500 7-4 2-13 2-17 0C12 10 15 7 20 7Z" fill="#3c4d7a"/><path d="M15 10c1-1.500 3-2 5-2" stroke="#fff" stroke-width="1.500" opacity=".7" fill="none"/>',
            ),
            jolt: glow('#ff6f6f', 0.9),
            tree: svgPicture(
                30,
                36,
                '<path d="M13.500 36c1-9 0-12-3-16m6 16c0-8 1-12 4-15" stroke="#5b3f4f" stroke-width="3" fill="none"/><path d="M15 1c7 0 13 5 13 11S22 22 15 22 2 18 2 12 8 1 15 1Z" fill="#5fa37f"/><path d="M28 12c0 6-6 10-13 10-6 0-11-2.500-12.500-7C10 19 22 17 24 5c2.500 2 4 4.500 4 7Z" fill="#3f7a6b"/>',
            ),
            fruit: plum('#ff9ebf', '#d9557f'),
            cargo: plum('#ffc27a', '#e9775c'),
            spitter: svgPicture(
                36,
                30,
                '<path d="M4 30C3 18 9 11 18 11s15 7 14 19Z" fill="#8f3f63"/><path d="M8 30c0-7 4-11 10-11s10 4 10 11Z" fill="#c25a72"/><path d="M13 12V3h10v9Z" fill="#6d2f55"/><path d="M11 1h14v4H11Z" fill="#ff8d7a"/><circle cx="12" cy="17" r="2.600" fill="#fff"/><circle cx="24" cy="17" r="2.600" fill="#fff"/><circle cx="12" cy="16.500" r="1.200" fill="#2a1530"/><circle cx="24" cy="16.500" r="1.200" fill="#2a1530"/>',
            ),
            spit: glow('#ffb39e', 1),
            seed: glow('#fff6c8', 1),
            home: svgPicture(
                60,
                46,
                '<path d="M8 46V26h44v20Z" fill="#f0d3ae"/><path d="M3 27 30 6l27 21Z" fill="#c8553d"/><path d="M24 46V33h12v13Z" fill="#7a3f45"/><path d="M12 31h8v7h-8Zm28 0h8v7h-8Z" fill="#ffe08a"/><path d="M42 14V5h5v13Z" fill="#a5483c"/>',
            ),
            moonlet: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="19" fill="#cfd3f2"/><path d="M39 20a19 19 0 0 1-34 11c16 5 28-4 26-24 5 3 8 8 8 13Z" fill="#8d8fc4"/><circle cx="13" cy="14" r="4" fill="#a9adda"/><circle cx="22" cy="25" r="2.600" fill="#a9adda"/><circle cx="24" cy="9" r="2" fill="#a9adda"/>',
            ),
            well: glow('#b9c0ff', 0.28),
        },
        kinds: {
            ground: null,
            knock: null,
            well: 'well',
            moonlet: 'moonlet',
            tree: { pictures: ['tree'], size: 1.5 },
            home: { pictures: ['home'], size: 0.95 },
            fruit: { pictures: ['fruit'], size: 1.2 },
            windfall: { pictures: ['cargo'], size: 1.2 },
            cargo: { pictures: ['cargo'], size: 1.2 },
            spitter: { pictures: ['spitter'], size: 1.15 },
            seed: { pictures: ['seed'], size: 1.8 },
            spit: { pictures: ['spit'], size: 2.2 },
            ship: { pictures: ['ship'], size: 1.35, leans: 1.3 },
        },
        statuses: { jolted: { pictures: ['jolt'], size: 2 } },
    },
    bursts: {
        bursts: {
            points: { colors: ['#ffe08a'], says: '+{score}', seconds: 1 },
            jolt: {
                colors: ['#ff8d7a', '#fff1dc'],
                count: 14,
                speed: 9,
                shake: 0.5,
            },
            pop: {
                colors: ['#c25a72', '#ff8d7a', '#ffe08a'],
                count: 26,
                speed: 11,
                falls: 14,
                seconds: 0.9,
                shake: 0.2,
            },
            drop: { colors: ['#ffc27a'], count: 8, speed: 5, falls: 10 },
        },
        cues: [
            { on: 'spawn', who: 'windfall', burst: 'drop' },
            { on: 'status', status: 'jolted', burst: 'jolt' },
            { on: 'defeat', who: 'spitter', burst: 'pop' },
            { on: 'counter', counter: 'home', at: 'home', burst: 'points' },
        ],
    },
    sound: {
        sounds: {
            home: {
                wave: 'triangle',
                notes: [523, 784],
                seconds: 0.2,
                volume: 0.35,
            },
            jolt: {
                wave: 'noise',
                notes: [300],
                slide: 0.4,
                seconds: 0.25,
                volume: 0.5,
            },
            seed: {
                wave: 'square',
                notes: [880],
                slide: 0.6,
                seconds: 0.05,
                volume: 0.08,
            },
            spit: {
                wave: 'sine',
                notes: [240],
                slide: 1.8,
                seconds: 0.12,
                volume: 0.2,
            },
            pop: {
                wave: 'noise',
                notes: [600],
                slide: 0.3,
                seconds: 0.35,
                volume: 0.45,
            },
            drop: {
                wave: 'sine',
                notes: [500],
                slide: 0.4,
                seconds: 0.3,
                volume: 0.35,
            },
            won: {
                wave: 'triangle',
                notes: [392, 523, 659, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [330, 247, 185], seconds: 0.9 },
        },
        cues: [
            { on: 'counter', counter: 'home', sound: 'home' },
            { on: 'status', status: 'jolted', sound: 'jolt' },
            { on: 'spawn', who: 'seed', sound: 'seed' },
            { on: 'spawn', who: 'spit', sound: 'spit' },
            { on: 'spawn', who: 'windfall', sound: 'drop' },
            { on: 'defeat', who: 'spitter', sound: 'pop' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Light', counter: 'light', color: '#ffe08a', low: 12 },
        { label: 'Hull', counter: 'hull', color: '#ff8d7a', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
