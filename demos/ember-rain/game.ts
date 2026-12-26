/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { svgPicture } from '../../src/gamespec/sprites';
import { keeper, specFor } from './bot';
import { GROUND_Y, HEIGHT, HOUSES, WIDTH, levels } from './spec';

/** A soft ball of light. */
const glow = (inner: string, outer: string, strength = 0.9) =>
    svgPicture(
        40,
        40,
        `<radialGradient id="g"><stop offset=".25" stop-color="${inner}" stop-opacity="${strength}"/><stop offset=".8" stop-color="${outer}" stop-opacity="${
            strength * 0.6
        }"/><stop offset="1" stop-color="${outer}" stop-opacity="0"/></radialGradient><circle cx="20" cy="20" r="20" fill="url(#g)"/>`,
    );

const house = (wall: string, roof: string, tall: number) =>
    svgPicture(
        30,
        36,
        `<path d="M4 ${20 - tall}h22v${16 + tall}H4Z" fill="${wall}"/>
<path d="M1 ${21 - tall} 15 ${8 - tall}l14 13Z" fill="${roof}"/>
<path d="M21 ${8 - tall}h4v9l-4-4Z" fill="${roof}"/>
<path d="M8 ${24 - tall}h5v6H8ZM17 ${24 - tall}h5v6h-5Z" fill="#ffd98a"/>
<path d="M12.500 36v-6h5v6Z" fill="#3a2340"/>`,
    );
const WALLS = [
    '#7a4b73',
    '#925668',
    '#6a4a80',
    '#a0625f',
    '#75507a',
    '#8a5a5e',
];

function scene(g: CanvasRenderingContext2D, u: number) {
    const sky = g.createLinearGradient(0, 0, 0, HEIGHT * u);
    for (const [part, color] of [
        [0, '#0d1026'],
        [0.55, '#2a2350'],
        [0.85, '#6b3a63'],
        [1, '#a8566a'],
    ] as const)
        sky.addColorStop(part, color);
    g.fillStyle = sky;
    g.fillRect(0, 0, WIDTH * u, HEIGHT * u);
    for (let i = 0; i < 70; i++) {
        const x = (i * 5.77) % WIDTH;
        const y = (i * i * 0.37) % 19;
        g.globalAlpha = 0.25 + ((i * 13) % 10) / 18;
        g.fillStyle = i % 5 ? '#e9dcff' : '#ffd9b0';
        const wide = i % 9 ? 0.07 : 0.13;
        g.fillRect(x * u, y * u, wide * u, wide * u);
    }
    g.globalAlpha = 1;
    for (const [color, base, high, wide] of [
        ['#3b2752', 22.5, 1.5, 0.5],
        ['#291b3f', 24.4, 0.8, 0.8],
    ] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, HEIGHT * u);
        for (let x = 0; x <= WIDTH; x += 0.25)
            g.lineTo(x * u, (base + Math.sin(x * wide + base) * high) * u);
        g.lineTo(WIDTH * u, HEIGHT * u);
        g.fill();
    }
    g.fillStyle = '#170f28';
    g.fillRect(0, (GROUND_Y - 0.1) * u, WIDTH * u, 3 * u);
}

const FIRE = glow('#fff2b8', '#ff7a3c');
const BURST = glow('#ffffff', '#c79bff', 0.85);
const ICE = glow('#eafcff', '#69b8e6', 0.7);
const STEAM = glow('#fff6e9', '#ffb7c9', 0.8);
const steady = (picture: string, size = 1.25) => ({
    pictures: [picture],
    size,
});

export const game: GameDefinition = {
    title: 'Ember Rain',
    instructions:
        'Tap the sky to burst what falls on the town. Each tap sends up a rocket, which takes a moment, so tap ahead. A popped ember flares and can pop the next. A popped ice shard leaves a frost cloud. When fire meets frost, steam clears the sky around it.',
    page: '#0d1026',
    floor: '#2a2350',
    scene,
    sprites: {
        pictures: {
            fire: FIRE,
            burst: BURST,
            ice: ICE,
            steam: STEAM,
            launcher: svgPicture(
                30,
                24,
                '<path d="M1 24C2 13 8 9 15 9s13 4 14 15Z" fill="#4a3468"/><path d="M11 12V2h8v10Z" fill="#c79bff"/><path d="M5 20h20" stroke="#ffd98a" stroke-width="2" stroke-dasharray="3 3"/>',
            ),
            rocket: svgPicture(
                20,
                20,
                '<circle cx="10" cy="10" r="9" fill="#c79bff" opacity=".4"/><circle cx="10" cy="10" r="5" fill="#fff"/>',
            ),
            cross: svgPicture(
                20,
                20,
                '<path d="M10 1v6m0 6v6M1 10h6m6 0h6" stroke="#e8d8ff" stroke-width="2"/>',
            ),
            ember: svgPicture(
                20,
                44,
                '<path d="M10 0c3 12 8 22 8 30a8 8 0 0 1-16 0C2 22 7 12 10 0Z" fill="#ff7a3c" opacity=".45"/><circle cx="10" cy="33" r="7.500" fill="#ff9a4a"/><circle cx="10" cy="34" r="4" fill="#fff2b8"/>',
            ),
            shard: svgPicture(
                20,
                44,
                '<path d="M10 4c2 10 6 18 6 26H4C4 22 8 14 10 4Z" fill="#69b8e6" opacity=".4"/><path d="m10 24 7 9-7 11-7-11Z" fill="#bfeaf8"/><path d="m10 24 0 20 7-11Z" fill="#7cc4e8"/>',
            ),
            splitter: svgPicture(
                24,
                44,
                '<path d="M12 0c3 10 10 20 10 29a10 10 0 0 1-20 0C2 20 9 10 12 0Z" fill="#ff5a5a" opacity=".45"/><circle cx="8" cy="32" r="6" fill="#ff8f5a"/><circle cx="17" cy="32" r="6" fill="#ffb05a"/><circle cx="12" cy="37" r="6" fill="#fff2b8"/>',
            ),
            smoke: glow('#4a3a58', '#241a33', 0.7),
            ...Object.fromEntries(
                HOUSES.map((id, i) => [
                    id,
                    house(WALLS[i], '#3a2340', [0, 5, 2, 7, 1, 4][i]),
                ]),
            ),
        },
        kinds: {
            ground: null,
            finger: null,
            smoke: steady('smoke', 1.8),
            ...Object.fromEntries(HOUSES.map((id) => [id, steady(id, 1.35)])),
            ember: steady('ember', 2.4),
            shard: steady('shard', 2.4),
            splitter: steady('splitter', 2),
            mark: steady('cross', 2.2),
            cross: steady('cross', 22),
            launcher: steady('launcher', 1.4),
            rocket: steady('rocket', 16),
            burst: steady('burst'),
            burst1: steady('burst'),
            burst2: steady('burst'),
            burst3: steady('burst'),
            flame: steady('fire'),
            flame1: steady('fire'),
            flame2: steady('fire'),
            frost: steady('ice'),
            steam: steady('steam'),
            steam1: steady('steam'),
            steam2: steady('steam'),
            steam3: steady('steam'),
        },
    },
    trails: {
        rocket: { color: '#d9b8ff', width: 0.24, seconds: 1.6 },
    },
    bursts: {
        bursts: {
            sparks: {
                colors: ['#ffd98a', '#ff7a3c', '#ff5a5a'],
                count: 14,
                speed: 9,
                falls: 9,
            },
            chips: {
                colors: ['#eafcff', '#69b8e6'],
                count: 12,
                speed: 8,
                falls: 14,
            },
            cloud: {
                colors: ['#fff6e9', '#ffb7c9'],
                count: 24,
                speed: 14,
                ring: 5,
                seconds: 0.9,
            },
            crash: {
                colors: ['#ffd98a', '#925668', '#3a2340'],
                count: 26,
                speed: 11,
                falls: 26,
                seconds: 1,
                shake: 0.6,
            },
            saved: { colors: ['#ffd98a'], says: 'safe', seconds: 1.2 },
        },
        cues: [
            { on: 'defeat', who: 'ember', burst: 'sparks' },
            { on: 'defeat', who: 'splitter', burst: 'sparks' },
            { on: 'defeat', who: 'shard', burst: 'chips' },
            { on: 'spawn', who: 'steam', burst: 'cloud' },
            { on: 'defeat', who: 'house', burst: 'crash' },
            { on: 'state', state: 'after', at: 'house', burst: 'saved' },
        ],
    },
    sound: {
        sounds: {
            tap: {
                wave: 'sine',
                notes: [300],
                slide: 2.4,
                seconds: 0.16,
                volume: 0.2,
            },
            pop: {
                wave: 'noise',
                notes: [900],
                slide: 0.3,
                seconds: 0.2,
                volume: 0.3,
            },
            ice: {
                wave: 'triangle',
                notes: [1568, 1175],
                seconds: 0.18,
                volume: 0.25,
            },
            hiss: {
                wave: 'noise',
                notes: [5000],
                slide: 0.5,
                seconds: 0.5,
                volume: 0.25,
            },
            crash: {
                wave: 'noise',
                notes: [240],
                slide: 0.3,
                seconds: 0.6,
                volume: 0.6,
            },
            won: {
                wave: 'triangle',
                notes: [392, 494, 587, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [294, 233, 175], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'rocket', sound: 'tap' },
            { on: 'spawn', who: 'flame', sound: 'pop' },
            { on: 'spawn', who: 'frost', sound: 'ice' },
            { on: 'spawn', who: 'steam', sound: 'hiss' },
            { on: 'defeat', who: 'house', sound: 'crash' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Score', counter: 'score' },
        { label: 'Bursts', counter: 'shots', color: '#c79bff', low: 3 },
        { label: 'Homes', of: 'house', color: '#ffd98a', low: 1 },
    ],
    tap: { command: 'fire' },
    bot: keeper,
    levels,
    spec: specFor(1),
};
