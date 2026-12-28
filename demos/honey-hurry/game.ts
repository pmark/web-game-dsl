/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper } from './bot';
import { GOAL, WARNING, specFor } from './spec';

const bee = (wing: number) =>
    svgPicture(
        48,
        40,
        `<ellipse cx="18" cy="${wing}" rx="9" ry="7" fill="#e1f5e9" stroke="#53726b" stroke-width="1.5"/><ellipse cx="30" cy="${wing}" rx="9" ry="7" fill="#fffce2" stroke="#53726b" stroke-width="1.5"/><ellipse cx="24" cy="25" rx="18" ry="12" fill="#ffca54" stroke="#382e2a" stroke-width="2"/><path d="M17 15v20m9-21v23" stroke="#382e2a" stroke-width="5"/><circle cx="35" cy="23" r="2.5" fill="#382e2a"/><path d="m6 25-5 2 5 2" fill="#382e2a"/>`,
    );
const petals = Array.from(
    { length: 6 },
    (_, i) =>
        `<ellipse cx="20" cy="10" rx="7" ry="9" transform="rotate(${
            i * 60
        } 20 20)"/>`,
).join('');
const flower = svgPicture(
    40,
    40,
    `<g fill="#f5aaa5" stroke="#994e62" stroke-width="1">${petals}</g><circle cx="20" cy="20" r="7" fill="#ffe29a"/><circle cx="18" cy="18" r="2" fill="#fff7d0"/>`,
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

/** The seeds of levels 2 to 10, chosen because at least three of the bots can win each. */
const MEADOWS = [11, 40, 1, 22, 17, 20, 7, 23, 13];

export const game: GameDefinition = {
    title: 'Honey Hurry',
    instructions:
        'Slide your thumb anywhere to fly. Carry pollen home: each extra flower is worth more than the last. Rain washes it off you, so watch the sky.',
    ticksPerSecond: 20,
    page: '#0f2a2b',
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
        pictures: { bee: bee(8), beeUp: bee(4), flower, hive, cloud, drop },
        kinds: {
            bee: {
                pictures: ['bee', 'beeUp'],
                every: 2,
                size: 1.8,
                faces: 'right',
            },
            flower: { pictures: ['flower'], size: 1.3 },
            hive: { pictures: ['hive'], size: 1.4 },
            cloud: { pictures: ['cloud'], size: 13 },
            drop: { pictures: ['drop'], size: 2.2 },
            meadow: null,
        },
    },
    tally: [
        { label: 'Honey', counter: 'honey', goal: GOAL, color: '#ffcf62' },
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
            { on: 'counter', counter: 'lost', at: 'bee', burst: 'washed' },
            { on: 'remove', who: 'flower', burst: 'pollen' },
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
            { on: 'counter', counter: 'shower', sound: 'rain' },
            { on: 'counter', counter: 'pollen', sound: 'pick' },
            { on: 'counter', counter: 'honey', sound: 'bank' },
        ],
    },
    bot: keeper,
    spec: specFor(1),
    // Each day is 2 seconds shorter, so bigger loads have to be risked. The tenth is the last.
    next: (level) =>
        level <= 10 ? specFor(MEADOWS[level - 2], level) : undefined,
};
