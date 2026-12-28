/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { herder, specFor } from './bot';
import { LENGTH, MOST_EATEN } from './spec';

const sheepShape = {
    pixels: [
        '..wwwwww....',
        '.wwwwwwwwkk.',
        'wwwwwwwwkkek',
        'wwswwwwwkkkk',
        'wwwwwswwwkk.',
        '.wwwwwwww...',
        '..k..k.k....',
        '..k..k.k....',
    ],
    colors: { w: '#fbf7ec', s: '#ddd5c0', k: '#33302e', e: '#ffffff' },
};
const hound = (coat: string, mark: string, eye: string) => ({
    pixels: [
        '........c.c.',
        '........ccc.',
        'c......cceck',
        'c.....ccmmmk',
        '.cccccccmm..',
        '.cccmccmm...',
        '.cc...c.m...',
        '.c.c..c.m...',
    ],
    colors: { c: coat, m: mark, e: eye, k: '#120f0e' },
});

const seed = Date.now() % 100_000;

export const game: GameDefinition = {
    title: 'Sheepdog',
    cabinet: {
        panel: '#7db34a',
        trim: '#22301a',
        marquee: '#fff4c8',
        buttons: ['#c8402a', '#ffc91f'],
    },
    instructions: `Slide your thumb to run the dog. Sheep flee from it, so get behind them and drive them into the pen at the top. Wolves slip out of the woods for the stragglers: touch one to chase it off, or bark to scare every wolf near you, though a bark scatters sheep too. Lose ${MOST_EATEN} sheep, or run out of daylight, and it is over.`,
    floor: '#86b35a',
    sprites: {
        pictures: {
            hedge: {
                pixels: [
                    '.gggg.',
                    'gdgggg',
                    'gggdgg',
                    'ggggdg',
                    'gdgggg',
                    '.gggg.',
                ],
                colors: { g: '#4f7d3a', d: '#3b612b' },
            },
            pen: { circle: '#e2c98755' },
            sheep: sheepShape,
            dog: hound('#2f2a28', '#ffffff', '#ffd23f'),
            wolf: hound('#7a7f8c', '#c4c8d2', '#ff5a3c'),
            bark: { circle: '#ffffff30' },
        },
        kinds: {
            meadow: null,
            pen: 'pen',
            fence: { pictures: ['hedge'], size: 1.25 },
            penned: { pictures: ['sheep'], size: 1.6, faces: 'right' },
            sheep: { pictures: ['sheep'], size: 1.6, faces: 'right' },
            wolf: { pictures: ['wolf'], size: 1.8, faces: 'right' },
            dog: { pictures: ['dog'], size: 1.8, faces: 'right' },
        },
        statuses: { barking: { pictures: ['bark'], size: 5 } },
    },
    sound: {
        sounds: {
            baa: {
                wave: 'sawtooth',
                notes: [420, 400, 420],
                seconds: 0.25,
                volume: 0.12,
            },
            woof: {
                wave: 'square',
                notes: [190, 140],
                slide: 0.6,
                seconds: 0.16,
                volume: 0.3,
            },
            snatch: {
                wave: 'triangle',
                notes: [300, 180],
                slide: 0.5,
                seconds: 0.4,
            },
            won: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.7 },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'counter', counter: 'penned', sound: 'baa' },
            { on: 'counter', counter: 'eaten', sound: 'snatch' },
            { on: 'status', status: 'barking', sound: 'woof' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Penned', counter: 'penned', color: '#e2c987' },
        { label: 'Out', of: 'sheep', color: '#fbf7ec' },
        {
            label: 'Taken',
            counter: 'eaten',
            goal: MOST_EATEN,
            color: '#7a7f8c',
            high: MOST_EATEN - 1,
        },
        { label: 'Dusk', until: LENGTH },
    ],
    tools: [{ command: 'bark', label: 'Bark', counter: 'barks' }],
    bot: herder,
    spec: specFor(seed),
    next: (level) => (level <= 10 ? specFor(seed + level, level) : undefined),
};
