/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import { glowPicture, paintSky } from '../../src/gamespec/scenery';
import type { GameSpec } from '../../src/gamespec/spec';
import { type Look, svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { CELL, SPIDERS, TICKS_PER_SECOND, levels, pilot } from './spec';

/** The moth from above, going to the right. `open` is how far its wings are out. */
const moth = (open: number) => {
    const wing = `<g transform="scale(1 ${open})"><path d="M36-3C40-22 34-30 25-29 13-28 8-18 14-10c4 5 13 8 22 7Z" fill="#f6e3c5"/><path d="M34-6C36-20 32-26 25-25c-7 1-11 7-8 12 3 4 10 7 17 7Z" fill="#e9b98f"/><circle cx="24" cy="-17" r="4.500" fill="#8a4f6d"/><circle cx="24" cy="-17" r="2" fill="#ffe9b8"/><path d="M22-4C12-12 3-9 3-3c0 4 9 5 19 3Z" fill="#e9b98f"/></g>`;
    return svgPicture(
        60,
        60,
        `<g transform="translate(2 30)">${wing}<g transform="scale(1 -1)">${wing}</g><path d="M8 0c4-5 24-7 33-4 4 1 5 3 5 4s-1 3-5 4C32 7 12 5 8 0Z" fill="#fff6e4"/><path d="M15-3v6M21-4v8M27-4.500v9" stroke="#d9a47e" stroke-width="2"/><path d="M44-2c4-5 7-7 11-7M44 2c4 5 7 7 11 7" stroke="#fff6e4" stroke-width="1.800" fill="none"/></g>`,
    );
};

/** A spider from above, going to the right, with its legs at one of two steps. */
const spider = (body: string, mark: string, step: number) => {
    const legs = [-1, 1]
        .map((side) =>
            [16, 22, 28, 34]
                .map((x, i) => {
                    const swing = (i % 2 ? step : -step) * side;
                    const out = (i - 1.5) * 9 + swing;
                    return `M${x + 2} 30 ${x + out * 0.6} ${30 + side * 15} ${
                        x + out
                    } ${30 + side * 26}`;
                })
                .join(''),
        )
        .join('');
    return svgPicture(
        60,
        60,
        `<path d="${legs}" stroke="${body}" stroke-width="2.800" fill="none" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="19" cy="30" rx="14" ry="11.500" fill="${body}"/><path d="M8 30c5-6 12-6 17 0-5 6-12 6-17 0Z" fill="${mark}"/><circle cx="37" cy="30" r="8" fill="${body}"/><circle cx="41" cy="26.500" r="2.200" fill="#ffe9b8"/><circle cx="41" cy="33.500" r="2.200" fill="#ffe9b8"/>`,
    );
};

const post = (glass: string) =>
    svgPicture(
        44,
        44,
        `<path d="M14 3h16l11 11v16L30 41H14L3 30V14Z" fill="#2a2440"/><path d="M16 8h12l8 8v12l-8 8H16l-8-8V16Z" fill="${glass}"/><path d="M22 8v28M8 22h28" stroke="#2a2440" stroke-width="2.500"/><circle cx="22" cy="22" r="5" fill="#2a2440"/>`,
    );

/** Paves the paths and clips the hedges round, from the walls in the level's rules. */
function scene(g: CanvasRenderingContext2D, u: number, spec: GameSpec) {
    const { width, height } = spec.arena;
    paintSky(g, ['#39457a', '#47497f', '#5a4d80']);
    const random = randomFrom(4, 'garden');
    const walls = spec.spawns.filter(({ kind }) => kind === 'hedge');
    const taken = new Set(walls.map(({ at }) => `${at.x},${at.y}`));
    // Flagstones, a little uneven.
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            g.fillStyle = random.next() < 0.5 ? '#ffffff0a' : '#0000000d';
            g.fillRect((x + 0.05) * u, (y + 0.05) * u, 0.9 * u, 0.9 * u);
        }
    /** All hedges at once, each joined to those beside it. */
    const hedges = (color: string, thick: number, dx: number, dy: number) => {
        g.strokeStyle = color;
        g.lineWidth = thick * u;
        g.lineCap = 'round';
        g.beginPath();
        for (const { at } of walls) {
            const x = (at.x + dx) * u;
            const y = (at.y + dy) * u;
            g.moveTo(x, y);
            g.lineTo(x, y);
            if (taken.has(`${at.x + CELL},${at.y}`)) {
                g.moveTo(x, y);
                g.lineTo(x + CELL * u, y);
            }
            if (taken.has(`${at.x},${at.y + CELL}`)) {
                g.moveTo(x, y);
                g.lineTo(x, y + CELL * u);
            }
        }
        g.stroke();
    };
    hedges('#1d1c40', 1.5, 0.16, 0.3);
    hedges('#17403f', 1.45, 0, 0);
    hedges('#22605a', 1.15, -0.05, -0.1);
    hedges('#35806b', 0.6, -0.12, -0.22);
    // Leaves, and here and there a night flower.
    for (const { at } of walls)
        for (let i = 0; i < 5; i++) {
            const flower = random.next() < 0.07;
            g.fillStyle = flower
                ? '#f3b6c8'
                : ['#4f9d7c', '#1b524d', '#2c7466'][i % 3];
            g.beginPath();
            g.arc(
                (at.x + (random.next() - 0.5) * 1.1) * u,
                (at.y + (random.next() - 0.55) * 1.1) * u,
                (flower ? 0.17 : 0.1) * u,
                0,
                Math.PI * 2,
            );
            g.fill();
        }
}

const RUST = ['#5a2338', '#e0705a'] as const;
const PLUM = ['#33244f', '#b48ae0'] as const;
const ROSE = ['#6b2a55', '#f5a3c0'] as const;
const TEAL = ['#1c4854', '#6fd0c4'] as const;
const PALE = ['#7d86b8', '#e8f0ff'] as const;

export const game: GameDefinition = {
    title: 'Moth Hour',
    cabinet: {
        panel: '#8a72c9',
        trim: '#1c1b3a',
        marquee: '#ffe9a3',
        buttons: ['#e8842a', '#ffe28a'],
    },
    instructions:
        'Slide the way you want to go. The moth takes the next turn that way. Gather all the pollen before the spiders catch you. Each has its own way to hunt: the red one follows you, the pink one cuts you off, the teal one comes from the other side, and the purple one is shy up close. Touch a lamp to light it. Spiders are helpless in its glow, and only there, so lead them into it and then turn around.',
    floor: '#232447',
    ticksPerSecond: TICKS_PER_SECOND,
    scene,
    pilot,
    sprites: {
        pictures: {
            moth0: moth(1),
            moth1: moth(0.72),
            moth2: moth(0.4),
            hunter0: spider(...RUST, 4),
            hunter1: spider(...RUST, -4),
            ambusher0: spider(...ROSE, 4),
            ambusher1: spider(...ROSE, -4),
            flanker0: spider(...TEAL, 4),
            flanker1: spider(...TEAL, -4),
            loner0: spider(...PLUM, 4),
            loner1: spider(...PLUM, -4),
            pale0: spider(...PALE, 2),
            pale1: spider(...PALE, -2),
            husk: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="11" fill="#e8f0ff" opacity=".85"/><path d="M10 14c7 4 13 4 20 0M9 21c7 4 15 4 22 0M12 28c5 2 11 2 16 0" stroke="#9aa6d6" stroke-width="1.800" fill="none"/>',
            ),
            pollen: glowPicture('#ffe39a', 1),
            lamp: post('#6d6a96'),
            lit: post('#ffe9a8'),
            spent: post('#3d3a60'),
            glow: glowPicture('#ffd98a', 0.62),
            web: svgPicture(
                60,
                60,
                '<path d="M30 3v54M3 30h54M11 11l38 38M49 11 11 49" stroke="#dfe6ff" stroke-width="1.300" opacity=".6"/><path d="M30 12 43 17 48 30 43 43 30 48 17 43 12 30 17 17ZM30 21l6 3 3 6-3 6-6 3-6-3-3-6 3-6Z" stroke="#dfe6ff" stroke-width="1.300" fill="none" opacity=".6"/>',
            ),
            bloom: svgPicture(
                48,
                48,
                `${[0, 72, 144, 216, 288]
                    .map(
                        (a) =>
                            `<path transform="rotate(${a} 24 24)" d="M24 24C15 16 17 4 24 2c7 2 9 14 0 22Z" fill="#ffd3df"/>`,
                    )
                    .join(
                        '',
                    )}<circle cx="24" cy="24" r="6" fill="#ffc46b"/><circle cx="24" cy="24" r="2.500" fill="#d9704f"/>`,
            ),
            bitten: glowPicture('#ff6a6a', 0.8),
        },
        kinds: {
            knock: null,
            hedge: null,
            glow: { pictures: ['glow'], size: 1.15 },
            web: { pictures: ['web'], size: 1.3 },
            pollen: { pictures: ['pollen'], size: 1.5 },
            lamp: { pictures: ['lamp'], size: 1.05 },
            lit: { pictures: ['lit'], size: 1.15 },
            spent: { pictures: ['spent'], size: 1.05 },
            bloom: { pictures: ['bloom'], size: 1.15 },
            dusk: null,
            ...Object.fromEntries(
                SPIDERS.flatMap((id): [string, Look][] => [
                    [`${id}Husk`, { pictures: ['husk'], size: 1.3 }],
                    [
                        id,
                        {
                            pictures: [`${id}0`, `${id}1`],
                            every: 4,
                            size: 1.65,
                            heads: true,
                        },
                    ],
                ]),
            ),
            moth: {
                pictures: ['moth0', 'moth1', 'moth2', 'moth1'],
                every: 2,
                size: 2,
                heads: true,
            },
        },
        statuses: {
            dazzled: { pictures: ['pale0', 'pale1'], size: 1.7 },
            bitten: { pictures: ['bitten'], size: 2.6 },
        },
    },
    bursts: {
        bursts: {
            lit: {
                colors: ['#ffe9a8', '#ffc46b'],
                count: 22,
                speed: 9,
                ring: 5,
                seconds: 0.7,
            },
            eaten: {
                colors: ['#ffffff', '#c9d4ff'],
                count: 18,
                speed: 8,
                says: '+{score}',
                seconds: 1,
            },
            bloom: {
                colors: ['#ffd3df', '#ffc46b'],
                count: 18,
                speed: 7,
                says: '+{score}',
                seconds: 1,
            },
            bitten: { colors: ['#ff8a7a', '#f6e3c5'], count: 18, shake: 0.5 },
        },
        cues: [
            { on: 'spawn', who: 'glow', burst: 'lit' },
            { on: 'remove', who: 'spider', burst: 'eaten' },
            { on: 'remove', who: 'bloom', burst: 'bloom' },
            { on: 'status', status: 'bitten', burst: 'bitten' },
        ],
    },
    sound: {
        sounds: {
            // Very short and soft, because there are a hundred of them.
            pollen: {
                wave: 'sine',
                notes: [520],
                slide: 1.2,
                seconds: 0.045,
                volume: 0.12,
            },
            lit: {
                wave: 'triangle',
                notes: [330, 494, 659],
                seconds: 0.45,
                volume: 0.45,
            },
            eaten: {
                wave: 'triangle',
                notes: [392, 523, 784],
                seconds: 0.28,
                volume: 0.45,
            },
            bloom: { wave: 'sine', notes: [587, 740, 880], seconds: 0.35 },
            bitten: {
                wave: 'triangle',
                notes: [196, 131],
                slide: 0.6,
                seconds: 0.4,
                volume: 0.6,
            },
            won: {
                wave: 'triangle',
                notes: [330, 415, 494, 659],
                seconds: 0.8,
            },
            lost: { wave: 'sine', notes: [294, 233, 165], seconds: 1 },
        },
        cues: [
            { on: 'remove', who: 'pollen', sound: 'pollen' },
            { on: 'spawn', who: 'glow', sound: 'lit' },
            { on: 'remove', who: 'spider', sound: 'eaten' },
            { on: 'remove', who: 'bloom', sound: 'bloom' },
            { on: 'status', status: 'bitten', sound: 'bitten' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Pollen', of: 'pollen', color: '#ffe39a' },
        { label: 'Lives', counter: 'lives', color: '#ff8a7a', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
