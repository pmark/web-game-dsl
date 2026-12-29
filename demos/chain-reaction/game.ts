/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { ripples } from '../../src/gamespec/scenery';
import { sound, sprites } from './art';
import { patient } from './bot';
import { ARENA, specOf } from './spec';

/** Where the moon shines on the water. */
const MOON = { x: 13, y: 3 };

/** A harbor at night. */
function scene(g: CanvasRenderingContext2D, u: number) {
    const { width, height } = ARENA;
    const water = g.createLinearGradient(0, 0, 0, height * u);
    water.addColorStop(0, '#1d3a5f');
    water.addColorStop(0.5, '#152a4a');
    water.addColorStop(1, '#0f1b36');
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
        'You have one match, so tap one spot. Whatever the fire touches goes off and sets off more. Wait for a crowd, and light it before the fuse runs out.',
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
            { on: 'defeat', who: 'cargo', burst: 'points' },
            { on: 'state', state: 'enough', at: 'held', burst: 'enough' },
        ],
    },
    tap: { command: 'light' },
    tally: [
        { label: 'Chain', counter: 'chain', goal: 'goal', color: '#ff7a2f' },
        { label: 'Score', counter: 'score' },
        { label: 'Fuse', counter: 'fuse', low: 5 },
    ],
    score: 'score',
    spec: specOf(1),
    next: specOf,
    bot: patient,
};
