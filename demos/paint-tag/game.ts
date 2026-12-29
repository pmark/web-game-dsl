/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { leader } from './bot';
import { LEVELS, SPLASH, rules } from './spec';

const CORAL = '#ff6b57';
const TEAL = '#17a398';
const INK = '#2a2030';

/** A friend: round, smiling and wide awake. `hop` lifts it a little. */
const friend = (hop: number) =>
    svgPicture(
        48,
        48,
        `<ellipse cx="24" cy="44" rx="${
            15 - hop
        }" ry="3" fill="${INK}" opacity=".18"/><g transform="translate(0 ${-hop})"><circle cx="24" cy="25" r="18" fill="${CORAL}" stroke="#b83a2b" stroke-width="2.500"/><circle cx="17" cy="21" r="5" fill="#fff"/><circle cx="31" cy="21" r="5" fill="#fff"/><circle cx="18" cy="22" r="2.500" fill="${INK}"/><circle cx="30" cy="22" r="2.500" fill="${INK}"/><path d="M15 30c4 8 14 8 18 0Z" fill="#7d1f1a"/></g>`,
    );
/** A chaser: spiky, frowning and reaching out. `reach` moves its arms, and a fast one has longer spikes. */
const chaser = (coat: string, edge: string, reach: number, spike: number) =>
    svgPicture(
        52,
        52,
        `<ellipse cx="26" cy="48" rx="15" ry="3" fill="${INK}" opacity=".18"/><g stroke="${edge}" stroke-width="2.500" stroke-linejoin="round" fill="${coat}"><path d="m10 17 1-${spike} 9 8 6-${spike} 6 ${spike} 9-8 1 ${spike}Z"/><circle cx="26" cy="29" r="17"/><circle cx="6" cy="${
            31 - reach
        }" r="5"/><circle cx="46" cy="${
            31 + reach
        }" r="5"/></g><circle cx="19" cy="27" r="5" fill="#fff"/><circle cx="33" cy="27" r="5" fill="#fff"/><circle cx="20" cy="28" r="2.500" fill="${INK}"/><circle cx="32" cy="28" r="2.500" fill="${INK}"/><path d="m12 19 11 5m17-5-11 5" stroke="${INK}" stroke-width="3.500" stroke-linecap="round"/><path d="M18 40c4-5 12-5 16 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    );
/** You: a painter in white, with a beret and a brush. */
const painter = (step: number) =>
    svgPicture(
        60,
        60,
        `<ellipse cx="28" cy="56" rx="16" ry="3" fill="${INK}" opacity=".2"/><path d="M${
            20 + step
        } 50v5M${
            36 - step
        } 50v5" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="m44 40 10-16" stroke="#8a5a2b" stroke-width="4" stroke-linecap="round"/><path d="m51 26 7-13-1 15Z" fill="${CORAL}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle cx="28" cy="33" r="19" fill="#fffdf6" stroke="${INK}" stroke-width="3"/><circle cx="24" cy="31" r="3" fill="${INK}"/><circle cx="37" cy="31" r="3" fill="${INK}"/><path d="M24 40c3 4 10 4 13 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/><path d="M8 22C8 8 24 4 36 9c9 4 13 10 10 13-8-5-26-5-38 0Z" fill="#ffc531" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
    );
const can = (tilt: number) =>
    svgPicture(
        48,
        48,
        `<g transform="rotate(${tilt} 24 40)"><path d="M10 16C10 2 38 2 38 16" fill="none" stroke="#6d7384" stroke-width="3"/><path d="M8 16h32v25c0 5-32 5-32 0Z" fill="#fff" stroke="${INK}" stroke-width="2.500"/><path d="M8 23h32v12H8Z" fill="${CORAL}"/><ellipse cx="24" cy="16" rx="16" ry="6" fill="${CORAL}" stroke="${INK}" stroke-width="2.500"/><path d="M12 18v9a3 3 0 0 0 6 0v-7" fill="${CORAL}" stroke="${INK}" stroke-width="2"/></g>`,
    );
const puddle = svgPicture(
    100,
    100,
    '<path d="M50 8c12-6 14 10 22 9s15 2 12 12 12 12 11 22-13 9-13 18-3 16-13 14-12 11-22 10-8-12-18-11S13 73 17 62 3 51 8 41s15-6 16-15S38 14 50 8Z" fill="#ffb3a3"/><g fill="#ffb3a3"><circle cx="12" cy="18" r="5"/><circle cx="91" cy="84" r="6"/><circle cx="10" cy="88" r="4"/></g>',
);
const wall = svgPicture(
    40,
    40,
    `<rect x="1" y="1" width="38" height="38" rx="9" fill="#8d7bc4" stroke="${INK}" stroke-width="2"/><path d="M9 9h14" stroke="#c9bdf0" stroke-width="4" stroke-linecap="round"/>`,
);
const sparkle = svgPicture(
    48,
    48,
    '<g fill="#ffc531"><path d="m8 4 2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM40 0l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/></g>',
);

export const game: GameDefinition = {
    title: 'Paint Tag',
    ticksPerSecond: 20,
    cabinet: {
        panel: '#f0b84a',
        trim: INK,
        marquee: '#fff1cf',
        buttons: ['#f0563f', '#12948f'],
    },
    instructions:
        'Slide your thumb to run. Everyone chases you, so lead them to a paint can. Step on it when they are inside its ring: splash! Three touches and you are out.',
    floor: '#f6eedf',
    /** A playground, with a chalk game on it. */
    scene(g, u) {
        g.fillStyle = '#f6eedf';
        g.fillRect(0, 0, 18 * u, 22 * u);
        g.fillStyle = '#efe4cf';
        for (let y = 0; y < 11; y++)
            for (let x = y % 2; x < 9; x += 2)
                g.fillRect(x * 2 * u, y * 2 * u, 2 * u, 2 * u);
    },
    sprites: {
        pictures: {
            wall,
            friend: friend(0),
            friendUp: friend(5),
            teal: chaser(TEAL, '#0b5f58', 4, 8),
            tealUp: chaser(TEAL, '#0b5f58', -4, 8),
            fast: chaser('#3569d4', '#1d3b80', 6, 15),
            fastUp: chaser('#3569d4', '#1d3b80', -6, 15),
            painter: painter(0),
            painterUp: painter(3),
            can: can(0),
            canLeft: can(-5),
            canRight: can(5),
            ring: { ring: `${CORAL}b0`, width: 0.13, arcs: 14, turns: 1 },
            splash: { circle: CORAL },
            puddle,
            marked: { ring: CORAL, width: 0.2 },
            sparkle,
        },
        kinds: {
            puddle: { pictures: ['puddle'], size: 1.25 },
            ring: 'ring',
            wall: { pictures: ['wall'], size: 1.04 },
            splash: 'splash',
            can: {
                pictures: ['can', 'canLeft', 'can', 'canRight'],
                every: 5,
                size: 1.5,
            },
            coral: {
                pictures: ['friend', 'friendUp'],
                every: 6,
                size: 1.25,
            },
            fresh: {
                pictures: ['friend', 'friendUp'],
                every: 2,
                size: 1.35,
            },
            teal: { pictures: ['teal', 'tealUp'], every: 5, size: 1.4 },
            fast: { pictures: ['fast', 'fastUp'], every: 2, size: 1.5 },
            you: {
                pictures: ['painter', 'painterUp'],
                every: 3,
                size: 1.9,
                faces: 'right',
                glow: '#ffc531',
            },
            skin: null,
            sting: null,
            shelf: null,
            door: null,
            fastDoor: null,
        },
        statuses: {
            marked: { pictures: ['marked'], size: 1.7 },
            ouch: { pictures: ['sparkle'], size: 1.8 },
        },
    },
    bursts: {
        bursts: {
            splash: {
                colors: [CORAL, '#ff9b8b', '#ffc531'],
                count: 34,
                speed: 13,
                size: 0.55,
                ring: SPLASH,
                seconds: 0.8,
                shake: 0.25,
            },
            many: {
                colors: ['#c93a26'],
                count: 0,
                says: '+{painted}',
                seconds: 1.2,
            },
            ouch: {
                colors: ['#0b5f58', TEAL],
                count: 14,
                speed: 8,
                says: 'Ouch!',
                seconds: 0.8,
                shake: 0.35,
            },
        },
        cues: [
            { on: 'spawn', who: 'splash', burst: 'splash' },
            { on: 'counter', counter: 'painted', at: 'you', burst: 'many' },
            { on: 'status', status: 'ouch', burst: 'ouch' },
        ],
    },
    sound: {
        sounds: {
            splat: {
                wave: 'noise',
                notes: [700],
                slide: 0.3,
                seconds: 0.3,
                volume: 0.25,
            },
            cheer: {
                wave: 'sine',
                notes: [523, 659, 784],
                seconds: 0.25,
                volume: 0.2,
            },
            ouch: {
                wave: 'square',
                notes: [220, 150],
                seconds: 0.25,
                volume: 0.16,
            },
            clink: { wave: 'sine', notes: [990], seconds: 0.08, volume: 0.1 },
            won: { wave: 'triangle', notes: [523, 659, 784], seconds: 0.7 },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
        },
        cues: [
            { on: 'spawn', who: 'splash', sound: 'splat' },
            { on: 'counter', counter: 'painted', sound: 'cheer' },
            { on: 'status', status: 'ouch', sound: 'ouch' },
            { on: 'spawn', who: 'can', sound: 'clink' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Painted', counter: 'painted', goal: 'goal', color: CORAL },
        { label: 'Hearts', counter: 'hearts', color: '#e5281f', low: 1 },
    ],
    bot: leader,
    spec: rules(1),
    // More to paint, sooner. Walls from level 3, and fast ones from level 5.
    next: (level) => (level <= LEVELS ? rules(level) : undefined),
};
