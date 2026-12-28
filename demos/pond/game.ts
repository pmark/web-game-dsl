/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { keeper } from './bot';
import { LENGTH, pond } from './spec';

const fish = {
    pixels: [
        '....bbb.....',
        't..bbbbbb...',
        'tt.bbbbbbbb.',
        'ttbbbbbbwkb.',
        'ttbllllbwwbb',
        'tt.llllllbb.',
        't..llllll...',
        '....bbb.....',
    ],
};
const longFish = {
    pixels: [
        '......dd..........',
        't....bbbbbbb......',
        'tt.bbbsbbsbbbbb...',
        '.tbbsbbsbbsbbwkbb.',
        '.tbbbbbbbbbbbwwbbb',
        'ttbbllllllllllww..',
        't...llllllllll....',
        '......bb..........',
    ],
};
const body = (b: string, l: string, t: string) => ({
    ...fish,
    colors: { b, l, t, w: '#fff', k: '#10222b' },
});

export const game: GameDefinition = {
    title: 'Pond',
    cabinet: {
        panel: '#4fae8f',
        trim: '#0e2c3a',
        marquee: '#d8f7c8',
        buttons: ['#e0692a', '#3f86d8'],
    },
    instructions:
        'Keep algae, minnows and pike alive together for three minutes. Minnows eat algae, pike eat minnows, and whatever eats well has young. Tap the pond to drop food for minnows, or choose the net and tap a fish to take it out. Watch the arrows: a crowd today is a famine soon.',
    floor: '#17506b',
    sprites: {
        pictures: {
            algae: {
                pixels: [
                    '..g..g..',
                    '.gg.ggg.',
                    'gdgggdgg',
                    '.ggdggg.',
                    'gggggdgg',
                    '.gdgggg.',
                    '..gg.gg.',
                    '..g...g.',
                ],
                colors: { g: '#3fa65a', d: '#2b7d47' },
            },
            spore: { circle: '#3fa65a66' },
            flake: { circle: '#ffcf6b' },
            minnow: body('#7fd8ff', '#d8f5ff', '#4fb4e6'),
            fullMinnow: body('#b6e9ff', '#ffffff', '#7fd8ff'),
            pike: {
                ...longFish,
                colors: {
                    b: '#d9793a',
                    s: '#f2a65e',
                    l: '#f7d6a8',
                    t: '#a9521f',
                    d: '#a9521f',
                    w: '#fff',
                    k: '#2a1508',
                },
            },
            fullPike: {
                ...longFish,
                colors: {
                    b: '#a86a45',
                    s: '#bf8a62',
                    l: '#e6cbb0',
                    t: '#7d4524',
                    d: '#7d4524',
                    w: '#fff',
                    k: '#2a1508',
                },
            },
        },
        kinds: {
            hand: null,
            spore: 'spore',
            algae: { pictures: ['algae'], size: 1.15 },
            flake: 'flake',
            fry: { pictures: ['minnow'], size: 1.5, faces: 'right' },
            minnow: { pictures: ['minnow'], size: 1.6, faces: 'right' },
            fullMinnow: { pictures: ['fullMinnow'], size: 1.6, faces: 'right' },
            pikelet: { pictures: ['pike'], size: 1.5, faces: 'right' },
            fullPike: { pictures: ['fullPike'], size: 1.6, faces: 'right' },
            pike: { pictures: ['pike'], size: 1.6, faces: 'right' },
        },
    },
    sound: {
        sounds: {
            plop: { wave: 'sine', notes: [520], slide: 0.6, seconds: 0.1 },
            scoop: { wave: 'triangle', notes: [300, 420], seconds: 0.16 },
            snap: {
                wave: 'square',
                notes: [150],
                slide: 0.5,
                seconds: 0.07,
                volume: 0.12,
            },
            won: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.7 },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'spawn', who: 'flake', sound: 'plop' },
            { on: 'counter', counter: 'caught', sound: 'scoop' },
            { on: 'remove', who: 'small', sound: 'snap' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Algae', of: 'green', color: '#3fa65a', low: 6, trend: true },
        {
            label: 'Minnows',
            of: 'small',
            color: '#7fd8ff',
            low: 5,
            trend: true,
        },
        { label: 'Pike', of: 'big', color: '#d9793a', low: 1, trend: true },
        { label: 'Left', until: LENGTH },
    ],
    tools: [
        {
            command: 'feed',
            label: 'Food',
            counter: 'food',
            tap: { stays: true },
        },
        {
            command: 'net',
            label: 'Net',
            counter: 'nets',
            tap: { reach: 1.2, stays: true },
        },
    ],
    bot: keeper,
    // A new pond each time the page loads. Start over plays the same one again.
    spec: { ...pond, seed: Date.now() % 100_000 },
};
