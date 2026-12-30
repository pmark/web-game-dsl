/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { WAY_NAMES, grow } from './later';
import { laterLooks, laterPictures } from './laterArt';
import { LEVELS, meadowFor, recipes } from './meadows';
import { keeper } from './player';
import { FIRST, WARNING } from './spec';

/** The queen: light, crowned and sharply outlined. */
const queen = (wing: number) =>
    svgPicture(
        48,
        44,
        `<g stroke="#3a2417" stroke-width="2"><ellipse cx="17" cy="${wing}" rx="10" ry="7.500" fill="#fff"/><ellipse cx="29" cy="${wing}" rx="10" ry="7.500" fill="#fff"/></g><ellipse cx="24" cy="29" rx="19" ry="12.500" fill="#ffe14a" stroke="#fff" stroke-width="5"/><ellipse cx="24" cy="29" rx="19" ry="12.500" fill="#ffe14a" stroke="#3a2417" stroke-width="2.500"/><path d="M15 19v20m9-22v24" stroke="#c4356b" stroke-width="5"/><circle cx="36" cy="27" r="3" fill="#3a2417"/><circle cx="37" cy="26" r="1" fill="#fff"/><path d="m28 17-3-12 6 5 4-8 4 8 7-4-4 13Z" fill="#fff06b" stroke="#8a4b12" stroke-width="2" stroke-linejoin="round"/>`,
    );
/** A worker: warm and bright, but with no outline, crown or white, which are the queen's. */
const worker = (wing: number) =>
    svgPicture(
        48,
        40,
        `<ellipse cx="18" cy="${wing}" rx="9" ry="7" fill="#ffe9c2"/><ellipse cx="30" cy="${wing}" rx="9" ry="7" fill="#fff3d9"/><ellipse cx="24" cy="25" rx="18" ry="12" fill="#ffa51f"/><path d="M17 15v20m9-21v23" stroke="#c9541a" stroke-width="5"/><circle cx="35" cy="23" r="2.500" fill="#6b2a10"/>`,
    );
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
const home = (door: string) =>
    svgPicture(
        60,
        60,
        `<ellipse cx="30" cy="50" rx="27" ry="7" fill="#193f35" opacity=".3"/><path d="M9 43C6 35 13 12 25 8c16-5 25 23 26 35Z" fill="#e5a641" stroke="#734d2c" stroke-width="2"/><path d="M16 20h28M12 28h36M10 37h40M11 44h38" stroke="#ba792e" stroke-width="3"/>${door}<path d="M25 6h10" stroke="#63482c" stroke-width="4"/>`,
    );
const hive = home(
    '<ellipse cx="30" cy="41" rx="7" ry="9" fill="#a8702c" stroke="#734d2c" stroke-width="1.500"/><path d="M24 38h12M23.500 43h13" stroke="#734d2c" stroke-width="1.500"/>',
);
/** With light in the door, and honey running out of it. */
const openHive = home(
    '<ellipse cx="30" cy="41" rx="9" ry="11" fill="#fff3b8" stroke="#734d2c" stroke-width="1.500"/><path d="M22 46c0-5 16-5 16 0v7a2.500 2.500 0 0 1-5 0v-2a2 2 0 0 0-4 0v5a2.500 2.500 0 0 1-5 0v-5a2 2 0 0 1-2-2Z" fill="#ffb81f"/>',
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

/** Honeycomb for the cabinet's control panel. */
const COMB = `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="42" height="72"><path d="M21 0v12L0 24v24l21 12v12m0-60 21 12v24L21 60" fill="none" stroke="#c87a12" stroke-width="3" opacity=".6"/></svg>',
)}")`;

export const game: GameDefinition = {
    title: 'Honey Hurry',
    instructions:
        'Slide your thumb to fly the queen, and her swarm follows. Only she can bring the honey home, so get back before the rain. Slow down for brambles: they daze fast bees.',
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
            queen: queen(11.5),
            queenUp: queen(9),
            worker: worker(9.5),
            workerUp: worker(7.5),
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
            openHive,
            cloud,
            drop,
            ...laterPictures,
        },
        kinds: {
            // Under everyone.
            ...laterLooks.ground,
            worker: {
                pictures: ['worker', 'workerUp'],
                every: 2,
                size: 1.7,
                faces: 'right',
                recedes: 0.15,
                sways: 0.6,
            },
            flower: { pictures: ['flower'], size: 1.3 },
            // Over the workers, so that a big swarm never hides it.
            hive: { pictures: ['hive'], size: 1.4 },
            openHive: { pictures: ['openHive'], size: 1.4, glow: '#ffcf62' },
            cloud: { pictures: ['cloud'], size: 13 },
            drop: { pictures: ['drop'], size: 2.2 },
            stone: 'stone',
            log: 'log',
            bramble: { pictures: ['bramble'], size: 1.25 },
            gold: { pictures: ['gold', 'goldUp'], every: 5, size: 1.7 },
            jelly: { pictures: ['jelly'], size: 1.5 },
            dazed: { pictures: ['dazed'], size: 1.8 },
            dazedBee: { pictures: ['dazed'], size: 2.6, glow: '#fff3b8' },
            ...laterLooks.above,
            // Last, so that nothing ever covers her.
            bee: {
                pictures: ['queen', 'queenUp'],
                every: 2,
                size: 2.7,
                faces: 'right',
                glow: '#fff3b8',
            },
            meadow: null,
            court: null,
            crack: null,
            comb: null,
            rush: null,
            vane: null,
            duskyCourt: null,
            truce: null,
            ...Object.fromEntries(
                WAY_NAMES.map((way) => [`gust_${way}`, null]),
            ),
        },
        statuses: {
            fast: { pictures: ['streak'], size: 1.8, faces: 'right' },
            ...laterLooks.statuses,
        },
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
            // Only the queen opens the hive.
            crown: {
                colors: ['#fff06b', '#fff'],
                count: 9,
                ring: 2.4,
                speed: 5,
                size: 0.25,
                seconds: 0.8,
            },
            // The load is enough: a word once, and rings from the hive until it is home.
            enough: {
                colors: ['#ffe27a', '#fff'],
                says: 'Enough! Fly home!',
                count: 20,
                ring: 3.5,
                speed: 6,
                seconds: 1.6,
            },
            call: { colors: ['#ffcf62'], ring: 4.5, seconds: 1.1 },
            open: {
                colors: ['#ffc93c', '#ff9fc0', '#fff3b8'],
                count: 26,
                ring: 4,
                speed: 7,
                seconds: 1,
            },
            torn: { colors: ['#fff', '#cfe3ea'], count: 14, speed: 6 },
            beaten: {
                colors: ['#ffc93c', '#fff'],
                says: 'Shoo!',
                count: 18,
                ring: 3,
                speed: 6,
                seconds: 0.9,
            },
            rival: {
                colors: ['#c04dff', '#ff5f8f'],
                says: 'A rival queen!',
                count: 24,
                ring: 5,
                speed: 6,
                seconds: 1.8,
            },
            won: {
                colors: ['#ffa51f', '#fff3d9'],
                count: 8,
                ring: 1,
                speed: 4,
            },
            stolen: {
                colors: ['#a06bf0', '#fff'],
                count: 8,
                ring: 1,
                speed: 4,
            },
            truce: {
                colors: ['#ffc93c', '#c04dff', '#fff'],
                says: 'Her bees are yours!',
                count: 40,
                ring: 6,
                speed: 9,
                seconds: 1.8,
            },
            dry: {
                colors: ['#ff8f7a', '#fff'],
                says: 'Dry!',
                count: 10,
                ring: 3,
                seconds: 1.1,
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
                count: 30,
                ring: 3,
                speed: 7,
                falls: 14,
                seconds: 1.1,
            },
        },
        cues: [
            { on: 'counter', counter: 'lost', at: 'cloud', burst: 'washed' },
            { on: 'remove', who: 'flower', burst: 'pollen' },
            { on: 'defeat', who: 'bud', burst: 'open' },
            { on: 'defeat', who: 'web', burst: 'torn' },
            { on: 'defeat', who: 'bear', burst: 'beaten' },
            { on: 'defeat', who: 'wasp', burst: 'dazed' },
            { on: 'spawn', who: 'rival', burst: 'rival' },
            { on: 'defeat', who: 'drone', burst: 'won' },
            { on: 'defeat', who: 'worker', burst: 'stolen' },
            { on: 'defeat', who: 'rival', burst: 'truce' },
            { on: 'counter', counter: 'saved', at: 'bee', burst: 'dry' },
            { on: 'remove', who: 'gold', burst: 'gold' },
            { on: 'remove', who: 'jelly', burst: 'rush' },
            { on: 'status', status: 'stunned', burst: 'dazed' },
            { on: 'status', status: 'asking', at: 'bee', burst: 'crown' },
            { on: 'counter', counter: 'honey', at: 'home', burst: 'bank' },
            { on: 'state', state: 'enough', at: 'bee', burst: 'enough' },
            { on: 'counter', counter: 'calls', at: 'home', burst: 'call' },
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
            // A bell. Its higher tones are out of tune with the lowest and fade sooner.
            bell: [
                { wave: 'sine', notes: [392], seconds: 2.2, volume: 0.3 },
                { wave: 'sine', notes: [784], seconds: 1.6, volume: 0.2 },
                { wave: 'sine', notes: [1082], seconds: 1.1, volume: 0.13 },
                { wave: 'sine', notes: [2117], seconds: 0.5, volume: 0.07 },
            ],
            // Wings: two rough tones a little apart, which flutter, over a low one.
            buzz: [
                {
                    wave: 'sawtooth',
                    notes: [172],
                    slide: 1.1,
                    seconds: 0.5,
                    volume: 0.17,
                    flutter: 27,
                    swell: 0.3,
                },
                {
                    wave: 'sawtooth',
                    notes: [179],
                    slide: 1.06,
                    seconds: 0.5,
                    volume: 0.13,
                    flutter: 21,
                    swell: 0.35,
                },
                {
                    wave: 'triangle',
                    notes: [86],
                    seconds: 0.5,
                    volume: 0.16,
                    flutter: 27,
                    swell: 0.3,
                },
            ],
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
            rumble: {
                wave: 'noise',
                notes: [70],
                slide: 0.6,
                seconds: 0.7,
                volume: 0.25,
            },
            rain: { wave: 'noise', notes: [1400], seconds: 1.4, volume: 0.14 },
            breeze: {
                wave: 'noise',
                notes: [500],
                slide: 1.8,
                seconds: 1.6,
                volume: 0.16,
                swell: 0.5,
            },
            open: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047],
                seconds: 0.5,
                volume: 0.2,
            },
            growl: {
                wave: 'sawtooth',
                notes: [82, 70],
                seconds: 0.7,
                volume: 0.16,
                flutter: 18,
                swell: 0.3,
            },
            wasp: {
                wave: 'sawtooth',
                notes: [330, 300],
                seconds: 0.4,
                volume: 0.07,
                flutter: 30,
                swell: 0.3,
            },
            // The bell's tones, bent down into something to worry about.
            rival: [
                {
                    wave: 'sawtooth',
                    notes: [147, 139, 110],
                    seconds: 1.1,
                    volume: 0.14,
                    flutter: 19,
                    swell: 0.3,
                },
                {
                    wave: 'triangle',
                    notes: [73, 69, 55],
                    seconds: 1.1,
                    volume: 0.25,
                },
            ],
            won: {
                wave: 'sine',
                notes: [520, 780],
                seconds: 0.12,
                volume: 0.12,
            },
            stolen: {
                wave: 'triangle',
                notes: [330, 220],
                seconds: 0.15,
                volume: 0.12,
            },
            truce: {
                wave: 'triangle',
                notes: [392, 523, 659, 784, 1047],
                seconds: 0.9,
                volume: 0.25,
            },
            rip: {
                wave: 'noise',
                notes: [2600],
                slide: 0.5,
                seconds: 0.2,
                volume: 0.15,
            },
        },
        cues: [
            { on: 'state', state: 'enough', sound: 'bell' },
            { on: 'spawn', who: 'cloud', sound: 'thunder' },
            { on: 'counter', counter: 'rumbles', sound: 'rumble' },
            { on: 'spawn', who: 'breeze', sound: 'breeze' },
            { on: 'spawn', who: 'bear', sound: 'growl' },
            { on: 'spawn', who: 'wasp', sound: 'wasp' },
            { on: 'spawn', who: 'rival', sound: 'rival' },
            { on: 'defeat', who: 'drone', sound: 'won' },
            { on: 'defeat', who: 'worker', sound: 'stolen' },
            { on: 'defeat', who: 'rival', sound: 'truce' },
            { on: 'defeat', who: 'web', sound: 'rip' },
            { on: 'defeat', who: 'bud', sound: 'open' },
            { on: 'defeat', who: 'bear', sound: 'open' },
            { on: 'counter', counter: 'saved', sound: 'gold' },
            { on: 'counter', counter: 'gold', sound: 'gold' },
            { on: 'counter', counter: 'jelly', sound: 'rush' },
            { on: 'status', status: 'stunned', sound: 'daze' },
            { on: 'counter', counter: 'shower', sound: 'rain' },
            { on: 'counter', counter: 'pollen', sound: 'pick' },
            { on: 'counter', counter: 'honey', sound: 'bank' },
            {
                on: 'turn',
                who: 'bee',
                sound: 'buzz',
                rest: 30,
                crowd: 'worker',
            },
            { on: 'lost', sound: 'dusk' },
        ],
    },
    bot: keeper,
    spec: grow(FIRST),
    // A hundred meadows, each a little harder. See `meadows.ts`.
    next: (level) => (level <= LEVELS ? grow(meadowFor(level)) : undefined),
    called: (level) => recipes[level - 1]?.name,
};
