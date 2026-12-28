/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper } from './bot';
import { LASTS, LEVELS, MOST_TAKEN, specFor } from './spec';

const INK = '#2b3340';

/** The mother, on one foot or the other. */
const mother = (left: number, right: number) =>
    svgPicture(
        60,
        60,
        `<g fill="#ff9a2e" stroke="${INK}" stroke-width="1.500"><path d="M22 ${left}h9l-3-6h-4Z"/><path d="M33 ${right}h9l-3-6h-4Z"/></g><path d="M4 30c4 2 8 2 12 0 6-3 13-1 16 1 0-6-1-9-1-13a11 11 0 0 1 22 0c0 6-3 9-3 15 0 12-8 19-21 19C13 52 4 44 4 30Z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M14 36c5-3 15-3 20 1-3 7-14 9-20-1Z" fill="#dbe6ef" stroke="${INK}" stroke-width="1.500"/><path d="M51 15c4 0 7 2 8 4-2 2-6 3-9 2Z" fill="#ff9a2e" stroke="${INK}" stroke-width="1.500"/><circle cx="45" cy="15" r="2.400" fill="${INK}"/><path d="M33 26c5 4 12 4 16 1" stroke="#54b7dc" stroke-width="4" fill="none"/>`,
    );
/** Drawn over her while she quacks: both wings up and the beak wide open. */
const flap = (up: number) =>
    svgPicture(
        84,
        84,
        `<g stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M34 48C24 ${
            up + 14
        } 14 ${
            up + 6
        } 3 ${up}c0 9 2 13 6 17-3 1-4 1-6 1 4 9 14 20 26 24Z" fill="#fff"/><path d="M40 47C38 ${
            up + 10
        } 32 ${up} 25 ${
            up - 8
        }c-2 8-1 13 1 18-3 0-4 0-6-1 2 11 8 23 17 28Z" fill="#eef5fa"/></g><path d="M61 25 80 14c2 5-1 10-7 14 6 2 9 6 8 11l-20-8Z" fill="#ff9a2e" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="m63 26 9 2-9 2Z" fill="#a92f3a"/>`,
    );
/** Drawn over her while she is a goose. */
const goose = (wing: number) =>
    svgPicture(
        90,
        90,
        `<path d="M30 80h14l-4 9H24Zm20 0h14l-4 9H44Z" fill="#ff7a1f" stroke="#8a4b12" stroke-width="2"/><path d="M5 44c5 3 10 1 15-3 8-6 20-6 24-4 2-5 1-9 1-15C45 0 80 1 80 21c0 13-7 20-7 34 0 18-12 28-32 28C18 83 5 66 5 44Z" fill="#fff4cf" stroke="#8a4b12" stroke-width="3"/><path d="M48 58C38 ${
            wing + 14
        } 26 ${
            wing + 6
        } 10 ${wing}c0 10 3 15 8 19-3 1-5 1-8 0 6 14 20 24 32 25Z" fill="#ffd85e" stroke="#8a4b12" stroke-width="3" stroke-linejoin="round"/><path d="m77 16 13-5c1 5-2 8-7 10 5 1 7 4 6 8l-13-4Z" fill="#ff7a1f" stroke="#8a4b12" stroke-width="2" stroke-linejoin="round"/><circle cx="69" cy="17" r="3" fill="${INK}"/><path d="m62 11 9 2" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    );

const chick = (body: string, edge: string, extra = '') =>
    `<path d="M14 43h7l-2-5h-3Zm11 0h7l-2-5h-3Z" fill="#ff8a1f"/><path d="M2 22c4 3 8 2 12 1 3-1 6-1 8 0-3-13 3-19 10-19 8 0 12 6 11 12-1 5-4 7-4 12 0 8-6 13-16 13C10 41 2 34 2 22Z" fill="${body}" stroke="${edge}" stroke-width="2"/><path d="M11 29c4-2 9-2 12 1-2 5-10 5-12-1Z" fill="${edge}" opacity=".55"/><path d="M42 13c3 0 5 1 6 3-2 2-4 2-7 1Z" fill="#ff8a1f"/><circle cx="35" cy="13" r="2.200" fill="${INK}"/>${extra}`;
const duckling = (lift: number) =>
    svgPicture(
        50,
        46,
        `<g transform="rotate(${lift} 25 40)">${chick(
            '#ffd83d',
            '#b87a10',
        )}</g>`,
    );
/** Pale, with a tear. */
const lost = svgPicture(
    50,
    46,
    chick(
        '#efe6c4',
        '#8d8468',
        '<path d="M33 18c3 4 3 7 0 7s-3-3 0-7Z" fill="#4aa8e0"/>',
    ),
);
/** Drawn over a duckling that answers. */
const peep = svgPicture(
    50,
    46,
    `<path d="m40 13 9-6c1 4-1 6-4 8 3 1 4 3 3 6l-9-4Z" fill="#ff8a1f" stroke="${INK}"/><path d="M20 28C16 20 11 16 4 14c0 6 4 14 14 19Z" fill="#fff0a0" stroke="#b87a10" stroke-width="1.500"/>`,
);
/** Something over a head. The picture is tall, so that the middle is the head. */
const above = (shapes: string) => svgPicture(60, 120, shapes);
const alarm = above(
    '<path d="M30 4v22" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="M30 5v14m0 9v1" stroke="#e2342d" stroke-width="8" stroke-linecap="round"/>',
);
const ready = above(
    `<path d="M14 4h32a9 9 0 0 1 9 9v6a9 9 0 0 1-9 9H36l-6 8-6-8H14a9 9 0 0 1-9-9v-6a9 9 0 0 1 9-9Z" fill="#fff" stroke="${INK}" stroke-width="2"/><path d="M18 10v12l9-6Z" fill="#f07818"/><path d="M32 11c3 3 3 7 0 10m6-13c5 5 5 11 0 16" stroke="#f07818" stroke-width="3" stroke-linecap="round" fill="none"/>`,
);

const face = (eyes: string) =>
    `<path d="m44 6 3 10 8 0 5-10 2 15c1 6-1 9-4 11l9 6c-4 5-12 5-18 2-8-3-10-10-8-18Z" fill="#e8662c" stroke="#4a2114" stroke-width="2" stroke-linejoin="round"/><path d="M52 32c4 0 9 2 14 6-4 4-11 4-16 1Z" fill="#fff3e6"/><circle cx="66" cy="38" r="2.500" fill="#2a1510"/>${eyes}`;
const fox = (
    step: number,
    eyes = '<path d="m50 22 6 3" stroke="#2a1510" stroke-width="3" stroke-linecap="round"/>',
    mouth = '',
) =>
    svgPicture(
        72,
        62,
        `<path d="M${22 + step} 46v12m8-12v12m${
            10 - step
        }-12v12m8-12v12" stroke="#4a2114" stroke-width="4.500" stroke-linecap="round"/><path d="M18 40C4 40 0 28 3 16c4 8 12 10 20 14Z" fill="#e8662c" stroke="#4a2114" stroke-width="2"/><path d="M3 16c1 5 4 8 8 10l-6 6c-3-5-3-10-2-16Z" fill="#fff3e6"/><path d="M15 34c4-9 30-10 36-2 4 8 1 18-6 18H24c-8 0-12-7-9-16Z" fill="#e8662c" stroke="#4a2114" stroke-width="2"/>${face(
            eyes,
        )}${mouth}`,
    );
const caught = `<g transform="translate(46 34) scale(.52)">${chick(
    '#ffd83d',
    '#b87a10',
)}</g>`;
const fright =
    '<circle cx="51" cy="22" r="5" fill="#fff" stroke="#2a1510"/><circle cx="52" cy="23" r="1.800" fill="#2a1510"/><path d="M36 6c-3 4-3 7 0 7s3-3 0-7Zm-8 7c-3 4-3 6 0 6s3-2 0-6Z" fill="#bfe8ff"/>';
const den = svgPicture(
    64,
    52,
    '<ellipse cx="32" cy="34" rx="31" ry="17" fill="#6d4b2d"/><path d="M4 34C5 12 18 3 32 3s27 9 28 31Z" fill="#8a6239" stroke="#4d331d" stroke-width="2"/><path d="M14 40c0-17 8-24 18-24s18 7 18 24Z" fill="#1d1310"/><path d="M8 20 4 12m10 1-2-9m40 9 3-8m2 15 5-7" stroke="#4f8a3a" stroke-width="3" stroke-linecap="round"/>',
);
const eyes = svgPicture(
    64,
    52,
    '<path d="m22 28 8 3-1 4c-4 1-7-2-7-7Zm20 0-8 3 1 4c4 1 7-2 7-7Z" fill="#ffe45c"/>',
);
const bread = svgPicture(
    56,
    56,
    '<circle cx="28" cy="28" r="27" fill="#fff3b8" opacity=".4"/><path d="M10 27c-5-10 6-15 18-15s23 5 18 15l-2 1v15H12V28Z" fill="#f0b45c" stroke="#8a5220" stroke-width="2.500" stroke-linejoin="round"/><path d="M16 25c-2-6 5-8 12-8s14 2 12 8l-2 2v11H18V27Z" fill="#ffe3ac"/>',
);
const egg = (glow: number) =>
    svgPicture(
        56,
        56,
        `<circle cx="28" cy="28" r="${glow}" fill="#ffe680" opacity=".45"/><path d="M28 9c9 0 15 13 15 22a15 15 0 0 1-30 0c0-9 6-22 15-22Z" fill="#ffc62b" stroke="#a8641a" stroke-width="2.500"/><path d="M20 25c1-5 3-8 6-10" stroke="#fff7d0" stroke-width="4" stroke-linecap="round" fill="none"/>`,
    );
const pond = svgPicture(
    160,
    160,
    '<circle cx="80" cy="80" r="79" fill="#d9c58a"/><circle cx="80" cy="80" r="73" fill="#3f9fd6"/><circle cx="80" cy="78" r="64" fill="#5bbdeb"/><path d="M38 58c10-6 20-6 30 0m22 46c10-6 20-6 30 0M84 40c8-4 14-4 22 0" stroke="#bfeaff" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M34 104a12 12 0 1 0 14-8l-3 10Zm84-44a10 10 0 1 0-6-12l9 5Z" fill="#4da65a" stroke="#2e7a44" stroke-width="2"/><circle cx="37" cy="108" r="4" fill="#ff9fc0"/>',
);

export const game: GameDefinition = {
    title: 'Ducks in a Row',
    ticksPerSecond: 20,
    cabinet: {
        panel: '#54b7dc',
        trim: '#12303f',
        marquee: '#ffe35c',
        buttons: ['#f07818', '#fff1a8'],
    },
    instructions:
        'Slide your thumb to lead the mother duck. Bring a long row of ducklings to the pond. Quack to scare the foxes: they drop what they stole!',
    floor: '#7fbf62',
    scene(g, u) {
        g.fillStyle = '#86c766';
        g.fillRect(0, 0, 18 * u, 26 * u);
        for (let i = 0; i < 26; i++) {
            g.fillStyle = i % 2 ? '#7dbd5e' : '#8fd06f';
            g.beginPath();
            g.ellipse(
                ((i * 7.31) % 18) * u,
                ((i * 11.7) % 26) * u,
                (1.3 + (i % 3) * 0.5) * u,
                (0.7 + (i % 2) * 0.3) * u,
                0,
                0,
                Math.PI * 2,
            );
            g.fill();
        }
        for (let i = 0; i < 90; i++) {
            const x = ((i * 5.77) % 18) * u;
            const y = ((i * 3.91) % 26) * u;
            if (i % 5 === 0) {
                g.fillStyle = i % 2 ? '#ffffff' : '#ffe98a';
                g.beginPath();
                g.arc(x, y, 0.12 * u, 0, Math.PI * 2);
                g.fill();
                continue;
            }
            g.strokeStyle = '#5f9f4a';
            g.lineWidth = 0.07 * u;
            g.beginPath();
            g.moveTo(x - 0.15 * u, y - 0.3 * u);
            g.lineTo(x, y);
            g.lineTo(x + 0.15 * u, y - 0.35 * u);
            g.stroke();
        }
    },
    sprites: {
        pictures: {
            unseen: { circle: '#0000' },
            pond,
            den,
            eyes,
            bread,
            egg: egg(20),
            eggUp: egg(27),
            lost,
            duckling: duckling(-7),
            ducklingUp: duckling(7),
            peep,
            alarm,
            ready,
            fox: fox(0),
            foxUp: fox(5),
            thief: fox(0, undefined, caught),
            thiefUp: fox(5, undefined, caught),
            spooked: fox(-3, fright),
            spookedUp: fox(7, fright),
            mother: mother(58, 55),
            motherUp: mother(55, 58),
            flap: flap(12),
            flapUp: flap(34),
            goose: goose(6),
            gooseUp: goose(38),
            quack: { ring: '#ffffffcc', width: 0.22, rings: 3 },
            small: { ring: '#fff1a8cc', width: 0.14 },
        },
        kinds: {
            pond: 'pond',
            den: { pictures: ['den'], size: 1.5 },
            reeds: null,
            bakery: null,
            nest: null,
            burrow: null,
            near: null,
            far: null,
            farthest: null,
            smell: null,
            quack: 'quack',
            peep: 'small',
            honk: 'small',
            peeking: { pictures: ['eyes'], size: 1.7 },
            bread: { pictures: ['bread'], size: 1.3 },
            egg: { pictures: ['egg', 'eggUp'], every: 6, size: 1.4 },
            swimmer: {
                pictures: ['duckling'],
                size: 1.6,
                faces: 'right',
                sways: 0.15,
            },
            lost: { pictures: ['lost'], size: 1.5, faces: 'right' },
            duckling: {
                pictures: ['duckling', 'ducklingUp'],
                every: 3,
                size: 1.6,
                faces: 'right',
            },
            spooked: {
                pictures: ['spooked', 'spookedUp'],
                every: 2,
                size: 1.8,
                faces: 'right',
            },
            fox: {
                pictures: ['fox', 'foxUp'],
                every: 3,
                size: 1.8,
                faces: 'right',
            },
            thief: {
                pictures: ['thief', 'thiefUp'],
                every: 3,
                size: 1.8,
                faces: 'right',
            },
            mother: {
                pictures: ['mother', 'motherUp'],
                every: 4,
                size: 1.6,
                faces: 'right',
            },
            // Unseen, until a fox is near and `urging` puts a bubble over her head.
            voice: 'unseen',
        },
        statuses: {
            urging: { pictures: ['ready'], size: 21 },
            peeping: { pictures: ['peep'], size: 1.6, faces: 'right' },
            alarmed: { pictures: ['alarm'], size: 3 },
            goose: {
                pictures: ['goose', 'gooseUp'],
                every: 3,
                size: 2.6,
                faces: 'right',
            },
            quacking: {
                pictures: ['flap', 'flapUp'],
                every: 2,
                size: 2.3,
                faces: 'right',
            },
        },
    },
    tally: [
        { label: 'Points', counter: 'score', goal: 'goal', color: '#ffd83d' },
        { label: 'Row', of: 'duckling', color: '#fff' },
        {
            label: 'Stolen',
            counter: 'taken',
            goal: MOST_TAKEN,
            color: '#e8662c',
            high: MOST_TAKEN - 1,
        },
        { label: 'Time', until: LASTS, low: 10 },
    ],
    tools: [{ command: 'quack', label: 'Quack' }],
    bursts: {
        bursts: {
            quack: { colors: ['#fff'], says: 'QUACK!', shake: 0.15 },
            splash: {
                colors: ['#e2f6ff', '#9adcf7'],
                count: 9,
                speed: 4,
                falls: 12,
                seconds: 0.5,
            },
            points: { colors: ['#fff27a'], says: '+{score}', seconds: 0.9 },
            fright: { colors: ['#fff', '#bfe8ff'], count: 8, speed: 5 },
            // It lets go.
            saved: { colors: ['#ffd83d', '#fff'], count: 14, ring: 1.8 },
            stolen: { colors: ['#e8662c'], count: 8, speed: 5, shake: 0.3 },
            gone: { colors: ['#ffb199'], says: 'Oh no!', seconds: 1 },
            bread: {
                colors: ['#f0b45c', '#ffe3ac'],
                says: 'Yum!',
                ring: 9,
                count: 16,
                seconds: 0.9,
            },
            goose: {
                colors: ['#ffc62b', '#fff7d0'],
                says: 'HONK!',
                ring: 4,
                count: 24,
                speed: 9,
                shake: 0.3,
                seconds: 1,
            },
        },
        cues: [
            { on: 'spawn', who: 'quack', burst: 'quack' },
            { on: 'spawn', who: 'swimmer', burst: 'splash' },
            { on: 'counter', counter: 'score', at: 'pond', burst: 'points' },
            { on: 'counter', counter: 'taken', at: 'mother', burst: 'gone' },
            { on: 'status', status: 'frightened', burst: 'fright' },
            { on: 'status', status: 'stealing', burst: 'stolen' },
            { on: 'status', status: 'dropping', burst: 'saved' },
            { on: 'remove', who: 'bread', burst: 'bread' },
            { on: 'status', status: 'goose', burst: 'goose' },
        ],
    },
    sound: {
        sounds: {
            quack: {
                wave: 'sawtooth',
                notes: [330, 250],
                slide: 0.7,
                seconds: 0.2,
                volume: 0.3,
            },
            peep: {
                wave: 'square',
                notes: [1050],
                slide: 1.4,
                seconds: 0.07,
                volume: 0.08,
            },
            join: {
                wave: 'triangle',
                notes: [620, 820],
                seconds: 0.1,
                volume: 0.18,
            },
            splash: {
                wave: 'sine',
                notes: [420],
                slide: 2,
                seconds: 0.12,
                volume: 0.22,
            },
            alarm: {
                wave: 'square',
                notes: [900, 900],
                seconds: 0.14,
                volume: 0.08,
            },
            yelp: {
                wave: 'triangle',
                notes: [700],
                slide: 0.4,
                seconds: 0.22,
                volume: 0.22,
            },
            stolen: {
                wave: 'sawtooth',
                notes: [240, 170],
                slide: 0.7,
                seconds: 0.3,
                volume: 0.18,
            },
            rustle: {
                wave: 'noise',
                notes: [900],
                seconds: 0.25,
                volume: 0.08,
            },
            yum: {
                wave: 'triangle',
                notes: [523, 659, 784],
                seconds: 0.25,
                volume: 0.22,
            },
            honk: {
                wave: 'sawtooth',
                notes: [180, 220, 180],
                slide: 0.8,
                seconds: 0.5,
                volume: 0.3,
            },
            won: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047],
                seconds: 0.8,
            },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'spawn', who: 'quack', sound: 'quack' },
            { on: 'status', status: 'peeping', sound: 'peep' },
            { on: 'counter', counter: 'found', sound: 'join' },
            { on: 'counter', counter: 'score', sound: 'splash' },
            { on: 'status', status: 'frightened', sound: 'yelp' },
            { on: 'status', status: 'stealing', sound: 'stolen' },
            { on: 'status', status: 'alarmed', sound: 'alarm' },
            { on: 'spawn', who: 'peeking', sound: 'rustle' },
            { on: 'remove', who: 'bread', sound: 'yum' },
            { on: 'status', status: 'goose', sound: 'honk' },
            { on: 'counter', counter: 'taken', sound: 'stolen' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    bot: keeper,
    // Another run each time the page loads. Start over plays the same one again.
    spec: specFor(Date.now() % 100_000),
    next: (level) => (level <= LEVELS ? specFor(level, level) : undefined),
};
