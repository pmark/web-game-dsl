/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { matchmaker } from './player';
import { LEVELS, pondFor, recipes } from './ponds';
import { MOST_ICE, TICKS_PER_SECOND, WAYS, rules } from './spec';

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
/** A dark hole with a broken rim of ice. */
const hole = svgPicture(
    100,
    100,
    '<path d="M50 3 72 9l19 17 6 25-8 24-19 17-22 5-24-7L8 72 3 48l9-24L30 8Z" fill="#e6f7ff"/><path d="M50 10 69 15l16 15 5 21-7 20-16 14-19 5-20-6-13-16-5-20 8-20 15-13Z" fill="#1c4f70"/><path d="M50 18 66 22l12 13 4 16-6 16-12 11-16 4-17-5-10-13-4-16 6-16 13-10Z" fill="#123a56"/><g fill="none" stroke="#6fb4d1" stroke-width="3" stroke-linecap="round" opacity=".7"><path d="M34 42q6-5 12 0t12 0M42 60q6-5 12 0t12 0"/></g>',
);
const rock = svgPicture(
    100,
    100,
    '<path d="M50 5 78 14l17 27-4 31-24 21-33 1L9 74 5 42l17-28Z" fill="#454c63"/><path d="M50 5 78 14l17 27-9 20-32 9-32-8L5 42l17-28Z" fill="#79819a"/><path d="M22 14 50 5l28 9 8 13q-12 9-22 3-10 9-20 1-12 7-29-5Z" fill="#fff"/><path d="m30 52 12 8m18-10-6 14" stroke="#5a627b" stroke-width="4" stroke-linecap="round"/>',
);
const fire = (tall: number, lean: number) =>
    svgPicture(
        100,
        100,
        `<circle cx="50" cy="54" r="44" fill="#ffb84d" opacity=".25"/><g fill="#6b7288" stroke="#3f465a" stroke-width="2"><circle cx="16" cy="62" r="10"/><circle cx="28" cy="80" r="10"/><circle cx="50" cy="87" r="10"/><circle cx="72" cy="80" r="10"/><circle cx="84" cy="62" r="10"/></g><path d="m26 74 48-14M26 60l48 14" stroke="#7a4a26" stroke-width="10" stroke-linecap="round"/><path d="M50 ${tall}q${
            22 + lean
        } 24 20 44-3 18-20 18T30 ${
            44 + tall
        }q0-10 8-18 2 8 6 8 2-16 6-34Z" fill="#f2603c"/><path d="M50 ${
            tall + 24
        }q${
            12 + lean
        } 14 10 26-2 10-10 10t-10-10q0-12 10-26Z" fill="#ffd95e"/>`,
    );
/** On its belly and seen from the side, sliding to the right. */
const penguin = (flap: number) =>
    svgPicture(
        110,
        84,
        `<ellipse cx="54" cy="74" rx="44" ry="7" fill="#143247" opacity=".3"/><path d="M8 50Q0 40 2 32l14 10Z" fill="#f59a33"/><path d="M10 48q4-32 44-32 24-14 40 2 12 14 0 28-12 26-44 26-34 0-40-24Z" fill="#26304d"/><path d="M22 60q20-8 42-10 14-4 26-4-10 24-40 24-20 0-28-10Z" fill="#fff"/><path d="M44 36Q34 ${
            52 + flap
        } 18 ${
            50 + flap
        }q8-14 26-14Z" fill="#141b30"/><circle cx="82" cy="30" r="8" fill="#fff"/><circle cx="84" cy="30" r="4" fill="#141b30"/><path d="m96 30 13 6-13 5Z" fill="#f59a33"/><path d="M62 47q12 6 26 1" stroke="#e5483a" stroke-width="7" stroke-linecap="round" fill="none"/>`,
    );
const IMP_EYES =
    '<path d="m30 40 14 7m26-7-14 7" stroke="#123a56" stroke-width="4" stroke-linecap="round"/><circle cx="38" cy="52" r="5" fill="#123a56"/><circle cx="62" cy="52" r="5" fill="#123a56"/><path d="M36 66q14 12 28 0l-5 1-4 6-5-5-5 5-4-6Z" fill="#fff" stroke="#123a56" stroke-width="2"/>';
const imp = (turn: number, face = IMP_EYES) =>
    svgPicture(
        100,
        100,
        `<g transform="rotate(${turn} 50 50)"><path d="m50 1 8 16 15-9 1 18 18-1-8 16 15 9-15 9 8 16-18-1-1 18-15-9-8 16-8-16-15 9-1-18-18 1 8-16L1 50l15-9-8-16 18 1 1-18 15 9Z" fill="#4fd0ea" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></g><circle cx="50" cy="52" r="29" fill="#b8f1ff"/>${face}`,
    );
const stars = svgPicture(
    100,
    100,
    '<g fill="#ffd95e" stroke="#a06a10" stroke-width="2"><path d="m18 10 4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1Z"/><path d="m82 10 4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1Z"/><path d="m50 0 4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1Z"/></g>',
);
const wild = (face: keyof typeof FACES) =>
    svgPicture(
        100,
        100,
        `${COATS.map(([coat], i) => {
            const at = (turn: number) =>
                `${50 + 47 * Math.cos(turn)} ${50 + 47 * Math.sin(turn)}`;
            const slice = (Math.PI * 2) / COATS.length;
            return `<path d="M50 50 ${at(i * slice)}A47 47 0 0 1 ${at(
                (i + 1) * slice,
            )}Z" fill="${coat}"/>`;
        }).join(
            '',
        )}<circle cx="50" cy="50" r="47" fill="none" stroke="#fff" stroke-width="5"/><circle cx="50" cy="52" r="29" fill="#fff8e8"/>${
            FACES[face]
        }`,
    );
const TURNS = { right: 0, down: 90, left: 180, up: 270 } as const;
const streaks = (way: keyof typeof TURNS, count: number, thick: number) => {
    const lines = Array.from({ length: count }, (_, i) => {
        const y = 12 + ((i * 37) % 80);
        const x = 4 + ((i * 53) % 50);
        return `<path d="M${x} ${y}h${22 + ((i * 17) % 16)}q9 0 7-6t-9-2"/>`;
    }).join('');
    return svgPicture(
        100,
        100,
        `<g transform="rotate(${TURNS[way]} 50 50)" fill="none" stroke="#fff" stroke-width="${thick}" stroke-linecap="round" opacity=".75">${lines}</g>`,
    );
};
/** What the level asks for, as a picture, for whoever doesn't read. */
const sign = (inner: string) =>
    svgPicture(
        200,
        110,
        `<rect x="4" y="4" width="192" height="102" rx="26" fill="#fffdf4" stroke="#142a3a" stroke-width="5"/>${inner}`,
    );
const dot = (x: number, y: number, r: number, color: string) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${INK}" stroke-width="3"/><circle cx="${
        x - r * 0.35
    }" cy="${y - 2}" r="${r * 0.14}" fill="${INK}"/><circle cx="${
        x + r * 0.35
    }" cy="${y - 2}" r="${r * 0.14}" fill="${INK}"/><path d="M${x - r * 0.3} ${
        y + r * 0.3
    }q${r * 0.3} ${r * 0.35} ${
        r * 0.6
    } 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const ARROW =
    '<path d="M88 55h22m-9-10 11 10-11 10" fill="none" stroke="#142a3a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>';
const SIGNS = {
    warm: sign(
        `${dot(32, 55, 19, COATS[0][0])}${dot(
            66,
            55,
            19,
            COATS[0][0],
        )}${ARROW}<path d="M153 86c-24-17-30-29-26-40 5-10 20-9 26 3 6-12 21-13 26-3 4 11-2 23-26 40Z" fill="#f2603c" stroke="${INK}" stroke-width="3"/>`,
    ),
    melt: sign(
        `<rect x="24" y="30" width="50" height="50" rx="11" fill="#9fdcf2" stroke="${INK}" stroke-width="3"/><path d="M34 52V42q0-3 4-3h10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>${ARROW}<path d="M124 82h54q-3-12-13-12-4-9-14-8-10 0-13 9-11-1-14 11Z" fill="#9fdcf2" stroke="${INK}" stroke-width="3"/><path d="M151 24q12 16 0 24-12-8 0-24Z" fill="#f2603c"/>`,
    ),
    gold: sign(
        `${dot(32, 55, 21, COATS[3][0])}${dot(
            66,
            55,
            21,
            COATS[3][0],
        )}${ARROW}${dot(153, 55, 34, COATS[4][0])}`,
    ),
};
const flake = `url("data:image/svg+xml,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="46" height="46"><path d="M23 11v24M12.600 17l20.800 12m0-12-20.800 12" stroke="#fff" stroke-width="2.500" stroke-linecap="round" opacity=".5"/></svg>',
)}")`;

const small = [1, 2, 3];
const all = COATS.map((_, index) => index + 1);

export const game: GameDefinition = {
    title: 'Huddle',
    instructions: `Slide your thumb to push the shovel. Bump two puffs of one color together, and they warm the pond. Shivering puffs turn to ice, and big huddles thaw it. ${MOST_ICE} blocks of ice and you lose. ${LEVELS} levels.`,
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
            hole,
            rock,
            fire1: fire(8, 0),
            fire2: fire(14, 4),
            fire3: fire(5, -4),
            penguin1: penguin(0),
            penguin2: penguin(-8),
            imp1: imp(0),
            imp2: imp(12),
            impGlad: imp(6, FACES.glad),
            stars,
            wild: wild('calm'),
            wildBlink: wild('blink'),
            ...Object.fromEntries(
                WAYS.flatMap((way) => [
                    [`whistle_${way}`, streaks(way, 5, 5)],
                    [`gust_${way}`, streaks(way, 12, 1.2)],
                    [`gust2_${way}`, streaks(way, 15, 0.9)],
                ]),
            ),
            ...Object.fromEntries(
                Object.entries(SIGNS).map(([id, one]) => [`sign_${id}`, one]),
            ),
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
            hole: 'hole',
            rainbow: null,
            breeze: null,
            fallingWild: { pictures: ['far', 'nearer', 'near'], every: 6 },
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
            plus: null,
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
            wild: {
                pictures: [...Array(9).fill('wild'), 'wildBlink'],
                every: 6,
                size: 1.12,
                glow: '#ffffff',
            },
            rock: { pictures: ['rock'], size: 1.1 },
            fire: {
                pictures: ['fire1', 'fire2', 'fire3', 'fire2'],
                every: 3,
                size: 1.5,
                glow: '#ffb84d',
            },
            ...Object.fromEntries(
                [1, 2].map((i) => [
                    `penguin${i}`,
                    {
                        pictures: ['penguin1', 'penguin2'],
                        every: 7,
                        size: 1.35,
                        faces: 'right',
                    },
                ]),
            ),
            imp: { pictures: ['imp1', 'imp2'], every: 4, size: 1.35 },
            gladImp: { pictures: ['impGlad'], size: 1.35 },
            ...Object.fromEntries(
                WAYS.flatMap((way) => [
                    [`whistle_${way}`, `whistle_${way}`],
                    [
                        `gust_${way}`,
                        {
                            pictures: [`gust_${way}`, `gust2_${way}`],
                            every: 4,
                        },
                    ],
                ]),
            ),
            ...Object.fromEntries(
                Object.keys(SIGNS).map((id) => [
                    `sign_${id}`,
                    { pictures: [`sign_${id}`], size: 1.9 },
                ]),
            ),
            ...Object.fromEntries(
                Array.from({ length: 7 }, (_, i) => [`part${i + 1}`, null]),
            ),
            shovel: { pictures: ['shovel'], size: 2.3, heads: true },
        },
        statuses: {
            dizzy: { pictures: ['stars'], size: 1.3 },
        },
    },
    tally: [
        { label: 'Goal', counter: 'done', goal: 'goal', color: '#ffb84d' },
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
                says: '+{done}',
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
            { on: 'spawn', who: 'plus', burst: 'points' },
            { on: 'spawn', who: 'hug', burst: 'glow' },
            { on: 'spawn', who: 'bigHug', burst: 'bigGlow' },
            { on: 'spawn', who: 'aurora', burst: 'aurora' },
            { on: 'spawn', who: 'ice', burst: 'freeze' },
            { on: 'status', who: 'frosty', status: 'dizzy', burst: 'thaw' },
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
            whistle: {
                wave: 'sine',
                notes: [700, 980, 860],
                slide: 1.3,
                seconds: 0.7,
                volume: 0.08,
            },
            bonk: {
                wave: 'triangle',
                notes: [900, 500, 700],
                seconds: 0.2,
                volume: 0.2,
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
            { on: 'spawn', who: 'whistle', sound: 'whistle' },
            { on: 'status', who: 'frosty', status: 'dizzy', sound: 'bonk' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    bot: matchmaker,
    spec: rules(pondFor(1)),
    next: (level) => (level <= LEVELS ? rules(pondFor(level)) : undefined),
    called: (level) => recipes[level - 1]?.name,
};
