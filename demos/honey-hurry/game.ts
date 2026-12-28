/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper } from './bot';
import { LEVELS, WARNING, specFor } from './spec';

const bee = (wing: number, more = '') =>
    svgPicture(
        48,
        40,
        `<ellipse cx="18" cy="${wing}" rx="9" ry="7" fill="#e1f5e9" stroke="#53726b" stroke-width="1.5"/><ellipse cx="30" cy="${wing}" rx="9" ry="7" fill="#fffce2" stroke="#53726b" stroke-width="1.5"/><ellipse cx="24" cy="25" rx="18" ry="12" fill="#ffca54" stroke="#382e2a" stroke-width="2"/><path d="M17 15v20m9-21v23" stroke="#382e2a" stroke-width="5"/><circle cx="35" cy="23" r="2.5" fill="#382e2a"/><path d="m6 25-5 2 5 2" fill="#382e2a"/>${more}`,
    );
const crown =
    '<path d="m29 14-2-10 5 4 4-6 3 7 6-2-4 9Z" fill="#fff06b" stroke="#8a4b12" stroke-width="1.500"/>';
const petals = Array.from(
    { length: 6 },
    (_, i) =>
        `<ellipse cx="20" cy="10" rx="7" ry="9" transform="rotate(${
            i * 60
        } 20 20)"/>`,
).join('');
const bloom = (petal: string, edge: string, heart: string) =>
    svgPicture(
        40,
        40,
        `<g fill="${petal}" stroke="${edge}" stroke-width="1">${petals}</g><circle cx="20" cy="20" r="7" fill="${heart}"/><circle cx="18" cy="18" r="2" fill="#fff7d0"/>`,
    );
const flower = bloom('#f5aaa5', '#994e62', '#ffe29a');
const shine = (glow: number) =>
    svgPicture(
        56,
        56,
        `<circle cx="28" cy="28" r="${glow}" fill="#ffe680" opacity=".28"/><g transform="translate(8 8)"><g fill="#ffc93c" stroke="#a8641a" stroke-width="1.200">${petals}</g><circle cx="20" cy="20" r="7" fill="#fff3b8"/></g>`,
    );
const jelly = svgPicture(
    40,
    40,
    `<circle cx="20" cy="20" r="18" fill="#d9c8ff" opacity=".28"/><path d="M20 5c7 9 11 14 11 20a11 11 0 0 1-22 0c0-6 4-11 11-20Z" fill="#b79cf2" stroke="#5a3f94" stroke-width="1.500"/><path d="m22 14-7 10h5l-2 8 8-11h-5Z" fill="#fff7d0"/>`,
);
const stone = svgPicture(
    60,
    60,
    `<ellipse cx="31" cy="35" rx="28" ry="24" fill="#122f2c" opacity=".35"/><path d="M5 32C4 17 16 4 31 4s25 11 25 25-10 26-26 26S6 46 5 32Z" fill="#8f9c98" stroke="#4b5a59" stroke-width="2"/><path d="M14 24c3-8 10-13 19-13" stroke="#c6d0ca" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M36 48c8-1 13-6 14-13" stroke="#6f7d7a" stroke-width="3" fill="none"/>`,
);
const log = svgPicture(
    88,
    28,
    `<rect x="2" y="5" width="84" height="22" rx="11" fill="#122f2c" opacity=".35"/><rect x="1" y="1" width="86" height="24" rx="12" fill="#8b5e3c" stroke="#4d3222" stroke-width="2"/><path d="M22 8h34M30 17h40M14 13h10" stroke="#6b452b" stroke-width="2" stroke-linecap="round"/><ellipse cx="76" cy="13" rx="8" ry="9.500" fill="#d9ab74" stroke="#4d3222" stroke-width="1.500"/><ellipse cx="76" cy="13" rx="3.500" ry="4.500" fill="none" stroke="#a87845" stroke-width="1.500"/>`,
);
const thorns = Array.from(
    { length: 14 },
    (_, i) =>
        `<path d="m26 10 4-10 4 10Z" transform="rotate(${
            (i * 360) / 14
        } 30 30)"/>`,
).join('');
const bramble = svgPicture(
    60,
    60,
    `<circle cx="31" cy="33" r="25" fill="#122f2c" opacity=".35"/><g fill="#d9808f" stroke="#5c2238" stroke-width="1">${thorns}</g><circle cx="30" cy="30" r="21" fill="#5b2f52" stroke="#35183a" stroke-width="2"/><path d="M15 30c4-12 24-12 28 0s-16 16-20 6 12-12 13-3" fill="none" stroke="#8d4f78" stroke-width="3" stroke-linecap="round"/>`,
);
const dazed = svgPicture(
    48,
    40,
    `<g transform="rotate(180 24 24)"><ellipse cx="24" cy="25" rx="18" ry="12" fill="#c9a34f" stroke="#382e2a" stroke-width="2"/><path d="M17 15v20m9-21v23" stroke="#382e2a" stroke-width="5"/></g><path d="m9 23 4 4m0-4-4 4" stroke="#382e2a" stroke-width="2"/><g fill="#fff3b8"><circle cx="12" cy="7" r="2.500"/><circle cx="24" cy="4" r="2.500"/><circle cx="36" cy="7" r="2.500"/></g>`,
);
const streak = svgPicture(
    48,
    40,
    `<path d="M2 14h10M0 24h9M3 33h10" stroke="#d9c8ff" stroke-width="3" stroke-linecap="round"/>`,
);
const hive = svgPicture(
    60,
    60,
    `<ellipse cx="30" cy="50" rx="27" ry="7" fill="#193f35" opacity=".3"/><path d="M9 43C6 35 13 12 25 8c16-5 25 23 26 35Z" fill="#e5a641" stroke="#734d2c" stroke-width="2"/><path d="M16 20h28M12 28h36M10 37h40M11 44h38" stroke="#ba792e" stroke-width="3"/><ellipse cx="30" cy="41" rx="7" ry="9" fill="#513d2c"/><path d="M25 6h10" stroke="#63482c" stroke-width="4"/>`,
);
const puffs = [
    [14, 20, 18],
    [40, 14, 22],
    [70, 18, 21],
    [98, 12, 23],
    [126, 19, 20],
    [150, 15, 19],
]
    .map(
        ([x, y, r]) =>
            `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.72}"/>`,
    )
    .join('');
const cloud = svgPicture(
    166,
    40,
    `<g fill="#2b3a4a" opacity=".55" transform="translate(0 6)">${puffs}</g><g fill="#8b9fb0" opacity=".88">${puffs}</g>`,
);
const drop = svgPicture(
    20,
    20,
    `<path d="M12 1 8 19" stroke="#c4e6f7" stroke-width="2.4" stroke-linecap="round"/>`,
);

/** The seeds of levels 2 to 10, chosen because most of the bots can win each. */
const MEADOWS = [16, 17, 25, 26, 34, 21, 36, 16, 17];

/** Honeycomb for the cabinet's control panel. */
const COMB = `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="72"><path d="M21 0v12L0 24v24l21 12v12m0-60 21 12v24L21 60" fill="none" stroke="#c87a12" stroke-width="3" opacity=".6"/></svg>',
)}")`;

export const game: GameDefinition = {
    title: 'Honey Hurry',
    instructions:
        'Slide your thumb to fly the swarm. Carry big loads to the hive before the rain washes them off. Slow down for brambles: they daze fast bees.',
    ticksPerSecond: 20,
    cabinet: {
        panel: '#f2a72a',
        trim: '#3a1d0e',
        marquee: '#ffc93c',
        art: COMB,
    },
    floor: '#101f2e',
    fades: { counter: 'sky', from: WARNING },
    scene(g, u) {
        const light = g.createLinearGradient(0, 0, 24 * u, 24 * u);
        light.addColorStop(0, '#4c8a5c');
        light.addColorStop(1, '#23564a');
        g.fillStyle = light;
        g.fillRect(0, 0, 24 * u, 24 * u);
        for (let i = 0; i < 130; i++) {
            const x = (i * 7.31) % 24;
            const y = (i * 3.73) % 24;
            g.strokeStyle = i % 2 ? '#5f9a68' : '#3b7458';
            g.lineWidth = 0.07 * u;
            g.beginPath();
            g.moveTo(x * u, y * u);
            g.lineTo((x + 0.15) * u, (y - 0.35) * u);
            g.stroke();
        }
    },
    sprites: {
        pictures: {
            bee: bee(8, crown),
            beeUp: bee(4, crown),
            worker: bee(8),
            workerUp: bee(4),
            flower,
            gold: shine(20),
            goldUp: shine(27),
            jelly,
            stone,
            log,
            bramble,
            dazed,
            streak,
            hive,
            cloud,
            drop,
        },
        kinds: {
            worker: {
                pictures: ['worker', 'workerUp'],
                every: 2,
                size: 1.7,
                faces: 'right',
            },
            bee: {
                pictures: ['bee', 'beeUp'],
                every: 2,
                size: 2.4,
                faces: 'right',
            },
            flower: { pictures: ['flower'], size: 1.3 },
            hive: { pictures: ['hive'], size: 1.4 },
            cloud: { pictures: ['cloud'], size: 13 },
            drop: { pictures: ['drop'], size: 2.2 },
            stone: 'stone',
            log: 'log',
            bramble: { pictures: ['bramble'], size: 1.25 },
            gold: { pictures: ['gold', 'goldUp'], every: 5, size: 1.7 },
            jelly: { pictures: ['jelly'], size: 1.5 },
            dazed: { pictures: ['dazed'], size: 1.8 },
            dazedBee: { pictures: ['dazed'], size: 2.4 },
            meadow: null,
            crack: null,
            comb: null,
            rush: null,
        },
        statuses: { fast: { pictures: ['streak'], size: 1.8, faces: 'right' } },
    },
    tally: [
        { label: 'Honey', counter: 'honey', goal: 'goal', color: '#ffcf62' },
        { label: 'Carrying', counter: 'nectar', color: '#f2aaa9' },
        { label: 'Time', counter: 'time', low: 10 },
    ],
    bursts: {
        bursts: {
            pollen: {
                colors: ['#ffe29a', '#fff9da'],
                count: 7,
                speed: 3,
                seconds: 0.35,
            },
            gold: {
                colors: ['#ffc93c', '#fff3b8'],
                says: '+4 flowers',
                count: 16,
                ring: 2,
                speed: 5,
                seconds: 0.9,
            },
            rush: {
                colors: ['#b79cf2', '#fff7d0'],
                says: 'Royal jelly!',
                count: 16,
                ring: 3,
                speed: 6,
                seconds: 1,
            },
            dazed: { colors: ['#d9808f'], count: 6, speed: 4, seconds: 0.4 },
            washed: {
                colors: ['#a6d7ed'],
                says: '-{lost} washed off',
                count: 20,
                speed: 8,
                falls: 20,
                seconds: 1.3,
            },
            bank: {
                colors: ['#ffdc77'],
                says: '+{honey}',
                count: 14,
                ring: 2,
                seconds: 0.8,
            },
        },
        cues: [
            { on: 'counter', counter: 'lost', at: 'cloud', burst: 'washed' },
            { on: 'remove', who: 'flower', burst: 'pollen' },
            { on: 'remove', who: 'gold', burst: 'gold' },
            { on: 'remove', who: 'jelly', burst: 'rush' },
            { on: 'spawn', who: 'dazed', burst: 'dazed' },
            { on: 'counter', counter: 'honey', at: 'hive', burst: 'bank' },
        ],
    },
    sound: {
        sounds: {
            pick: {
                wave: 'sine',
                notes: [680],
                slide: 1.3,
                seconds: 0.06,
                volume: 0.13,
            },
            bank: {
                wave: 'sine',
                notes: [400],
                slide: 2,
                seconds: 0.2,
                volume: 0.25,
            },
            gold: {
                wave: 'sine',
                notes: [780, 980, 1170],
                seconds: 0.3,
                volume: 0.2,
            },
            rush: {
                wave: 'triangle',
                notes: [330, 440, 660],
                slide: 1.4,
                seconds: 0.35,
                volume: 0.22,
            },
            dusk: {
                wave: 'triangle',
                notes: [392, 330, 262],
                seconds: 0.7,
                volume: 0.2,
            },
            daze: {
                wave: 'square',
                notes: [180],
                slide: 0.5,
                seconds: 0.12,
                volume: 0.08,
            },
            thunder: {
                wave: 'noise',
                notes: [90],
                slide: 0.5,
                seconds: 1.1,
                volume: 0.35,
            },
            rain: { wave: 'noise', notes: [1400], seconds: 1.4, volume: 0.14 },
        },
        cues: [
            { on: 'spawn', who: 'cloud', sound: 'thunder' },
            { on: 'counter', counter: 'gold', sound: 'gold' },
            { on: 'counter', counter: 'jelly', sound: 'rush' },
            { on: 'spawn', who: 'dazed', sound: 'daze' },
            { on: 'counter', counter: 'shower', sound: 'rain' },
            { on: 'counter', counter: 'pollen', sound: 'pick' },
            { on: 'counter', counter: 'honey', sound: 'bank' },
            { on: 'lost', sound: 'dusk' },
        ],
    },
    bot: keeper,
    spec: specFor(1),
    // Each level asks for more honey, and the first six put more in the way.
    next: (level) =>
        level <= LEVELS ? specFor(MEADOWS[level - 2], level) : undefined,
};
