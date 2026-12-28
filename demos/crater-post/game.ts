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
import { TICKS_PER_SECOND, land, levels } from './spec';

const wheel = (x: number, turn: number) =>
    `<g transform="rotate(${turn} ${x} 30)"><circle cx="${x}" cy="30" r="6" fill="#33213f"/><circle cx="${x}" cy="30" r="3" fill="#f3d9b8"/><path d="M${x} 25v10M${
        x - 5
    } 30h10" stroke="#33213f" stroke-width="1.600"/></g>`;

const buggy = (turn: number) =>
    svgPicture(
        56,
        36,
        `<path d="M46 9V2" stroke="#33213f" stroke-width="1.600"/><circle cx="46" cy="2" r="2" fill="#ffe08a"/><path d="M4 24V13c0-2 1-3 3-3h20v14Z" fill="#fff3de"/><path d="M8 14h15v8H8Z" fill="#e2574c"/><path d="m8 14 7.500 5L23 14" stroke="#fff3de" stroke-width="1.800" fill="none"/><path d="M27 10h11c7 0 13 6 14 14H27Z" fill="#e2574c"/><path d="M31 13h7c4 0 7 3 9 7H31Z" fill="#bdeaf0"/><path d="M2 23h51v4H2Z" fill="#a83c48"/><path d="M50 19h6v3h-6Z" fill="#33213f"/>${[
            11, 28, 45,
        ]
            .map((x) => wheel(x, turn))
            .join('')}`,
    );

const drone = (blink: string) =>
    svgPicture(
        36,
        26,
        `<path d="M2 6h12M22 6h12M8 6v5m20-5v5" stroke="#33213f" stroke-width="2.400" stroke-linecap="round"/><path d="M6 14c0-4 6-6 12-6s12 2 12 6-5 8-12 8S6 18 6 14Z" fill="#4c9aa0"/><path d="M6 14c4 4 20 4 24 0 0 4-5 8-12 8S6 18 6 14Z" fill="#2f6c78"/><circle cx="18" cy="13" r="4" fill="#fff3de"/><circle cx="18" cy="13" r="2" fill="${blink}"/><path d="M15 21h6v4h-6Z" fill="#33213f"/>`,
    );

export const game: GameDefinition = {
    title: 'Crater Post',
    cabinet: {
        panel: '#d9643f',
        trim: '#24132f',
        marquee: '#ffd9a0',
        buttons: ['#7a3fb0', '#ffc91f'],
    },
    instructions:
        'Tap to jump. The mail buggy drives by itself, faster downhill, and shoots at boulders ahead and drones above. Clear the craters and boulders and reach the next post office. Drones drop bombs, and every bomb leaves a new crater. Little moons hold you up for longer.',
    tools: [{ command: 'jump', label: 'Jump' }],
    floor: '#1c0f26',
    ticksPerSecond: TICKS_PER_SECOND,
    // It looks far ahead, so the buggy keeps to the left.
    view: { width: 28, height: 42, follows: 'buggy', ahead: 0.95 },
    scene(g, u) {
        paintSky(g, ['#24143c', '#5b2452', '#b8475a', '#f39a5d', '#ffd98f']);
        // A ringed planet, large and low.
        g.save();
        g.translate(19.5 * u, 10 * u);
        g.rotate(-0.35);
        g.strokeStyle = '#ffd98f90';
        g.lineWidth = 0.5 * u;
        const ring = (from: number, to: number) => {
            g.beginPath();
            g.ellipse(0, 0, 6.4 * u, 1.5 * u, 0, from, to);
            g.stroke();
        };
        ring(Math.PI, Math.PI * 2);
        const ball = g.createLinearGradient(-3 * u, -3 * u, 3 * u, 3 * u);
        ball.addColorStop(0, '#ffc58a');
        ball.addColorStop(0.6, '#d9606a');
        ball.addColorStop(1, '#6b2a5c');
        g.fillStyle = ball;
        g.beginPath();
        g.arc(0, 0, 3.7 * u, 0, Math.PI * 2);
        g.fill();
        ring(0, Math.PI);
        g.restore();
    },
    layers: [
        weather({
            depth: 0.03,
            color: '#ffe9c8b0',
            count: 40,
            size: 0.13,
            speed: { x: 0, y: 0 },
        }),
        ridge({
            depth: 0.08,
            color: '#d9705c',
            top: 23,
            deep: 9,
            high: 3.6,
            wide: 17,
            sharp: true,
        }),
        ridge({
            depth: 0.2,
            color: '#a84a5c',
            top: 26,
            deep: 6.5,
            high: 3,
            wide: 23,
            sharp: true,
        }),
        ridge({
            depth: 0.38,
            color: '#76345a',
            top: 28,
            deep: 5.5,
            high: 2,
            wide: 27,
        }),
        ridge({ depth: 0.62, color: '#4d244e', top: 30, high: 1.6, wide: 22 }),
    ],
    land: {
        of: land,
        colors: ['#f3d9b8', '#d9a88c', '#a06a78'],
        line: '#fff3de',
    },
    tap: { command: 'jump', holds: true },
    sprites: {
        pictures: {
            buggy1: buggy(0),
            buggy2: buggy(30),
            buggy3: buggy(60),
            drone1: drone('#e2574c'),
            drone2: drone('#ffe08a'),
            pit: svgPicture(
                40,
                24,
                '<path d="M0 10c4-6 36-6 40 0-3 8-10 13-20 13S3 18 0 10Z" fill="#6b3a5c"/><path d="M3 10c4-4 30-4 34 0-4 7-9 10-17 10S6 17 3 10Z" fill="#33183b"/><path d="M0 10c4-6 36-6 40 0-5-3-35-3-40 0Z" fill="#fff3de"/>',
            ),
            boulder: svgPicture(
                34,
                32,
                '<path d="M4 31 1 19 8 6l11-5 11 7 3 13-5 10Z" fill="#9b6a86"/><path d="M4 31 1 19 8 6l5 9-3 9 6 7Z" fill="#c795a0"/><path d="m30 8 3 13-5 10H16l9-9Z" fill="#6b3a5c"/><circle cx="17" cy="11" r="2.500" fill="#6b3a5c" opacity=".6"/><circle cx="22" cy="19" r="1.800" fill="#4d244e" opacity=".6"/>',
            ),
            letter: svgPicture(
                30,
                22,
                '<rect width="30" height="22" rx="3" fill="#fff9ec"/><path d="m1 3 14 10L29 3" stroke="#e2574c" stroke-width="2.500" fill="none"/><path d="M0 19c0 2 1 3 3 3h24c2 0 3-1 3-3Z" fill="#f0c9a0"/><circle cx="15" cy="13" r="3" fill="#e2574c"/>',
            ),
            office: svgPicture(
                60,
                56,
                '<path d="M8 56V26h44v30Z" fill="#fff3de"/><path d="M38 26h14v30H38Z" fill="#f0c9a0"/><path d="M3 27C6 14 18 8 30 8s24 6 27 19Z" fill="#e2574c"/><path d="M40 11c9 2 15 8 17 16H42Z" fill="#a83c48"/><path d="M24 56V38h12v18Z" fill="#76345a"/><path d="M12 33h8v7h-8Zm28 0h8v7h-8Z" fill="#bdeaf0"/><path d="M30 8V0" stroke="#33213f" stroke-width="2"/><path d="M30 0h11l-3 3 3 3H30Z" fill="#ffe08a"/><path d="M23 15h14v9H23Z" fill="#fff9ec"/><path d="m23 15 7 5 7-5" stroke="#a83c48" stroke-width="1.500" fill="none"/>',
            ),
            moonlet: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="19" fill="#bdeaf0"/><path d="M39 20a19 19 0 0 1-34 11c16 5 28-4 26-24 5 3 8 8 8 13Z" fill="#6fb3c0"/><circle cx="13" cy="14" r="4" fill="#8fcad4"/><circle cx="22" cy="25" r="2.600" fill="#8fcad4"/>',
            ),
            bomb: svgPicture(
                26,
                16,
                '<path d="M8 3c10-3 16 1 18 5-2 4-8 8-18 5Z" fill="#33213f"/><path d="M0 1h6l3 7-3 7H0l3-7Z" fill="#e2574c"/><path d="M12 5c4-1 8 0 10 2" stroke="#fff" stroke-width="1.400" opacity=".6" fill="none"/>',
            ),
            shot: glowPicture('#fff3c0', 1),
            jolt: glowPicture('#ff5d4a', 0.9),
        },
        kinds: {
            ground: null,
            dent: null,
            knock: null,
            mast: null,
            well: null,
            office: { pictures: ['office'], size: 1.5 },
            pit: { pictures: ['pit'], size: 1.7, lies: true },
            boulder: { pictures: ['boulder'], size: 1.25, lies: true },
            moonlet: 'moonlet',
            letter: { pictures: ['letter'], size: 1.1 },
            sleeper: { pictures: ['drone1', 'drone2'], every: 10, size: 1.3 },
            drone: { pictures: ['drone1', 'drone2'], every: 4, size: 1.3 },
            bomb: { pictures: ['bomb'], size: 1.7, tilts: 1 },
            bolt: { pictures: ['shot'], size: 2 },
            flare: { pictures: ['shot'], size: 2 },
            buggy: {
                pictures: ['buggy1', 'buggy2', 'buggy3'],
                every: 2,
                size: 2,
                tilts: 1,
            },
        },
        statuses: { jolted: { pictures: ['jolt'], size: 2.4 } },
    },
    trails: { bomb: { color: '#ffe9c8', seconds: 0.5, width: 0.16 } },
    bursts: {
        bursts: {
            letter: {
                colors: ['#fff9ec', '#ffe08a'],
                says: '+10',
                count: 6,
                speed: 4,
            },
            dust: {
                colors: ['#f3d9b8', '#d9a88c'],
                count: 10,
                speed: 4,
                falls: 5,
            },
            rubble: {
                colors: ['#9b6a86', '#c795a0', '#6b3a5c'],
                count: 20,
                speed: 9,
                falls: 14,
                seconds: 0.9,
                shake: 0.15,
            },
            boom: {
                colors: ['#ffe08a', '#f39a5d', '#e2574c', '#76345a'],
                count: 24,
                speed: 10,
                falls: 12,
                seconds: 0.8,
                shake: 0.25,
            },
            jolt: {
                colors: ['#e2574c', '#fff'],
                count: 14,
                speed: 9,
                shake: 0.6,
            },
        },
        cues: [
            { on: 'remove', who: 'letter', burst: 'letter' },
            { on: 'status', status: 'eager', burst: 'dust' },
            { on: 'defeat', who: 'boulder', burst: 'rubble' },
            { on: 'remove', who: 'boulder', burst: 'rubble' },
            { on: 'defeat', who: 'drone', burst: 'boom' },
            { on: 'defeat', who: 'bomb', burst: 'boom' },
            { on: 'remove', who: 'bomb', burst: 'boom' },
            { on: 'status', status: 'jolted', burst: 'jolt' },
        ],
    },
    sound: {
        sounds: {
            jump: { wave: 'triangle', notes: [260], slide: 2, seconds: 0.16 },
            letter: { wave: 'triangle', notes: [659, 880], seconds: 0.14 },
            boom: {
                wave: 'noise',
                notes: [420],
                slide: 0.3,
                seconds: 0.35,
                volume: 0.4,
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
            { on: 'status', status: 'eager', sound: 'jump' },
            { on: 'remove', who: 'letter', sound: 'letter' },
            { on: 'defeat', who: 'target', sound: 'boom' },
            { on: 'remove', who: 'bomb', sound: 'boom' },
            { on: 'status', status: 'jolted', sound: 'jolt' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Hull', counter: 'hull', color: '#e2574c', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
