/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { glowPicture, paintSky } from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { HEIGHT, LINE, TICKS_PER_SECOND, WIDTH, levels } from './spec';

const INK = '#2b1a24';
const BRASS = '#e2ae4f';
const line = `stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

/** A tin player from the front. `step` lifts one foot or the other. */
const tin = (coat: string, dark: string, hat: string, plays: string) =>
    [0, 1].map((step) =>
        svgPicture(
            56,
            56,
            `<g ${line}><rect x="17" y="${
                step ? 43 : 46
            }" width="9" height="8" rx="3" fill="${dark}"/><rect x="30" y="${
                step ? 46 : 43
            }" width="9" height="8" rx="3" fill="${dark}"/><path d="M15 29c0-6 5-8 13-8s13 2 13 8l1 17H14Z" fill="${coat}"/><path d="M22 23v23M34 23v23" stroke="${BRASS}" stroke-width="2.400"/><path d="M12 31c0-3 2-4 4-4M44 31c0-3-2-4-4-4" fill="none"/><circle cx="28" cy="16" r="8.500" fill="#f6d9b8"/>${hat}<circle cx="25" cy="17" r="1.300" fill="${INK}" stroke="none"/><circle cx="31" cy="17" r="1.300" fill="${INK}" stroke="none"/><circle cx="22.500" cy="20" r="1.700" fill="#e58a72" stroke="none"/><circle cx="33.500" cy="20" r="1.700" fill="#e58a72" stroke="none"/>${plays}</g>`,
        ),
    );
const shako = (color: string) =>
    `<path d="M20 11 21 2h14l1 9c-5-2-11-2-16 0Z" fill="${color}"/><path d="M19 12c6-3 12-3 18 0" stroke="${BRASS}" stroke-width="2.600" fill="none"/><path d="M28 2V-2" stroke="#fff1d6" stroke-width="3"/>`;
const drummers = tin(
    '#b8403f',
    '#6e2230',
    shako('#7c2433'),
    `<path d="M16 33h24v11c-7 4-17 4-24 0Z" fill="#fff1d6"/><path d="M16 35l6 9 6-9 6 9 6-9" stroke="#b8403f" stroke-width="1.800" fill="none"/><ellipse cx="28" cy="33" rx="12" ry="3.500" fill="#fffaf0"/><path d="M12 27l12 5M44 27l-12 5" stroke="#8a5a34" stroke-width="2.600"/>`,
);
const trumpeters = tin(
    '#5aa39c',
    '#2c6468',
    shako('#1f5157'),
    `<path d="M26 27h4v9l6 11H20l6-11Z" fill="${BRASS}"/><path d="M22 31h12v5H22Z" fill="#f3cf7d"/><ellipse cx="28" cy="47" rx="8" ry="2.500" fill="#7a4e22"/>`,
);
const tubas = tin(
    '#54406e',
    '#2f2344',
    `<path d="M18 12c0-9 20-9 20 0-6-2-14-2-20 0Z" fill="#3b2b52"/><circle cx="28" cy="4" r="2.500" fill="${BRASS}"/>`,
    `<path d="M10 40a18 13 0 0 0 36 0c0-8-6-12-13-11" fill="none" stroke="${INK}" stroke-width="9"/><path d="M10 40a18 13 0 0 0 36 0c0-8-6-12-13-11" fill="none" stroke="${BRASS}" stroke-width="5.500"/><ellipse cx="10" cy="33" rx="9" ry="7" fill="${BRASS}"/><ellipse cx="10" cy="32" rx="5.500" ry="4" fill="#7a4e22"/>`,
);

const cannon = svgPicture(
    72,
    72,
    `<g ${line}><path d="M26 44 28 8h16l2 36Z" fill="#fff1d6"/><path d="M27.500 18h17M27 28h18" stroke="#b8403f" stroke-width="5" stroke-linecap="butt"/><path d="M25 10h22" stroke="${BRASS}" stroke-width="5"/><path d="M12 46c6-9 42-9 48 0l-4 12H16Z" fill="#b8403f"/><path d="M18 48c6-5 30-5 36 0" stroke="#e58a72" fill="none"/><circle cx="19" cy="57" r="11" fill="#8a5a34"/><circle cx="53" cy="57" r="11" fill="#8a5a34"/><circle cx="19" cy="57" r="4" fill="${BRASS}"/><circle cx="53" cy="57" r="4" fill="${BRASS}"/><path d="M19 47v20M9 57h20M53 47v20M43 57h20" stroke-width="1.600"/></g>`,
);

/** A shelf in a toy shop at night, with a lamp above it. */
function scene(g: CanvasRenderingContext2D, u: number) {
    paintSky(g, ['#1f3b40', '#214046', '#1c3339', '#182a31']);
    // Wallpaper.
    g.fillStyle = '#ffffff08';
    for (let x = 0; x < WIDTH; x += 2) g.fillRect(x * u, 0, u, HEIGHT * u);
    // Light from the lamp.
    for (const [wide, color] of [
        [13, '#ffdf9c0a'],
        [9.5, '#ffdf9c0d'],
        [6, '#ffdf9c10'],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.ellipse(10 * u, 2 * u, wide * u, wide * 1.15 * u, 0, 0, 7);
        g.fill();
    }
    /** Toys that sleep on the shelves behind, as plain shapes. */
    const shape = (color: string, draw: () => void) => {
        g.fillStyle = color;
        g.beginPath();
        draw();
        g.fill();
    };
    const FAR = '#29494d';
    const shelf = (y: number) => {
        g.fillStyle = '#152429';
        g.fillRect(0, y * u, WIDTH * u, 0.5 * u);
        g.fillStyle = '#30545666';
        g.fillRect(0, y * u, WIDTH * u, 0.12 * u);
    };
    for (const [x, y, r] of [
        [3, 7.4, 1.5],
        [16.8, 15.5, 1.9],
    ])
        shape(FAR, () => {
            // A bear.
            g.arc(x * u, y * u, r * u, 0, 7);
            g.arc((x - r * 0.75) * u, (y - r * 0.8) * u, r * 0.42 * u, 0, 7);
            g.arc((x + r * 0.75) * u, (y - r * 0.8) * u, r * 0.42 * u, 0, 7);
        });
    shape(FAR, () => {
        // A doll's house.
        g.moveTo(13 * u, 9 * u);
        g.lineTo(13 * u, 6 * u);
        g.lineTo(15.5 * u, 3.9 * u);
        g.lineTo(18 * u, 6 * u);
        g.lineTo(18 * u, 9 * u);
    });
    g.fillStyle = '#f3cf7d30';
    for (const x of [13.8, 16.1]) g.fillRect(x * u, 6.7 * u, 1.1 * u, 1.1 * u);
    shape(FAR, () => {
        // A boat.
        g.moveTo(2 * u, 15.6 * u);
        g.lineTo(9 * u, 15.6 * u);
        g.lineTo(7.8 * u, 17.4 * u);
        g.lineTo(3.2 * u, 17.4 * u);
        g.moveTo(5.6 * u, 15.2 * u);
        g.lineTo(5.6 * u, 10.8 * u);
        g.lineTo(8.6 * u, 15.2 * u);
        g.moveTo(5.1 * u, 15.2 * u);
        g.lineTo(5.1 * u, 11.8 * u);
        g.lineTo(2.8 * u, 15.2 * u);
    });
    shelf(9);
    shelf(17.4);
    // The counter where the cannon stands, and the line that must hold.
    g.fillStyle = '#5b3a2b';
    g.fillRect(0, 28 * u, WIDTH * u, 2 * u);
    g.fillStyle = '#7d5338';
    g.fillRect(0, 28 * u, WIDTH * u, 0.35 * u);
    g.fillStyle = '#00000022';
    for (const [x, y] of [
        [1, 28.8],
        [7, 29.3],
        [12, 28.7],
        [16, 29.2],
    ])
        g.fillRect(x * u, y * u, 3.5 * u, 0.1 * u);
    g.fillStyle = '#f3cf7d55';
    for (let x = 0.3; x < WIDTH; x += 1)
        g.fillRect(x * u, LINE * u, 0.45 * u, 0.1 * u);
}

const note = svgPicture(
    30,
    30,
    `<g stroke="${INK}" stroke-width="1.500"><path d="M12 5 25 2v18h-3V8L15 9.500V24h-3Z" fill="#ffe9b0"/><ellipse cx="11" cy="24" rx="5" ry="3.800" fill="#ffe9b0"/><ellipse cx="21" cy="21" rx="5" ry="3.800" fill="#ffe9b0"/></g>`,
);

export const game: GameDefinition = {
    title: 'Brass Parade',
    cabinet: {
        panel: '#2f8f86',
        trim: '#1d1408',
        marquee: '#f4c95d',
        buttons: ['#d9472b', '#f4c95d'],
    },
    instructions:
        'Slide to move. The cannon shoots by itself when something is above it. Stop the tin band before it reaches the dotted line. Toys that you knock loose can take others with them, and you can catch them for points. Drummers keep the band quick. Small notes can be shot down, big ones can’t.',
    floor: '#182a31',
    ticksPerSecond: TICKS_PER_SECOND,
    scene,
    sprites: {
        pictures: {
            cannon,
            drummer0: drummers[0],
            drummer1: drummers[1],
            trumpeter0: trumpeters[0],
            trumpeter1: trumpeters[1],
            tuba0: tubas[0],
            tuba1: tubas[1],
            cork: svgPicture(
                20,
                30,
                `<path d="M4 4h12l2 22H2Z" fill="#d9a878" stroke="${INK}" stroke-width="2"/><path d="M4 9h12" stroke="#b07c4e" stroke-width="2"/>`,
            ),
            note,
            boom: svgPicture(
                48,
                48,
                `<circle cx="24" cy="24" r="22" fill="#54406e" opacity=".55"/><g stroke="${INK}" stroke-width="2"><path d="M27 8h4v24h-4Z" fill="#cdb4e6"/><path d="M31 8c8 3 9 8 6 14-1-5-3-7-6-8Z" fill="#cdb4e6"/><ellipse cx="22" cy="33" rx="9" ry="6.500" fill="#cdb4e6"/></g>`,
            ),
            block: svgPicture(
                54,
                42,
                `<rect x="1" y="1" width="52" height="40" rx="5" fill="${INK}"/><rect x="3" y="3" width="48" height="36" rx="4" fill="#c98c55"/><rect x="3" y="3" width="48" height="11" rx="4" fill="#e6b27a"/><rect x="14" y="16" width="26" height="17" rx="3" fill="#8f5a38"/>`,
            ),
            bird: svgPicture(
                60,
                50,
                `<g ${line}><path d="M8 27C10 12 34 8 44 22c5 9-4 19-18 19C15 41 8 36 8 27Z" fill="#e58a72"/><path d="M8 27-1 20l1 14Z" fill="#b8403f"/><path d="M18 24c8-3 16 1 16 8-8 4-15 0-16-8Z" fill="#fff1d6"/><path d="m45 21 11 4-10 5Z" fill="${BRASS}"/><circle cx="38" cy="20" r="2.200" fill="${INK}"/><path d="M24 11V5" stroke-width="3"/><path d="M24 5c-7-7-11 1-4 2M24 5c7-7 11 1 4 2" stroke="${BRASS}" stroke-width="3" fill="none"/></g>`,
            ),
            key: svgPicture(
                48,
                48,
                `<circle cx="24" cy="24" r="23" fill="#ffe9b0" opacity=".25"/><g fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"><path d="M24 22v19M24 34h7"/><path d="M24 20C10 2 4 22 24 20 44 22 38 2 24 20Z"/></g><g fill="none" stroke="#f3cf7d" stroke-width="4.500" stroke-linecap="round"><path d="M24 22v19M24 34h7"/><path d="M24 20C10 2 4 22 24 20 44 22 38 2 24 20Z"/></g>`,
            ),
            beat: { ring: '#e58a7238', width: 0.1, arcs: 6, turns: 5 },
            wound: glowPicture('#ffe9b0', 0.5),
            dented: glowPicture('#ff8a72', 0.7),
        },
        kinds: {
            knock: null,
            sight: null,
            sideLeft: null,
            sideRight: null,
            line: null,
            shelf: null,
            beat: null,
            block: { pictures: ['block'], size: 1 },
            bird: { pictures: ['bird'], size: 1.5, faces: 'right' },
            drummer: {
                pictures: ['drummer0', 'drummer1'],
                every: 6,
                size: 1.4,
            },
            trumpeter: {
                pictures: ['trumpeter0', 'trumpeter1'],
                every: 9,
                size: 1.4,
            },
            tuba: { pictures: ['tuba0', 'tuba1'], every: 12, size: 1.25 },
            drummerLoose: { pictures: ['drummer1'], size: 1.4, heads: true },
            trumpeterLoose: {
                pictures: ['trumpeter1'],
                size: 1.4,
                heads: true,
            },
            tubaLoose: { pictures: ['tuba1'], size: 1.45, heads: true },
            boom: { pictures: ['boom'], size: 1.15 },
            note: { pictures: ['note'], size: 1.7 },
            key: { pictures: ['key'], size: 1.5 },
            cork: { pictures: ['cork'], size: 1.6 },
            cannon: { pictures: ['cannon'], size: 1.4 },
        },
        statuses: {
            wound: { pictures: ['wound'], size: 2 },
            dented: { pictures: ['dented'], size: 2 },
        },
    },
    bursts: {
        bursts: {
            tin: {
                colors: ['#f3cf7d', '#fff1d6', '#b8403f'],
                count: 10,
                speed: 8,
                falls: 14,
                seconds: 0.6,
            },
            caught: {
                colors: ['#fff1d6', '#f3cf7d'],
                count: 10,
                says: '+{score}',
                seconds: 0.9,
            },
            wood: { colors: ['#e6b27a', '#8f5a38'], count: 7, falls: 16 },
            key: { colors: ['#ffe9b0'], count: 18, ring: 3, seconds: 0.7 },
            dented: {
                colors: ['#e58a72', '#fff1d6'],
                count: 18,
                shake: 0.45,
            },
        },
        cues: [
            { on: 'defeat', who: 'toy', burst: 'tin' },
            { on: 'defeat', who: 'bird', burst: 'caught' },
            { on: 'remove', who: 'block', burst: 'wood' },
            { on: 'status', status: 'wound', burst: 'key' },
            { on: 'status', status: 'dented', burst: 'dented' },
        ],
    },
    sound: {
        sounds: {
            // Low and short, like a cork from a bottle.
            pop: {
                wave: 'sine',
                notes: [170],
                slide: 0.55,
                seconds: 0.06,
                volume: 0.35,
            },
            tin: {
                wave: 'triangle',
                notes: [587, 440],
                seconds: 0.1,
                volume: 0.3,
            },
            wood: {
                wave: 'noise',
                notes: [700],
                slide: 0.5,
                seconds: 0.07,
                volume: 0.25,
            },
            key: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 0.35,
                volume: 0.4,
            },
            dented: {
                wave: 'triangle',
                notes: [165, 110],
                slide: 0.7,
                seconds: 0.35,
                volume: 0.55,
            },
            won: {
                wave: 'triangle',
                notes: [392, 392, 523, 659, 784],
                seconds: 0.9,
                volume: 0.45,
            },
            lost: { wave: 'sine', notes: [294, 247, 196, 147], seconds: 1.1 },
        },
        cues: [
            { on: 'spawn', who: 'cork', sound: 'pop' },
            { on: 'defeat', who: 'toy', sound: 'tin' },
            { on: 'defeat', who: 'bird', sound: 'key' },
            { on: 'remove', who: 'block', sound: 'wood' },
            { on: 'status', status: 'wound', sound: 'key' },
            { on: 'status', status: 'dented', sound: 'dented' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Band', of: 'toy', color: '#e2ae4f' },
        { label: 'Lives', counter: 'lives', color: '#e58a72', low: 1 },
    ],
    bot: keeper,
    levels,
    spec: specFor(1),
};
