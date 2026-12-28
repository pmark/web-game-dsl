/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { sound, sprites } from './art';
import { patient } from './bot';
import { ARENA, levelOf, rules } from './spec';

/** A harbor at night, with the moon on the water. */
function scene(g: CanvasRenderingContext2D, u: number) {
    const { width, height } = ARENA;
    const water = g.createLinearGradient(0, 0, 0, height * u);
    water.addColorStop(0, '#1d3a5f');
    water.addColorStop(0.5, '#152a4a');
    water.addColorStop(1, '#0f1b36');
    g.fillStyle = water;
    g.fillRect(0, 0, width * u, height * u);
    const moon = g.createRadialGradient(13 * u, 3 * u, 0, 13 * u, 3 * u, 9 * u);
    moon.addColorStop(0, '#9fc4e055');
    moon.addColorStop(1, '#9fc4e000');
    g.fillStyle = moon;
    g.fillRect(0, 0, width * u, height * u);
    g.lineCap = 'round';
    for (let i = 0; i < 90; i++) {
        const x = (i * 7.31) % width;
        const y = (i * i * 0.53 + i * 1.7) % height;
        const lit = Math.max(0, 1 - Math.hypot(x - 13, y - 3) / 14);
        g.globalAlpha = 0.1 + lit * 0.4;
        g.strokeStyle = i % 4 ? '#6f9cc4' : '#d5ecff';
        g.lineWidth = 0.07 * u;
        const long = 0.35 + (i % 5) * 0.14;
        g.beginPath();
        g.moveTo((x - long) * u, y * u);
        g.quadraticCurveTo(x * u, (y - 0.16) * u, (x + long) * u, y * u);
        g.stroke();
    }
    g.globalAlpha = 1;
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
        'You get one tap. It lights a fire, and whatever drifts into a fire goes off too. Wait for a crowd, then tap before the fuse runs out. Set off as many as the level asks for.',
    floor: '#152a4a',
    scene,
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
            { on: 'state', state: 'enough', at: 'finger', burst: 'enough' },
        ],
    },
    tap: { command: 'light' },
    tally: [
        { label: 'Chain', counter: 'chain', goal: 'goal', color: '#ff7a2f' },
        { label: 'Score', counter: 'score' },
        { label: 'Fuse', counter: 'fuse', low: 5 },
    ],
    score: 'score',
    spec: rules(levelOf(1)),
    next: (level) => rules(levelOf(level)),
    bot: patient,
};
