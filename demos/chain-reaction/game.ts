/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { ripples } from '../../src/gamespec/scenery';
import type { GameSpec } from '../../src/gamespec/spec';
import { sound, sprites } from './art';
import { called, seaAt, specOf } from './levels';
import { patient } from './players';
import { ARENA, rules } from './spec';

/** Where the moon shines on the water. */
const MOON = { x: 13, y: 3 };

/** The water of each ten levels, from the top down. All dark, so that every keg stands out. */
const WATERS = [
    ['#1d3a5f', '#152a4a', '#0f1b36'],
    ['#1b4a5e', '#133749', '#0c2333'],
    ['#3a3266', '#29244f', '#191636'],
    ['#5a3350', '#3a2444', '#1f1733'],
    ['#1f5557', '#153d44', '#0d2630'],
    ['#46305f', '#2f2349', '#1a1532'],
    ['#2c5a4c', '#1c4040', '#10282f'],
    ['#3b4a5f', '#29364a', '#182233'],
    ['#164a63', '#0f3550', '#0a1f38'],
    ['#14305a', '#0c1d40', '#060f26'],
];

/** A harbor at night. */
function scene(g: CanvasRenderingContext2D, u: number, spec: GameSpec) {
    const { width, height } = ARENA;
    const water = g.createLinearGradient(0, 0, 0, height * u);
    WATERS[spec.counters?.water ?? 0].forEach((color, i) =>
        water.addColorStop(i / 2, color),
    );
    g.fillStyle = water;
    g.fillRect(0, 0, width * u, height * u);
    const moon = g.createRadialGradient(
        MOON.x * u,
        MOON.y * u,
        0,
        MOON.x * u,
        MOON.y * u,
        9 * u,
    );
    moon.addColorStop(0, '#9fc4e055');
    moon.addColorStop(1, '#9fc4e000');
    g.fillStyle = moon;
    g.fillRect(0, 0, width * u, height * u);
}

export const game: GameDefinition = {
    title: 'Chain Reaction',
    cabinet: {
        panel: '#3f6fb5',
        trim: '#101a2c',
        marquee: '#ffe07a',
        buttons: ['#e5281f', '#ffc91f'],
    },
    instructions:
        'Tap one spot to light your match. Fire spreads from keg to keg. Wait for a crowd, and keep the ducks safe.',
    floor: '#152a4a',
    scene,
    layers: [
        ripples({
            depth: 1,
            color: '#a9cfee99',
            width: 0.07,
            every: 2.7,
            strength: ({ x, y }) =>
                0.3 +
                0.7 * Math.max(0, 1 - Math.hypot(x - MOON.x, y - MOON.y) / 14),
        }),
    ],
    sprites,
    sound,
    bursts: {
        bursts: {
            bang: {
                colors: ['#ffd45e', '#ff7a2f', '#fffbe0'],
                count: 9,
                speed: 9,
                ring: 2.1,
                seconds: 0.7,
                shake: 0.12,
            },
            splat: {
                colors: ['#8fe3b0', '#36a76e'],
                count: 10,
                speed: 8,
                seconds: 0.7,
            },
            coins: {
                colors: ['#ffe07a', '#fff7cf', '#f5b82e'],
                count: 14,
                speed: 9,
                ring: 2.4,
                seconds: 0.9,
            },
            big: {
                colors: ['#ffd45e', '#ff7a2f', '#fffbe0'],
                count: 18,
                speed: 13,
                ring: 3.6,
                seconds: 0.9,
                shake: 0.3,
            },
            soot: {
                colors: ['#4a4652', '#8a8694'],
                count: 12,
                speed: 5,
                seconds: 0.9,
            },
            points: { colors: ['#ffe9a8'], says: '+{score}', seconds: 0.8 },
            enough: {
                colors: ['#fff3b0'],
                count: 0,
                says: 'Enough!',
                seconds: 1.6,
            },
        },
        cues: [
            { on: 'defeat', who: 'barrel', burst: 'bang' },
            { on: 'defeat', who: 'slimy', burst: 'splat' },
            { on: 'defeat', who: 'gold', burst: 'coins' },
            { on: 'spawn', who: 'boom', burst: 'big' },
            { on: 'spawn', who: 'star', burst: 'big' },
            { on: 'spawn', who: 'sooty', burst: 'soot' },
            { on: 'defeat', who: 'cargo', burst: 'points' },
            { on: 'state', state: 'enough', at: 'held', burst: 'enough' },
        ],
    },
    tap: { command: 'light' },
    tally: [
        { label: 'Chain', counter: 'done', goal: 'goal', color: '#ff7a2f' },
        { label: 'Score', counter: 'score' },
        { label: 'Fuse', counter: 'fuse', low: 5 },
    ],
    score: 'score',
    spec: rules(seaAt(1)),
    next: specOf,
    called,
    bot: patient,
};
