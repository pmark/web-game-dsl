/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { GROUND_Y, HEIGHT, WIDTH, levels } from './spec';

const egg = (shell: string, shade: string, more = '') =>
    svgPicture(
        20,
        24,
        `<path d="M10 1C5 1 1.5 9 1.5 14.5a8.5 8.5 0 0 0 17 0C18.5 9 15 1 10 1Z" fill="${shell}"/>
<path d="M18.5 14.5a8.5 8.5 0 0 1-16 4c8 3 13-1 13.500-11 1.700 2.600 2.500 5 2.500 7Z" fill="${shade}" opacity=".55"/>
<ellipse cx="7" cy="8" rx="2" ry="3.200" fill="#fff" opacity=".55" transform="rotate(24 7 8)"/>${more}`,
    );

const HEN = (wing: number) =>
    svgPicture(
        40,
        36,
        `<path d="M3 13c5 0 7 4 13 4h10l5 5-3 9H13C6 31 2 22 3 13Z" fill="#c8553d"/>
<path d="M24 26c-2-9 1-19 7-19s7 6 5 12-5 11-12 7Z" fill="#d96b4b"/>
<path d="M27 7c-1-4 2-5 3-2 1-4 4-3 3 0 3-2 5 1 2 3Z" fill="#f2b5a0"/>
<path d="m36 12 4 2-4 2Z" fill="#f3b04d"/><circle cx="33" cy="12" r="1.300" fill="#2b1a2e"/>
<path d="M10 20c4-3 11-2 14 1-3 ${wing}-11 ${wing}-14-1Z" fill="#9f3d33"/>
<path d="M17 31v4m-2 0h4M23 31v4m-2 0h4" stroke="#f3b04d" stroke-width="1.500"/>`,
    );

const NEST = (rim: string, glow = '') =>
    svgPicture(
        44,
        24,
        `${glow}<path d="M2 7c2 12 9 16 20 16S40 19 42 7Z" fill="#8a5a3c"/>
<path d="M4 11c9 5 27 5 36 0M7 16c8 4 22 4 30 0" stroke="#5e3a2b" stroke-width="1.600" fill="none"/>
<ellipse cx="22" cy="7" rx="20.500" ry="4.500" fill="${rim}"/>
<ellipse cx="22" cy="7.500" rx="15.500" ry="2.600" fill="#4a2c28"/>
<path d="m3 6 7-4M41 6l-6-4M14 3l5-2M30 3l-3-2" stroke="${rim}" stroke-width="1.800"/>`,
    );

function scene(g: CanvasRenderingContext2D, u: number) {
    const sky = g.createLinearGradient(0, 0, 0, HEIGHT * u);
    for (const [part, color] of [
        [0, '#2f2a4f'],
        [0.4, '#8a4f6d'],
        [0.75, '#e58f6b'],
        [1, '#f7c98b'],
    ] as const)
        sky.addColorStop(part, color);
    g.fillStyle = sky;
    g.fillRect(0, 0, WIDTH * u, HEIGHT * u);
    g.fillStyle = '#ffe3b0';
    g.beginPath();
    g.arc(13 * u, 19.5 * u, 2.3 * u, 0, Math.PI * 2);
    g.fill();
    for (const [color, base, high, wide] of [
        ['#a35a66', 21, 1.6, 0.45],
        ['#6e4259', 23, 1.2, 0.7],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, HEIGHT * u);
        for (let x = 0; x <= WIDTH; x += 0.25)
            g.lineTo(x * u, (base + Math.sin(x * wide + base) * high) * u);
        g.lineTo(WIDTH * u, HEIGHT * u);
        g.fill();
    }
    // The perch.
    g.fillStyle = '#4b2f3a';
    g.fillRect(0, 4.15 * u, WIDTH * u, 0.45 * u);
    g.fillStyle = '#6d4650';
    g.fillRect(0, 4.15 * u, WIDTH * u, 0.14 * u);
    g.fillStyle = '#3d2a3d';
    g.fillRect(0, (GROUND_Y - 0.8) * u, WIDTH * u, 3 * u);
    g.strokeStyle = '#5b4152';
    g.lineWidth = 0.12 * u;
    for (let i = 0; i < 40; i++) {
        const x = ((i * 7.3) % WIDTH) * u;
        g.beginPath();
        g.moveTo(x, (GROUND_Y - 0.75) * u);
        g.lineTo(x + ((i % 3) - 1) * 0.2 * u, (GROUND_Y - 1.15) * u);
        g.stroke();
    }
}

export const game: GameDefinition = {
    title: 'Hen Weather',
    cabinet: {
        panel: '#e08a5b',
        trim: '#241f3d',
        marquee: '#ffe3b0',
        buttons: ['#b8343f', '#ffc91f'],
    },
    instructions:
        'Slide the nest to catch the eggs. Each catch in a row is worth more, and a broken egg costs a life. Icy eggs chill the nest, so let them fall. Or catch a hot egg first: whatever is warm turns ice to gold.',
    floor: '#8a4f6d',
    scene,
    sprites: {
        pictures: {
            hen: HEN(8),
            henUp: HEN(-3),
            egg: egg('#fff3df', '#d9a98a'),
            gold: egg('#ffd257', '#e08a2e'),
            cold: egg(
                '#c9ecf5',
                '#6fa9c9',
                '<path d="m10 9 0 9m-4-7 8 5m0-5-8 5" stroke="#fff" stroke-width="1.200"/>',
            ),
            hot: egg(
                '#ff8a4c',
                '#c43c3c',
                '<path d="M10 9c3 3 3 5 1.500 8-3 .500-5-2-3.500-4.500.500 1 1 1 1.300.800C9.800 12 9.300 10.500 10 9Z" fill="#ffe08a"/>',
            ),
            nest: NEST('#c98d55'),
            warm: NEST(
                '#ffb347',
                '<ellipse cx="22" cy="10" rx="22" ry="11" fill="#ffb347" opacity=".35"/>',
            ),
            chilled: NEST('#c9ecf5'),
            splat: svgPicture(
                30,
                10,
                '<path d="M1 8c3-4 6-2 9-5 4-2 7 0 10 1s6 0 9 4Z" fill="#fff3df"/><ellipse cx="15" cy="5.500" rx="5" ry="2.500" fill="#ffc145"/>',
            ),
        },
        kinds: {
            ground: null,
            splat: { pictures: ['splat'], size: 1.8 },
            hen: {
                pictures: ['hen', 'henUp'],
                every: 4,
                size: 1.35,
                faces: 'right',
            },
            egg: { pictures: ['egg'], size: 1.2 },
            gold: { pictures: ['gold'], size: 1.3 },
            cold: { pictures: ['cold'], size: 1.2 },
            hot: { pictures: ['hot'], size: 1.2 },
            nest: { pictures: ['nest'], size: 1.25 },
        },
        statuses: {
            warm: { pictures: ['warm'], size: 1.25 },
            chilled: { pictures: ['chilled'], size: 1.25 },
        },
    },
    bursts: {
        bursts: {
            points: { colors: ['#fff3df'], says: '+{score}', seconds: 0.8 },
            straw: {
                colors: ['#f2c879', '#c98d55'],
                count: 6,
                speed: 6,
                falls: 16,
            },
            shell: {
                colors: ['#fff3df', '#ffc145'],
                count: 14,
                speed: 9,
                falls: 24,
                shake: 0.35,
            },
            thaw: { colors: ['#ffd257', '#fff'], count: 12, speed: 7, ring: 2 },
            ice: {
                colors: ['#c9ecf5', '#fff'],
                count: 10,
                speed: 7,
                falls: 10,
            },
        },
        cues: [
            { on: 'counter', counter: 'score', at: 'nest', burst: 'points' },
            { on: 'counter', counter: 'caught', at: 'nest', burst: 'straw' },
            { on: 'spawn', who: 'splat', burst: 'shell' },
            { on: 'status', status: 'chilled', burst: 'ice' },
            { on: 'status', status: 'warm', burst: 'thaw' },
        ],
    },
    sound: {
        sounds: {
            catch: {
                wave: 'sine',
                notes: [420],
                slide: 1.5,
                seconds: 0.09,
                volume: 0.35,
            },
            warm: { wave: 'triangle', notes: [392, 587], seconds: 0.22 },
            ice: {
                wave: 'triangle',
                notes: [1400, 1100],
                seconds: 0.16,
                volume: 0.25,
            },
            splat: {
                wave: 'noise',
                notes: [700],
                slide: 0.4,
                seconds: 0.18,
                volume: 0.4,
            },
            won: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047],
                seconds: 0.6,
            },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'counter', counter: 'caught', sound: 'catch' },
            { on: 'status', status: 'warm', sound: 'warm' },
            { on: 'status', status: 'chilled', sound: 'ice' },
            { on: 'spawn', who: 'splat', sound: 'splat' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Row', counter: 'row' },
        { label: 'Lives', counter: 'lives', color: '#fff3df', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
