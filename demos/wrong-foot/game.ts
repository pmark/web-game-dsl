/** How it looks and sounds. The rules are in `spec.ts`, and what the machine learns in `mind.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { glowPicture } from '../../src/gamespec/scenery';
import type { GameSpec } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import { showOff, specFor } from './bot';
import { createMind } from './mind';
import { HEIGHT, TICKS_PER_SECOND, WIDTH, levels, pilot } from './spec';

const DARK = '#0c2a2b';
const CORAL = '#ff7f61';
const BRASS = '#f0bf62';
const CREAM = '#fff4dc';
const LILAC = '#d9c2ff';

/** Someone from the front, on a soft shadow, who sways to one side. */
const dancer = (sway: number, shapes: string) =>
    svgPicture(
        48,
        56,
        `<ellipse cx="24" cy="52" rx="15" ry="3.500" fill="#04191a" opacity=".45"/><g transform="rotate(${sway} 24 52)">${shapes}</g>`,
    );
const both = (name: string, shapes: string, sway = 6) => ({
    [`${name}0`]: dancer(-sway, shapes),
    [`${name}1`]: dancer(sway, shapes),
});
const sways = (name: string) => [`${name}0`, `${name}1`];

/** The key in a machine's back. */
const key = (x: number, y: number) =>
    `<path d="M${x} ${y}h7" stroke="${BRASS}" stroke-width="3"/><circle cx="${
        x + 9
    }" cy="${
        y - 3.5
    }" r="3.500" fill="none" stroke="${BRASS}" stroke-width="2.500"/><circle cx="${
        x + 9
    }" cy="${
        y + 3.5
    }" r="3.500" fill="none" stroke="${BRASS}" stroke-width="2.500"/>`;

/** Parquet in a herringbone, with a brass star in the middle and the light of the candles. */
function floor(g: CanvasRenderingContext2D, unit: number, spec: GameSpec) {
    const greens = ['#17494a', '#1a5151', '#144243', '#1d5755'];
    g.fillStyle = greens[0];
    g.fillRect(0, 0, WIDTH * unit, HEIGHT * unit);
    g.save();
    g.scale(unit, unit);
    g.save();
    g.translate(WIDTH / 2, HEIGHT / 2);
    g.rotate(Math.PI / 4);
    const seam = 0.05;
    for (let row = -32; row <= 32; row++)
        for (let i = -10; i <= 10; i++) {
            // Each plank is 4 by 1, and every other one stands on its end.
            const x = row + i * 8;
            g.fillStyle = greens[Math.abs(row * 7 + i * 3) % 4];
            g.fillRect(x + seam, row + seam, 4 - 2 * seam, 1 - 2 * seam);
            g.fillStyle = greens[Math.abs(row * 5 + i + 2) % 4];
            g.fillRect(x + 4 + seam, row + seam, 1 - 2 * seam, 4 - 2 * seam);
        }
    g.restore();
    // Inlaid brass.
    g.strokeStyle = '#d9b26a70';
    g.lineWidth = 0.14;
    g.strokeRect(0.7, 0.7, WIDTH - 1.4, HEIGHT - 1.4);
    g.lineWidth = 0.07;
    g.strokeRect(1.05, 1.05, WIDTH - 2.1, HEIGHT - 2.1);
    g.translate(WIDTH / 2, HEIGHT / 2);
    for (const r of [4.6, 5]) {
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.stroke();
    }
    for (let i = 0; i < 16; i++) {
        const long = i % 2 ? 2.6 : 4.4;
        g.save();
        g.rotate((i * Math.PI) / 8);
        for (const [side, color] of [
            [-1, '#d9b26a48'],
            [1, '#0f363780'],
        ] as const) {
            g.beginPath();
            g.moveTo(0, 0);
            g.lineTo(side * 0.42, -1.1);
            g.lineTo(0, -long);
            g.fillStyle = color;
            g.fill();
        }
        g.restore();
    }
    g.restore();
    // Candles never move, so their glow is drawn once, with the floor.
    for (const { kind, at } of spec.spawns) {
        if (kind !== 'candle') continue;
        const [x, y] = [at.x * unit, (at.y - 0.5) * unit];
        const glow = g.createRadialGradient(x, y, 0, x, y, 2.6 * unit);
        glow.addColorStop(0, '#ffe9a0a0');
        glow.addColorStop(1, '#ffc94a00');
        g.fillStyle = glow;
        g.fillRect(x - 3 * unit, y - 3 * unit, 6 * unit, 6 * unit);
    }
}

export const game: GameDefinition = {
    title: 'Wrong Foot',
    cabinet: {
        panel: '#d98a3a',
        trim: '#0b2526',
        marquee: '#ffe9b8',
        buttons: ['#17807a', '#e5432f'],
    },
    instructions:
        'The dancing machines share one mind, and it learns how you move. The spotlight is where it thinks you will be next, and they all dance there. When the light has a gold ring it is sure of you. Turn the other way: they all stumble, and everything scores more until you are hit. Slide one thumb to walk and the other to aim, anywhere, also under the floor. Or use WASD and the arrow keys. Lead machines through the candles, and get the guests in lilac out.',
    floor: '#17494a',
    ticksPerSecond: TICKS_PER_SECOND,
    scene: floor,
    pilot,
    gun: { kind: 'bottle', command: 'pop' },
    mind: createMind,
    sprites: {
        pictures: {
            ...both(
                'hero',
                `<path d="M18 40h5v12h-5Zm8 0h5v12h-5Z" fill="#22313f"/><path d="M14 24c4-3 16-3 20 0l2 17-6 4-6-6-6 6-6-4Z" fill="#fffdf6"/><path d="M15 27 33 38l1 4-20-11Z" fill="#ffb92e"/><path d="m24 24-4-3v5Zm0 0 4-3v5Z" fill="#22313f"/><circle cx="24" cy="14" r="7.500" fill="#c98a62"/><path d="M16 14c-1-9 5-11 9-10 5 0 8 4 7 8-6 0-10-2-12-4 0 3-2 5-4 6Z" fill="#2b1b1b"/><circle cx="26" cy="15" r="1.100" fill="#2b1b1b"/><circle cx="30" cy="15" r="1.100" fill="#2b1b1b"/><g transform="rotate(35 38 28)"><path d="M35 24h6v14h-6Z" fill="#7ed08c"/><path d="M36.500 17h3v8h-3Z" fill="#7ed08c"/><path d="M36.500 16h3v4h-3Z" fill="#ffb92e"/></g>`,
            ),
            ...both(
                'waltzer',
                `${key(
                    33,
                    29,
                )}<path d="M24 22c8 0 12 14 14 28H10c2-14 6-28 14-28Z" fill="${CORAL}"/><path d="M24 22c8 0 12 14 14 28h-6c-1-12-4-24-8-28Z" fill="#d9583f"/><path d="M12 42c8 3 16 3 24 0l1 4c-8 3-18 3-26 0Z" fill="${BRASS}"/><circle cx="24" cy="14" r="9" fill="${CORAL}"/><path d="M16 11h17v7H16Z" fill="${DARK}"/><circle cx="21" cy="14.500" r="2" fill="${CREAM}"/><circle cx="29" cy="14.500" r="2" fill="${CREAM}"/><path d="M22 2h4v5h-4Z" fill="${BRASS}"/>`,
            ),
            ...both(
                'guest',
                `<path d="M24 22c7 0 11 14 14 28H10c3-14 7-28 14-28Z" fill="${LILAC}"/><path d="M24 22c-6 4-8 16-9 28h-5c3-14 7-28 14-28Z" fill="#fff"/><circle cx="24" cy="14" r="7.500" fill="#f3c7a6"/><path d="M15 17c-2-11 4-14 9-14s11 3 9 14c-2-4-4-7-9-7s-7 3-9 7Z" fill="#6b3f5e"/><circle cx="24" cy="4" r="3.500" fill="#6b3f5e"/><circle cx="21" cy="15" r="1.100" fill="#3a2036"/><circle cx="27" cy="15" r="1.100" fill="#3a2036"/><path d="M34 26l8-9" stroke="#f3c7a6" stroke-width="3" stroke-linecap="round"/>`,
                4,
            ),
            ...both(
                'puppet',
                `${key(
                    33,
                    29,
                )}<path d="M24 22c7 0 11 14 14 28H10c3-14 7-28 14-28Z" fill="#b58bf0"/><path d="M12 42c8 3 16 3 24 0l1 4c-8 3-18 3-26 0Z" fill="${CORAL}"/><circle cx="24" cy="14" r="8" fill="#f3c7a6"/><path d="M15 17c-2-11 4-14 9-14s11 3 9 14c-2-4-4-7-9-7s-7 3-9 7Z" fill="#6b3f5e"/><circle cx="21" cy="15" r="2.400" fill="${CORAL}"/><circle cx="28" cy="15" r="2.400" fill="${CORAL}"/>`,
                12,
            ),
            ...both(
                'winder',
                `<path d="M17 38h4v14h-4Zm10 0h4v14h-4Z" fill="#8c2f4e"/><path d="M15 20h18l2 22H13Z" fill="#c4446b"/><path d="M22 20h4v22h-4Z" fill="${BRASS}"/><path d="M15 3h18v15H15Z" fill="#c4446b"/><path d="M17 8h14v5H17Z" fill="${DARK}"/><path d="M19 9h10v3H19Z" fill="${CREAM}"/><path d="M36 24h4v20h-4Z" fill="${BRASS}"/><circle cx="33.500" cy="19" r="5" fill="none" stroke="${BRASS}" stroke-width="3.500"/><circle cx="42.500" cy="19" r="5" fill="none" stroke="${BRASS}" stroke-width="3.500"/>`,
                4,
            ),
            ...both(
                'doorman',
                `<path d="M9 20c5-4 25-4 30 0l2 31H7Z" fill="#3b2a5c"/><path d="M22 18h4v33h-4Z" fill="#5a4488"/><g fill="${BRASS}"><circle cx="18" cy="28" r="1.800"/><circle cx="18" cy="36" r="1.800"/><circle cx="30" cy="28" r="1.800"/><circle cx="30" cy="36" r="1.800"/><path d="M7 19h9v4H7Zm25 0h9v4h-9Z"/></g><path d="M16 8h16v10H16Z" fill="#a893d6"/><path d="M18 11h12v3H18Z" fill="${DARK}"/><path d="M14 2h20v6H14Z" fill="#3b2a5c"/><path d="M13 7h22v2.500H13Z" fill="${BRASS}"/>`,
                2,
            ),
            musicbox: svgPicture(
                56,
                56,
                `<ellipse cx="28" cy="52" rx="20" ry="3.500" fill="#04191a" opacity=".45"/><path d="M12 34h32v16H12Z" fill="${CORAL}"/><path d="M12 44h32v6H12Z" fill="#d9583f"/><ellipse cx="28" cy="34" rx="16" ry="4.500" fill="#ffc7a8"/><ellipse cx="28" cy="34" rx="11" ry="2.800" fill="${DARK}"/><path d="M28 34c1-9-3-11-9-18" fill="none" stroke="#c98f3d" stroke-width="6"/><circle cx="19" cy="15" r="13" fill="${BRASS}"/><circle cx="18" cy="14" r="9" fill="#a8702d"/><circle cx="17" cy="13" r="4" fill="${DARK}"/>`,
            ),
            note: svgPicture(
                32,
                32,
                `<circle cx="16" cy="16" r="15" fill="${CORAL}" opacity=".35"/><path d="M12 6 25 3v17a4.500 4 0 1 1-3-3.500V9l-7 2v13a4.500 4 0 1 1-3-3.500Z" fill="#fff" stroke="${CORAL}" stroke-width="1.500"/>`,
            ),
            candle: svgPicture(
                48,
                56,
                `<path d="M14 54h20l-6-6V34h10V24h-4v6h-8V22h-4v8h-8v-6h-4v10h10v14Z" fill="${BRASS}"/><path d="M10 15h4v9h-4Zm12-3h4v10h-4Zm12 3h4v9h-4Z" fill="#fff"/><g fill="#ffdf6b"><path d="M12 4c4 5 3 10 0 10s-4-5 0-10Zm12-4c5 6 3 12 0 12s-5-6 0-12Zm12 4c4 5 3 10 0 10s-4-5 0-10Z"/></g>`,
            ),
            flame0: svgPicture(
                40,
                48,
                '<path d="M20 1c10 13 17 18 15 31-2 9-8 14-15 14S6 41 5 32C4 22 12 18 20 1Z" fill="#ff9a2e" opacity=".8"/><path d="M20 17c6 8 9 12 8 18-1 6-4 9-8 9s-8-3-8-9c0-6 5-9 8-18Z" fill="#fff0a0"/>',
            ),
            flame1: svgPicture(
                40,
                48,
                '<path d="M15 2c5 10 18 16 19 29 0 9-7 15-14 15S5 41 6 31C7 20 16 16 15 2Z" fill="#ffb03a" opacity=".8"/><path d="M22 17c4 7 7 13 6 19-1 5-4 8-8 8s-8-4-7-10c1-7 8-9 9-17Z" fill="#fff0a0"/>',
            ),
            cork: svgPicture(
                20,
                20,
                '<circle cx="10" cy="10" r="8" fill="#ffe2ad"/><circle cx="10" cy="10" r="4" fill="#d99b52"/>',
            ),
            curtain: { ring: '#ff9d84', width: 0.14, arcs: 3, turns: 12 },
            light: glowPicture('#fff3cf', 0.5),
            sure: { ring: '#ffd257', width: 0.26, arcs: 4, turns: 5 },
            baffled: { ring: '#ffffffb0', width: 0.16, arcs: 9, turns: -14 },
            stars: svgPicture(
                48,
                20,
                '<path id="s" d="m8 3 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z" fill="#ffe27a"/><use href="#s" x="16" y="-2"/><use href="#s" x="32"/>',
            ),
            hurt: glowPicture('#ff6a55', 0.9),
        },
        kinds: {
            knock: null,
            missed: null,
            rest: null,
            ready: null,
            bottle: null,
            light: { pictures: ['light'], size: 1.25 },
            candle: { pictures: ['candle'], size: 2.6 },
            curtain: { pictures: ['curtain'], size: 1.2 },
            guest: { pictures: sways('guest'), every: 9, size: 1.9 },
            waltzer: { pictures: sways('waltzer'), every: 7, size: 1.85 },
            puppet: { pictures: sways('puppet'), every: 4, size: 1.9 },
            winder: { pictures: sways('winder'), every: 8, size: 1.95 },
            musicbox: { pictures: ['musicbox'], size: 1.35 },
            doorman: { pictures: sways('doorman'), every: 12, size: 1.55 },
            hero: {
                pictures: sways('hero'),
                every: 6,
                size: 2.2,
                faces: 'right',
            },
            flame: { pictures: ['flame0', 'flame1'], every: 3, size: 1.1 },
            note: { pictures: ['note'], size: 2.6 },
            cork: { pictures: ['cork'], size: 1.9 },
        },
        statuses: {
            sure: { pictures: ['sure'], size: 1 },
            baffled: { pictures: ['baffled'], size: 1 },
            dizzy: { pictures: ['stars'], size: 1.5 },
            bumped: { pictures: ['hurt'], size: 2.4 },
        },
    },
    trails: { cork: { color: '#ffe2ad', seconds: 0.12, width: 0.2 } },
    bursts: {
        bursts: {
            springs: {
                colors: [BRASS, CORAL, CREAM],
                count: 9,
                speed: 8,
                seconds: 0.5,
                falls: 12,
            },
            crash: {
                colors: [BRASS, CORAL, CREAM, DARK],
                count: 26,
                speed: 11,
                seconds: 0.8,
                falls: 12,
                ring: 3,
                shake: 0.25,
            },
            out: {
                colors: [LILAC, '#ffffff'],
                count: 10,
                speed: 6,
                seconds: 0.9,
                says: '+{score}',
            },
            fooled: {
                colors: ['#ffd257', CREAM],
                count: 24,
                speed: 13,
                seconds: 1.1,
                ring: 12,
                says: 'Wrong foot!',
                shake: 0.2,
            },
            hurt: {
                colors: ['#ff6a55', '#ffffff'],
                count: 16,
                speed: 9,
                shake: 0.6,
            },
        },
        cues: [
            { on: 'defeat', who: 'crowd', burst: 'springs' },
            { on: 'defeat', who: 'musicbox', burst: 'crash' },
            { on: 'counter', counter: 'saved', at: 'hero', burst: 'out' },
            { on: 'status', status: 'baffled', burst: 'fooled' },
            { on: 'status', status: 'bumped', burst: 'hurt' },
        ],
    },
    sound: {
        sounds: {
            // A cork: low and short, with a little breath behind it.
            pop: [
                {
                    wave: 'sine',
                    notes: [190],
                    slide: 0.45,
                    seconds: 0.05,
                    volume: 0.28,
                },
                {
                    wave: 'noise',
                    notes: [700],
                    slide: 0.4,
                    seconds: 0.03,
                    volume: 0.08,
                },
            ],
            springs: [
                {
                    wave: 'triangle',
                    notes: [330, 494, 392],
                    slide: 0.6,
                    seconds: 0.16,
                    volume: 0.2,
                },
                {
                    wave: 'noise',
                    notes: [1800],
                    slide: 0.3,
                    seconds: 0.08,
                    volume: 0.1,
                },
            ],
            crash: {
                wave: 'noise',
                notes: [320],
                slide: 0.3,
                seconds: 0.5,
                volume: 0.45,
            },
            whoosh: {
                wave: 'noise',
                notes: [420],
                slide: 2,
                seconds: 0.18,
                volume: 0.12,
            },
            out: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.25 },
            // It is sure of you: two notes that ask for an answer.
            sure: {
                wave: 'triangle',
                notes: [392, 587],
                seconds: 0.22,
                volume: 0.22,
            },
            fooled: [
                {
                    wave: 'triangle',
                    notes: [784, 659, 988, 1175],
                    seconds: 0.4,
                    volume: 0.35,
                },
                {
                    wave: 'sine',
                    notes: [220],
                    slide: 0.4,
                    seconds: 0.5,
                    volume: 0.3,
                },
            ],
            wound: {
                wave: 'square',
                notes: [175, 208, 165],
                seconds: 0.35,
                volume: 0.12,
            },
            hurt: {
                wave: 'noise',
                notes: [260],
                slide: 0.4,
                seconds: 0.3,
                volume: 0.5,
            },
            won: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'cork', sound: 'pop' },
            { on: 'spawn', who: 'puppet', sound: 'wound' },
            { on: 'spawn', who: 'flame', sound: 'whoosh' },
            { on: 'defeat', who: 'crowd', sound: 'springs' },
            { on: 'defeat', who: 'musicbox', sound: 'crash' },
            { on: 'counter', counter: 'saved', sound: 'out' },
            { on: 'status', status: 'sure', sound: 'sure' },
            { on: 'status', status: 'baffled', sound: 'fooled' },
            { on: 'status', status: 'bumped', sound: 'hurt' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Times', counter: 'flair', color: '#ffd257' },
        { label: 'Hearts', counter: 'hearts', color: '#ff6a55', low: 1 },
        { label: 'Guests', of: 'guest', color: LILAC },
        { label: 'Machines', of: 'party', color: CORAL },
    ],
    bot: showOff,
    levels,
    spec: specFor(1),
};
