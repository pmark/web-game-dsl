/** How it looks and sounds. The rules are in `spec.ts`, and how the rivals think in `rival.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import type { GameSpec } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import { champion } from './bot';
import { createRivals } from './rival';
import {
    LEVELS,
    MIDDLE,
    REACH,
    SIZE,
    TICKS_PER_SECOND,
    pilot,
    specFor,
} from './spec';

const SEA = '#1d6c97';
const INK = '#1c2340';

/** Someone round, in a square of 60, with a soft shadow. */
const round = (shapes: string) =>
    svgPicture(
        60,
        60,
        `<ellipse cx="30" cy="51" rx="22" ry="7" fill="#1a4a70" opacity=".25"/>${shapes}`,
    );
const eyes = (left: number, right: number, y: number, r = 3) =>
    `<circle cx="${left}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${right}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${
        left + 1
    }" cy="${y - 1}" r="1" fill="#fff"/><circle cx="${right + 1}" cy="${
        y - 1
    }" r="1" fill="#fff"/>`;
/** Two brows that slope down to the middle. */
const brows = (y: number, wide = 11) =>
    `<path d="M${30 - wide} ${y - 3}l8 4m${
        2 * wide - 8
    } -4-8 4" stroke="${INK}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
const tusks = (y: number, long: number) =>
    `<path d="M24 ${y}l1 ${long} 3-${long}Zm8 0 3 ${long} 1-${long}Z" fill="#fff" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"/>`;

/** The only one in red, with a hat, a white edge and light around it. */
const hero = (foot: number) =>
    round(
        `<path d="M${20 - foot} 52h9m${
            2 + 2 * foot
        } 0h9" stroke="#ffb01f" stroke-width="5" stroke-linecap="round"/><circle cx="30" cy="31" r="22" fill="#e8342c" stroke="#fff" stroke-width="5"/><circle cx="30" cy="31" r="22" fill="#e8342c" stroke="${INK}" stroke-width="2"/><path d="M9 34c-5 3-6 9-3 12m45-12c5 3 6 9 3 12" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/><ellipse cx="30" cy="29" rx="15" ry="13" fill="#fff"/>${eyes(
            24,
            36,
            27,
            3.2,
        )}<path d="M25 32h10l-5 7Z" fill="#ffb01f" stroke="${INK}" stroke-width="1.200" stroke-linejoin="round"/><path d="M12 20c3-16 33-16 36 0Z" fill="#ffd23c" stroke="${INK}" stroke-width="2"/><circle cx="30" cy="6" r="4.500" fill="#fff" stroke="${INK}" stroke-width="1.500"/>`,
    );
const seal = round(
    `<path d="M10 43c-6 2-8 6-6 9 6 0 9-3 10-6m36-3c6 2 8 6 6 9-6 0-9-3-10-6" fill="#b9c9d6"/><circle cx="30" cy="31" r="23" fill="#d3e0ea" stroke="#8da5b8" stroke-width="2"/><ellipse cx="30" cy="38" rx="11" ry="8" fill="#eef5fa"/>${eyes(
        21,
        39,
        29,
    )}<ellipse cx="30" cy="34" rx="3.500" ry="2.500" fill="#4a5b72"/>`,
);
const pup = round(
    `<circle cx="30" cy="31" r="23" fill="#a184d8" stroke="${INK}" stroke-width="2"/><ellipse cx="30" cy="38" rx="13" ry="9" fill="#d9c8f5"/>${tusks(
        42,
        6,
    )}${eyes(21, 39, 28)}${brows(
        21,
    )}<ellipse cx="30" cy="34" rx="4" ry="2.500" fill="${INK}"/>`,
);
const bull = round(
    `<circle cx="30" cy="31" r="24" fill="#6a4aa6" stroke="${INK}" stroke-width="2.500"/><ellipse cx="30" cy="38" rx="16" ry="10" fill="#c3a9ec"/>${tusks(
        42,
        13,
    )}${eyes(20, 40, 27, 3)}${brows(
        20,
        13,
    )}<ellipse cx="30" cy="33" rx="5" ry="3" fill="${INK}"/>`,
);
/** Narrow eyes behind a mask, looking sideways. */
const sly = round(
    `<path d="m11 18-3-14 14 7m27 7 3-14-14 7" fill="#8b2f86" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="30" cy="31" r="22" fill="#8b2f86" stroke="${INK}" stroke-width="2"/><path d="M9 27c10-7 32-7 42 0-4 8-14 8-21 3-7 5-17 5-21-3Z" fill="${INK}"/><path d="m15 25 12 4c-5 3-10 2-12-4Zm30 0-12 4c5 3 10 2 12-4Z" fill="#fff27a"/><path d="M20 40c7 6 15 5 20-3" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/><ellipse cx="30" cy="36" rx="3" ry="2" fill="#ffb3e8"/>`,
);
const boss = round(
    `<circle cx="30" cy="32" r="25" fill="#3d2a75" stroke="${INK}" stroke-width="2"/><ellipse cx="30" cy="39" rx="17" ry="10" fill="#a78fd8"/>${tusks(
        43,
        14,
    )}${eyes(20, 40, 29, 3)}${brows(
        23,
        14,
    )}<ellipse cx="30" cy="35" rx="5" ry="3" fill="${INK}"/><path d="m14 15 1-13 8 7 7-9 7 9 8-7 1 13Z" fill="#ffd23c" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/>`,
);
/** In the upper part of a tall square, so that it stands over a head. */
const over = (shapes: string) => svgPicture(120, 120, shapes);
const arrow = (y: number) =>
    over(
        `<path d="M50 ${y}h20v16h13L60 ${y + 36} 37 ${
            y + 16
        }h13Z" fill="#ffd23c" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
    );
const alarm = (y: number) =>
    over(
        `<path d="M54 ${y}h12l-3 17h-6Z" fill="#ff4b3a" stroke="#fff" stroke-width="2.500"/><circle cx="60" cy="${
            y + 23
        }" r="4.500" fill="#ff4b3a" stroke="#fff" stroke-width="2.500"/>`,
    );
const fish = svgPicture(
    60,
    40,
    `<path d="m16 20-14-11v22Z" fill="#ff9d2e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><ellipse cx="34" cy="20" rx="22" ry="14" fill="#ffb347" stroke="${INK}" stroke-width="2"/><circle cx="46" cy="16" r="3" fill="${INK}"/><path d="M30 12c4 5 4 11 0 16" stroke="#d97a1a" stroke-width="2.500" fill="none"/>`,
);
/** A prize, on a gold coin. */
const prize = (shapes: string) =>
    svgPicture(
        60,
        60,
        `<circle cx="30" cy="30" r="27" fill="#fff3b8" stroke="#f0a91c" stroke-width="5"/>${shapes}`,
    );
const star = prize(
    `<path d="m30 10 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2Z" fill="#ffc91f" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
);
const horn = prize(
    `<path d="M14 25h9l18-11v32L23 35h-9Z" fill="#2f9fe0" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M46 23c4 4 4 10 0 14" stroke="${INK}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
);
const ball = `<circle cx="30" cy="30" r="25" fill="#fff" stroke="#6fa9cf" stroke-width="3"/><path d="M16 38c5 9 17 11 25 4" stroke="#bcd9ea" stroke-width="5" stroke-linecap="round" fill="none"/>`;
const snow = prize(
    `<g transform="translate(9 14) scale(.42)">${ball}</g><g transform="translate(26 20) scale(.42)">${ball}</g>`,
);
const crack = svgPicture(
    60,
    60,
    `<g fill="none" stroke="#2f7fae" stroke-linecap="round" stroke-linejoin="round"><path d="M30 30 18 20 6 23M30 30l4-15 12-9M30 30l15 5 10-3M30 30l-5 14 6 12" stroke-width="3"/><path d="m18 20-3-10m30 25 6 12M25 44l-12 4" stroke-width="2"/></g>`,
);
const hole = svgPicture(
    60,
    60,
    `<circle cx="30" cy="30" r="29" fill="#bfe3f2"/><circle cx="30" cy="31" r="26" fill="#0f4b70"/><circle cx="30" cy="34" r="22" fill="${SEA}"/><path d="M18 34c4-3 8 3 12 0s8 3 12 0" stroke="#7cc4de" stroke-width="2" fill="none"/>`,
);

/** How far from the middle the ice goes, this way. */
function rim(sea: GameSpec['spawns'], angle: number) {
    const [x, y] = [Math.cos(angle), Math.sin(angle)];
    let far = SIZE / 2;
    for (const { at } of sea) {
        const [dx, dy] = [at.x - MIDDLE.x, at.y - MIDDLE.y];
        const along = dx * x + dy * y;
        const beside = dx * y - dy * x;
        if (along > 0 && Math.abs(beside) < REACH)
            far = Math.min(far, along - Math.sqrt(REACH ** 2 - beside ** 2));
    }
    return far;
}

/** The sea and the ice, seen from above. */
function scene(g: CanvasRenderingContext2D, unit: number, spec: GameSpec) {
    g.save();
    g.scale(unit, unit);
    const corner = MIDDLE.x - SIZE / 2;
    g.translate(-corner, -corner);
    g.fillStyle = SEA;
    g.fillRect(corner, corner, SIZE, SIZE);
    g.strokeStyle = '#3f8fb6';
    g.lineWidth = 0.12;
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
        const [x, y] = [
            corner + ((i * 7.31) % SIZE),
            corner + ((i * 4.57) % SIZE),
        ];
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 0.4, y - 0.3, x + 0.8, y);
        g.stroke();
    }
    const sea = spec.spawns.filter(({ kind }) => kind === 'sea');
    const edge = Array.from({ length: 360 }, (_, i) => {
        const angle = (i / 180) * Math.PI;
        // A little farther than the rules, so that nobody falls through ice.
        const far = rim(sea, angle) + 0.15;
        return [far * Math.cos(angle), far * Math.sin(angle)] as const;
    });
    const sheet = (down: number, color: string) => {
        g.beginPath();
        for (const [x, y] of edge) g.lineTo(MIDDLE.x + x, MIDDLE.y + y + down);
        g.closePath();
        g.fillStyle = color;
        g.fill();
    };
    sheet(0.75, '#15567c');
    sheet(0.45, '#8cc9e2');
    sheet(0, '#e6f6fc');
    g.clip();
    const ring = (far: number, color: string, wide: number) => {
        g.beginPath();
        g.arc(MIDDLE.x, MIDDLE.y, far, 0, Math.PI * 2);
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.stroke();
    };
    ring(8.6, '#f3b9b4', 0.35);
    ring(4, '#c4e4f1', 0.3);
    // What skates leave.
    g.lineWidth = 0.07;
    g.strokeStyle = '#c4e2ee';
    for (let i = 0; i < 34; i++) {
        const [x, y] = [
            corner + ((i * 5.77) % SIZE),
            corner + ((i * 9.13) % SIZE),
        ];
        g.beginPath();
        g.arc(x, y, 1.5 + (i % 4), i, i + 0.9);
        g.stroke();
    }
    g.restore();
}

export const game: GameDefinition = {
    title: 'Ring Out',
    instructions:
        'You are the red penguin. Slide your thumb to skate, and bump every purple rival into the sea. Eat fish to grow. When a rival glares, get out of its way!',
    ticksPerSecond: TICKS_PER_SECOND,
    cabinet: {
        panel: '#e0483c',
        trim: '#1c2340',
        marquee: '#dff4ff',
        buttons: ['#ffc91f', '#2f9fe0'],
    },
    floor: SEA,
    // The view never moves, so this is drawn once and costs no frame, unlike a `ground`.
    scene,
    view: { width: SIZE, height: SIZE, follows: 'pole' },
    pilot,
    mind: createRivals,
    sprites: {
        pictures: {
            hero0: hero(0),
            hero1: hero(3),
            seal,
            pup,
            bull,
            sly,
            boss,
            arrow0: arrow(2),
            arrow1: arrow(7),
            alarm0: alarm(3),
            alarm1: alarm(7),
            fish,
            star,
            horn,
            snow,
            ball: svgPicture(60, 60, ball),
            crack,
            hole,
            water: { circle: SEA },
            wave: { ring: '#ffd23c', width: 0.5, rings: 2 },
            roar: { ring: '#8b2f86', width: 0.5, rings: 2 },
            gleam: { ring: '#ffd23c', width: 0.2, arcs: 5, turns: 6 },
        },
        kinds: {
            crack: { pictures: ['crack'], size: 1.1 },
            melt: { pictures: ['water'], size: 1.12 },
            hole: { pictures: ['hole'], size: 1.1 },
            seal: { pictures: ['seal'], size: 1.15 },
            fish: { pictures: ['fish'], size: 1.7, faces: 'right' },
            star: { pictures: ['star'], size: 1.35 },
            horn: { pictures: ['horn'], size: 1.35 },
            snow: { pictures: ['snow'], size: 1.35 },
            pup: { pictures: ['pup'], size: 1.15 },
            bull: { pictures: ['bull'], size: 1.15 },
            sly: { pictures: ['sly'], size: 1.2 },
            boss: { pictures: ['boss'], size: 1.15 },
            // Last, so that nothing ever covers them.
            hero: {
                pictures: ['hero0', 'hero1'],
                every: 3,
                size: 1.25,
                glow: '#ffe14a',
            },
            snowball: { pictures: ['ball'], size: 1.3 },
            iceball: { pictures: ['ball'], size: 1.3 },
            blast: { pictures: ['wave'] },
            roar: { pictures: ['roar'] },
            pole: null,
            sea: null,
            bump: null,
            slam: null,
            beat: null,
        },
        statuses: {
            you: { pictures: ['arrow0', 'arrow1'], every: 5, size: 2.7 },
            angry: { pictures: ['alarm0', 'alarm1'], every: 2, size: 2.4 },
            giant: { pictures: ['gleam'], size: 1.25 },
        },
    },
    tally: [
        { label: 'Lives', counter: 'lives', color: '#e8342c', low: 1 },
        { label: 'Rivals', of: 'rival', color: '#a184d8' },
        { label: 'Score', counter: 'score' },
    ],
    score: 'score',
    bursts: {
        bursts: {
            bump: {
                colors: ['#fff', '#cfe9f5'],
                count: 6,
                speed: 5,
                seconds: 0.3,
            },
            slam: {
                colors: ['#fff27a', '#fff', '#ff9d2e'],
                count: 14,
                speed: 11,
                ring: 1.8,
                seconds: 0.4,
                shake: 0.3,
            },
            splash: {
                colors: ['#dff4ff', '#7cc4de', '#fff'],
                count: 22,
                speed: 8,
                falls: 18,
                ring: 1.8,
                seconds: 0.8,
            },
            gulp: {
                colors: ['#ffb347', '#fff'],
                count: 8,
                speed: 5,
                seconds: 0.4,
            },
            points: { colors: ['#e8342c'], says: '+{score}', seconds: 1.1 },
            boom: {
                colors: ['#ffd23c', '#fff', '#2f9fe0'],
                count: 30,
                speed: 16,
                ring: 6,
                seconds: 0.6,
                shake: 0.6,
            },
            ouch: {
                colors: ['#e8342c', '#dff4ff'],
                count: 36,
                speed: 10,
                falls: 18,
                ring: 3,
                seconds: 1,
                shake: 0.5,
            },
        },
        cues: [
            { on: 'spawn', who: 'bump', burst: 'bump' },
            { on: 'spawn', who: 'slam', burst: 'slam' },
            { on: 'remove', who: 'seal', burst: 'splash' },
            { on: 'remove', who: 'rival', burst: 'splash' },
            { on: 'remove', who: 'fish', burst: 'gulp' },
            { on: 'spawn', who: 'beat', burst: 'points' },
            { on: 'spawn', who: 'blast', burst: 'boom' },
            { on: 'spawn', who: 'roar', burst: 'boom' },
            { on: 'remove', who: 'hero', burst: 'ouch' },
        ],
    },
    sound: {
        sounds: {
            bump: {
                wave: 'triangle',
                notes: [260],
                slide: 0.6,
                seconds: 0.07,
                volume: 0.16,
            },
            slam: {
                wave: 'square',
                notes: [170],
                slide: 0.4,
                seconds: 0.14,
                volume: 0.14,
            },
            splash: {
                wave: 'noise',
                notes: [900],
                slide: 0.4,
                seconds: 0.35,
                volume: 0.2,
            },
            combo: {
                wave: 'sine',
                notes: [620, 930],
                seconds: 0.18,
                volume: 0.18,
            },
            gulp: {
                wave: 'sine',
                notes: [330],
                slide: 2,
                seconds: 0.12,
                volume: 0.2,
            },
            grow: {
                wave: 'triangle',
                notes: [262, 392, 523],
                slide: 1.2,
                seconds: 0.4,
                volume: 0.22,
            },
            boom: {
                wave: 'noise',
                notes: [160],
                slide: 0.4,
                seconds: 0.5,
                volume: 0.32,
            },
            glare: {
                wave: 'square',
                notes: [196, 185],
                seconds: 0.2,
                volume: 0.08,
            },
            crack: {
                wave: 'noise',
                notes: [2400],
                slide: 0.3,
                seconds: 0.09,
                volume: 0.1,
            },
            fall: {
                wave: 'triangle',
                notes: [520],
                slide: 0.3,
                seconds: 0.5,
                volume: 0.24,
            },
            win: {
                wave: 'square',
                notes: [523, 659, 784, 1047],
                seconds: 0.7,
                volume: 0.16,
            },
            over: {
                wave: 'triangle',
                notes: [392, 330, 262],
                seconds: 0.8,
                volume: 0.22,
            },
        },
        cues: [
            { on: 'spawn', who: 'bump', sound: 'bump' },
            { on: 'spawn', who: 'slam', sound: 'slam' },
            { on: 'remove', who: 'seal', sound: 'splash' },
            { on: 'remove', who: 'rival', sound: 'splash' },
            { on: 'spawn', who: 'beat', sound: 'combo' },
            { on: 'remove', who: 'fish', sound: 'gulp' },
            { on: 'status', status: 'giant', sound: 'grow' },
            { on: 'spawn', who: 'blast', sound: 'boom' },
            { on: 'spawn', who: 'roar', sound: 'boom' },
            { on: 'status', status: 'angry', sound: 'glare' },
            { on: 'spawn', who: 'crack', sound: 'crack' },
            { on: 'remove', who: 'hero', sound: 'fall' },
            { on: 'won', sound: 'win' },
            { on: 'lost', sound: 'over' },
        ],
    },
    bot: champion,
    spec: specFor(1),
    next: (level) => (level <= LEVELS ? specFor(level) : undefined),
};
