/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import type { PixelPicture } from '../../src/gamespec/sprites';
import { captain } from './bot';
import { LENGTH, paintTag } from './spec';

const CORAL = '#ff6b57';
const TEAL = '#17a398';

const dot = (coat: string, shade: string): PixelPicture => ({
    pixels: [
        '..cccc..',
        '.cccccc.',
        'ccwkcwkc',
        'ccwkcwkc',
        'cccccccc',
        'cccccccc',
        '.ssssss.',
        '..ssss..',
    ],
    colors: { c: coat, s: shade, w: '#fff', k: '#1c1a22' },
});
const pot = (paint: string, shade: string): PixelPicture => ({
    pixels: [
        '..pppppp..',
        '.pppppppp.',
        '.mppppppm.',
        '.mmmmmmmm.',
        '.mpmmmmmm.',
        '.mpmmpmmm.',
        '.mmmmpmmm.',
        '.mmmmmmmm.',
        '..mmmmmm..',
    ],
    colors: { p: paint, m: '#cfd3dc', s: shade },
});

export const game: GameDefinition = {
    title: 'Paint Tag',
    cabinet: {
        panel: '#f0b84a',
        trim: '#2a2030',
        marquee: '#fff1cf',
        buttons: ['#12948f', '#f0563f'],
    },
    instructions:
        'Coral is outnumbered, and you are its captain. Dots repaint each other when they fight, and paint pots keep making more, so break the three teal pots and paint every teal dot. Slide your thumb to move: nobody can paint you, so stand in a gap to block it. A spark either raises your flag, which calls coral dots in and mends them, or gives one dot a thick coat. Press Coat, then tap a coral dot.',
    floor: '#efe6d6',
    sprites: {
        pictures: {
            block: {
                pixels: ['gggg', 'gggg', 'gggg', 'dddd'],
                colors: { g: '#6b6478', d: '#544e60' },
            },
            coral: dot(CORAL, '#d94a38'),
            teal: dot(TEAL, '#0d7a72'),
            champion: {
                pixels: [
                    '.y.yy.y.',
                    '.yyyyyy.',
                    'cccccccc',
                    'ccwkcwkc',
                    'ccwkcwkc',
                    'cccccccc',
                    '.ssssss.',
                    '..ssss..',
                ],
                colors: {
                    c: CORAL,
                    s: '#d94a38',
                    w: '#fff',
                    k: '#1c1a22',
                    y: '#ffc531',
                },
            },
            you: {
                pixels: [
                    '...bbb..',
                    '.bbbbbbb',
                    'cccccccc',
                    'ccwkcwkc',
                    'ccwkcwkc',
                    'cccccccc',
                    '.nnnnnn.',
                    '..nnnn..',
                ],
                colors: {
                    c: '#ffd9a8',
                    b: '#3b2d8f',
                    n: '#3b2d8f',
                    w: '#fff',
                    k: '#1c1a22',
                },
            },
            coralPot: pot(CORAL, '#d94a38'),
            tealPot: pot(TEAL, '#0d7a72'),
            flag: { circle: '#ffc53145' },
        },
        kinds: {
            wall: 'block',
            coralPot: { pictures: ['coralPot'], size: 1.15 },
            tealPot: { pictures: ['tealPot'], size: 1.15 },
            teal: { pictures: ['teal'], size: 1.15 },
            coral: { pictures: ['coral'], size: 1.15 },
            champion: { pictures: ['champion'], size: 1.2 },
            you: { pictures: ['you'], size: 1.35 },
        },
        statuses: { flagged: { pictures: ['flag'], size: 6 } },
    },
    sound: {
        sounds: {
            splat: {
                wave: 'triangle',
                notes: [260],
                slide: 0.5,
                seconds: 0.08,
                volume: 0.13,
            },
            pop: { wave: 'sine', notes: [420, 630], seconds: 0.1, volume: 0.2 },
            horn: {
                wave: 'square',
                notes: [392, 523],
                seconds: 0.35,
                volume: 0.2,
            },
            crash: {
                wave: 'sawtooth',
                notes: [160, 90],
                slide: 0.4,
                seconds: 0.4,
            },
            won: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.7 },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'defeat', who: 'dot', sound: 'splat' },
            { on: 'defeat', who: 'pot', sound: 'crash' },
            { on: 'status', status: 'flagged', sound: 'horn' },
            { on: 'counter', counter: 'sparks', sound: 'pop' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Coral', of: 'coralSide', color: CORAL, low: 5, trend: true },
        { label: 'Teal', of: 'tealSide', color: TEAL, trend: true },
        { label: 'Teal pots', of: 'tealPot' },
        { label: 'Left', until: LENGTH },
    ],
    tools: [
        { command: 'rally', label: 'Flag', counter: 'sparks' },
        {
            command: 'coat',
            label: 'Coat',
            counter: 'sparks',
            tap: { reach: 1.5, holds: true },
        },
    ],
    bot: captain,
    // A new battle each time the page loads. Start over plays the same one again.
    spec: { ...paintTag, seed: Date.now() % 100_000 },
};
