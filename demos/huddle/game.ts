/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { matchmaker } from './bot';
import { LEVELS, MOST_ICE, TICKS_PER_SECOND, specFor } from './spec';

const INK = '#2b2f4a';
/** Each size's color and its darker shade: berry, honey, moss, plum and gold. */
const COATS = [
    ['#f2786d', '#cf5150'],
    ['#f7b04c', '#d58a2b'],
    ['#8cc56a', '#639c48'],
    ['#a58be0', '#7c62bd'],
    ['#ffd95e', '#e0ad2c'],
] as const;

const tufts = (color: string, count: number, far: number, wide: number) =>
    Array.from({ length: count }, (_, i) => {
        const turn = (i / count) * Math.PI * 2;
        const x = (50 + Math.cos(turn) * far).toFixed(1);
        const y = (50 + Math.sin(turn) * far).toFixed(1);
        return `<circle cx="${x}" cy="${y}" r="${wide}" fill="${color}"/>`;
    }).join('');
const cheeks =
    '<g fill="#fff" opacity=".35"><circle cx="24" cy="58" r="7"/><circle cx="76" cy="58" r="7"/></g>';
const FACES = {
    calm: `<g fill="${INK}"><circle cx="35" cy="47" r="6"/><circle cx="65" cy="47" r="6"/></g><g fill="#fff"><circle cx="37" cy="45" r="2"/><circle cx="67" cy="45" r="2"/></g><path d="M41 60q9 9 18 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    blink: `<path d="M28 48q7 5 14 0m16 0q7 5 14 0M41 60q9 9 18 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    // Eyes squeezed shut and chattering teeth.
    cold: `<path d="m29 41 11 6-11 6m42-12-11 6 11 6" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="m36 65 5-5 5 5 5-5 5 5 5-5 4 4" fill="none" stroke="${INK}" stroke-width="3.500" stroke-linejoin="round"/>`,
    glad: `<path d="M27 49q8-11 16 0m14 0q8-11 16 0" fill="none" stroke="${INK}" stroke-width="4.500" stroke-linecap="round"/><path d="M37 58h26q-2 15-13 15T37 58Z" fill="${INK}"/><path d="M43 67q7-5 14 0-3 6-7 6t-7-6Z" fill="#f2786d"/>`,
};
const puff = (size: number, face: keyof typeof FACES, aside = 0) => {
    const [coat, shade] = COATS[size - 1];
    const count = 9 + size;
    return svgPicture(
        100,
        100,
        `<g transform="translate(${aside} 0)">${tufts(
            shade,
            count,
            37,
            12,
        )}${tufts(
            coat,
            count,
            34,
            12,
        )}<circle cx="50" cy="50" r="38" fill="${coat}"/><ellipse cx="40" cy="26" rx="15" ry="7" fill="#fff" opacity=".35"/>${cheeks}${
            FACES[face]
        }${
            face === 'cold'
                ? '<path d="M14 40Q18 9 50 8t36 32q-9-10-18-2-9-10-18 0-9-10-18 0-9-8-18 2Z" fill="#dff4ff"/>'
                : ''
        }</g>`,
    );
};
const ice = svgPicture(
    100,
    100,
    `<rect x="7" y="9" width="86" height="86" rx="20" fill="#2f6f94"/><rect x="7" y="5" width="86" height="84" rx="20" fill="#d8f3ff" stroke="#fff" stroke-width="4"/><circle cx="50" cy="50" r="28" fill="#9fcbe0"/><g fill="none" stroke="#3d6c8c" stroke-width="4" stroke-linecap="round"><path d="M34 47h10m12 0h10M42 63q8-7 16 0"/></g><path d="M18 34V22q0-6 7-6h16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
);
/** From above and pointing right: a flat, cupped edge in front and a round back. */
const shovel = svgPicture(
    96,
    96,
    '<path d="M71 5Q60 48 71 91 62 95 53 88 20 78 20 48T53 8Q62 1 71 5Z" transform="translate(3 4)" fill="#143247" opacity=".35"/><path d="M71 5Q60 48 71 91 62 95 53 88 20 78 20 48T53 8Q62 1 71 5Z" fill="#e5483a" stroke="#7e1f1c" stroke-width="3" stroke-linejoin="round"/><path d="M71 5Q60 48 71 91l6-3Q67 48 77 8Z" fill="#fff" stroke="#7e1f1c" stroke-width="2.500" stroke-linejoin="round"/><path d="M53 18Q32 25 31 44" fill="none" stroke="#ff9d8a" stroke-width="5" stroke-linecap="round"/><rect x="25" y="42" width="34" height="12" rx="6" fill="#c98f52" stroke="#6d4320" stroke-width="2.500"/>',
);
/** Where someone is about to land. */
const shadow = (part: number) =>
    svgPicture(
        100,
        100,
        `<circle cx="50" cy="50" r="${
            48 * part
        }" fill="#143247" opacity=".32"/>`,
    );
const flake = `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46"><path d="M23 11v24M12.600 17l20.800 12m0-12-20.800 12" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".5"/></svg>',
)}")`;

const small = [1, 2, 3];
const all = COATS.map((_, index) => index + 1);
const seed = Date.now() % 100_000;

export const game: GameDefinition = {
    title: 'Huddle',
    instructions: `Slide your thumb to push the shovel. Bump two puffs of one color together, and they warm the pond. Shivering puffs turn to ice, and big huddles thaw it. ${MOST_ICE} blocks of ice and you lose.`,
    ticksPerSecond: TICKS_PER_SECOND,
    cabinet: {
        panel: '#7cc4d8',
        trim: '#142a3a',
        marquee: '#f4fbff',
        buttons: ['#e5483a', '#ffc91f'],
        art: flake,
    },
    floor: '#4f9ab5',
    scene(g, u) {
        const deep = g.createRadialGradient(
            9 * u,
            12 * u,
            2 * u,
            9 * u,
            13 * u,
            17 * u,
        );
        deep.addColorStop(0, '#6db7cc');
        deep.addColorStop(1, '#3c82a3');
        g.fillStyle = deep;
        g.fillRect(0, 0, 18 * u, 26 * u);
        g.lineCap = 'round';
        // Lines that skaters left.
        for (let i = 0; i < 26; i++) {
            const x = (i * 5.77) % 18;
            const y = (i * 8.31) % 26;
            g.strokeStyle = i % 3 ? '#ffffff1c' : '#ffffff30';
            g.lineWidth = 0.08 * u;
            g.beginPath();
            g.arc(x * u, y * u, (1.5 + (i % 4)) * u, i, i + 0.9);
            g.stroke();
        }
        // Snow banks around the edge, which everything bounces off.
        g.fillStyle = '#eef9ff';
        for (let i = 0; i < 88; i++) {
            const far = i % 44;
            const [x, y] = far < 18 ? [far + 0.5, 0] : [0, far - 18 + 0.5];
            const [px, py] = i < 44 ? [x, y] : [18 - x, 26 - y];
            g.beginPath();
            g.arc(
                px * u,
                py * u,
                (0.42 + 0.14 * Math.sin(i * 2.4)) * u,
                0,
                Math.PI * 2,
            );
            g.fill();
        }
    },
    sprites: {
        pictures: {
            shovel,
            ice,
            far: shadow(0.35),
            nearer: shadow(0.65),
            near: shadow(0.95),
            cheer: puff(5, 'glad'),
            ...Object.fromEntries(
                all.flatMap((size) => [
                    [`puff${size}`, puff(size, size > 3 ? 'glad' : 'calm')],
                    [`blink${size}`, puff(size, 'blink')],
                ]),
            ),
            ...Object.fromEntries(
                small.flatMap((size) => [
                    [`cold${size}`, puff(size, 'cold', -3)],
                    [`brr${size}`, puff(size, 'cold', 3)],
                ]),
            ),
        },
        kinds: {
            ...Object.fromEntries(
                small.flatMap((size) => [
                    [`sky${size}`, null],
                    [
                        `falling${size}`,
                        { pictures: ['far', 'nearer', 'near'], every: 6 },
                    ],
                ]),
            ),
            nudge: null,
            hug: null,
            bigHug: null,
            aurora: null,
            beat: null,
            ice: { pictures: ['ice'], size: 1.1 },
            ...Object.fromEntries(
                all.map((size) => [
                    `puff${size}`,
                    {
                        pictures: [
                            ...Array(9).fill(`puff${size}`),
                            `blink${size}`,
                        ],
                        every: 5 + size,
                        size: 1.08,
                    },
                ]),
            ),
            ...Object.fromEntries(
                small.map((size) => [
                    `cold${size}`,
                    {
                        pictures: [`cold${size}`, `brr${size}`],
                        every: 1,
                        size: 1.08,
                    },
                ]),
            ),
            cheer: { pictures: ['cheer'], size: 1.3, glow: '#fff3b8' },
            ...Object.fromEntries(
                Array.from({ length: 7 }, (_, i) => [`part${i + 1}`, null]),
            ),
            shovel: { pictures: ['shovel'], size: 2.3, heads: true },
        },
    },
    tally: [
        { label: 'Warmth', counter: 'warmth', goal: 'goal', color: '#ffb84d' },
        {
            label: 'Ice',
            of: 'ice',
            goal: MOST_ICE,
            color: '#d8f3ff',
            high: MOST_ICE - 2,
        },
        { label: 'Chain', counter: 'chain' },
    ],
    bursts: {
        bursts: {
            points: {
                colors: ['#fff3b8', '#ffb84d', '#fff'],
                says: '+{warmth}',
                count: 10,
                speed: 5,
                seconds: 0.8,
            },
            glow: { colors: ['#ffe2a0'], ring: 3.4, seconds: 0.45 },
            bigGlow: {
                colors: ['#ffd27a', '#fff', '#f2786d'],
                count: 18,
                speed: 9,
                ring: 5,
                shake: 0.18,
                seconds: 0.7,
            },
            aurora: {
                colors: ['#c8ffd8', '#ffd95e', '#a58be0', '#f2786d'],
                count: 60,
                speed: 14,
                ring: 9,
                shake: 0.4,
                seconds: 1.4,
            },
            freeze: {
                colors: ['#ffffff', '#cdefff'],
                count: 12,
                speed: 4,
                falls: 6,
                seconds: 0.5,
            },
            thaw: { colors: ['#e2f7ff', '#ffe2a0'], count: 12, speed: 6 },
            land: {
                colors: ['#ffffffcc'],
                count: 6,
                speed: 3,
                size: 0.22,
                seconds: 0.35,
            },
        },
        cues: [
            { on: 'spawn', who: 'beat', burst: 'points' },
            { on: 'spawn', who: 'hug', burst: 'glow' },
            { on: 'spawn', who: 'bigHug', burst: 'bigGlow' },
            { on: 'spawn', who: 'aurora', burst: 'aurora' },
            { on: 'spawn', who: 'ice', burst: 'freeze' },
            { on: 'expire', who: 'falling1', burst: 'land' },
            { on: 'expire', who: 'falling2', burst: 'land' },
            { on: 'expire', who: 'falling3', burst: 'land' },
        ],
    },
    sound: {
        sounds: {
            pop: {
                wave: 'sine',
                notes: [420, 630],
                slide: 1.2,
                seconds: 0.12,
                volume: 0.2,
            },
            hug: {
                wave: 'triangle',
                notes: [392, 523, 659],
                seconds: 0.26,
                volume: 0.22,
            },
            bigHug: {
                wave: 'triangle',
                notes: [392, 523, 659, 784],
                slide: 1.1,
                seconds: 0.45,
                volume: 0.26,
            },
            aurora: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047, 1319],
                seconds: 0.9,
                volume: 0.28,
            },
            brr: {
                wave: 'square',
                notes: [240, 262, 240],
                seconds: 0.16,
                volume: 0.05,
            },
            freeze: {
                wave: 'sine',
                notes: [1500, 1100],
                slide: 0.7,
                seconds: 0.25,
                volume: 0.18,
            },
            won: {
                wave: 'triangle',
                notes: [523, 659, 784, 1047],
                seconds: 0.8,
            },
            lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'nudge', sound: 'pop' },
            { on: 'spawn', who: 'hug', sound: 'hug' },
            { on: 'spawn', who: 'bigHug', sound: 'bigHug' },
            { on: 'spawn', who: 'aurora', sound: 'aurora' },
            { on: 'spawn', who: 'cold', sound: 'brr' },
            { on: 'spawn', who: 'ice', sound: 'freeze' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    bot: matchmaker,
    spec: specFor(seed),
    next: (level) =>
        level <= LEVELS ? specFor(seed + level, level) : undefined,
};
