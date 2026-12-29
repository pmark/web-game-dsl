/** How it looks and sounds. The rules are in `spec.ts`. */
import type { GameDefinition } from '../../scaffold/definition';
import { randomFrom } from '../../src/gamespec/random';
import { glowPicture, ripples } from '../../src/gamespec/scenery';
import { svgPicture } from '../../src/gamespec/sprites';
import { escort, specFor } from './bot';
import { map } from './map';
import {
    CHARGE,
    HALO,
    HEIGHT,
    RANGE,
    TICKS_PER_SECOND,
    WIDTH,
    WINDS,
    canyonOf,
    gifts,
    idOf,
    pilot,
    places,
    specWith,
} from './spec';

/** The cliffs from their dark tops down to the lit edge, then the shore and deeper and deeper water. */
const CUTS = [
    [7.5, '#2f2a4d'],
    [5, '#40325a'],
    [3.1, '#5a3f64'],
    [1.7, '#835768'],
    [0.75, '#bf826b'],
    [0.2, '#f0c18a'],
    [0, '#6fb9b0'],
    [-0.4, '#2f8088'],
    [-1.6, '#246b7b'],
    [-3.4, '#1c566d'],
    [-5.2, '#18475f'],
] as const;

const VIEW = { width: 28, height: 42, follows: 'beacon', ahead: 0.6 };
const waterOf = (spec: GameDefinition['spec']) => canyonOf(idOf(spec));

function ground(g: CanvasRenderingContext2D, spec: GameDefinition['spec']) {
    const canyon = waterOf(spec);
    g.fillStyle = '#231f3d';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    for (const [wider, color] of CUTS) canyon.paint(g, color, wider);
    const random = randomFrom(7, 'rocks', idOf(spec).length);
    // Loose rocks on the cliffs, lit from the lamp's side.
    for (let i = 0; i < 260; i++) {
        const x = random.next() * WIDTH;
        const y = random.next() * HEIGHT;
        const size = 0.25 + random.next() * 0.8;
        const deep = -canyon.room({ x, y });
        if (deep < size + 1.2) continue;
        g.fillStyle = '#17142b66';
        g.beginPath();
        g.ellipse(x + 0.25, y + 0.35, size, size * 0.75, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = deep < 4 ? '#76506c' : '#4b3d66';
        g.beginPath();
        g.ellipse(x, y, size, size * 0.72, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = deep < 4 ? '#a8736f' : '#5f4c78';
        g.beginPath();
        g.ellipse(
            x - size * 0.2,
            y - size * 0.22,
            size * 0.55,
            size * 0.35,
            0,
            0,
            Math.PI * 2,
        );
        g.fill();
    }
    // The barge's route.
    g.strokeStyle = '#ffe0a359';
    g.lineWidth = 0.22;
    g.setLineDash([0.9, 1.3]);
    g.beginPath();
    for (const { x, y } of canyon.course) g.lineTo(x, y);
    g.stroke();
    g.setLineDash([]);
}

/** Streaks that run the way a wind blows. */
const FRAMES = 8;
const wind = ({ x, y }: { x: number; y: number }, frame: number) =>
    svgPicture(
        80,
        80,
        `<clipPath id="c"><circle cx="40" cy="40" r="39"/></clipPath><g clip-path="url(#c)" stroke="#e4f7f0" stroke-width="1.100" stroke-linecap="round" opacity=".5"><g transform="rotate(${
            x === 0 ? y * 90 : x < 0 ? 180 : 0
        } 40 40)">${[8, 17, 27, 36, 45, 55, 64, 73]
            .map((row, i) => {
                const at =
                    ((((i * 37) % 80) + (frame * 80) / FRAMES) % 100) - 10;
                const long = 9 + ((i * 5) % 8);
                return `<path d="M${at} ${row}h${long}" opacity="${
                    0.45 + (i % 3) * 0.25
                }"/>`;
            })
            .join('')}</g></g>`,
    );
const winds = Object.entries(WINDS).flatMap(([id, way]) =>
    Array.from(
        { length: FRAMES },
        (_, frame) => [`${id}${frame}`, wind(way, frame)] as const,
    ),
);

const TURNS = [0, 15, 30, 45, 60, 75, 90, 105];
const eye = (turn: number) =>
    svgPicture(
        60,
        60,
        `<circle cx="30" cy="30" r="28" fill="#0a2740" opacity=".35"/><circle cx="30" cy="30" r="17" fill="#0a2740" opacity=".5"/><g transform="rotate(${turn} 30 30)" fill="none" stroke-linecap="round"><circle cx="30" cy="30" r="5" fill="#061626"/>${[
            0, 120, 240,
        ]
            .map(
                (a) =>
                    `<path transform="rotate(${a} 30 30)" d="M30 21c9 0 13 8 10 14-4 8-17 9-22 0" stroke="#bdf0e4" stroke-width="1.800" opacity=".7"/><path transform="rotate(${a} 30 30)" d="M30 6c17 0 26 14 21 28" stroke="#7fd0cc" stroke-width="1.500" opacity=".5"/>`,
            )
            .join('')}</g>`,
    );

/** A drifter opens and closes as it flies. */
const drifter = (open: number) =>
    svgPicture(
        40,
        40,
        `<path d="M20 20C${24 - open} ${4 - open} 6 ${
            2 + open
        } 3 14c0 6 8 9 17 6ZM20 20C${24 - open} ${36 + open} 6 ${
            38 - open
        } 3 26c0-6 8-9 17-6Z" fill="#b83a6b"/><path d="M19 20C18 11 11 8 8 13c0 4 5 7 11 7ZM19 20C18 29 11 32 8 27c0-4 5-7 11-7Z" fill="#ff8f8a"/><ellipse cx="22" cy="20" rx="10" ry="4.500" fill="#4a1742"/><circle cx="29" cy="18" r="1.800" fill="#ffe9c9"/><circle cx="29" cy="22" r="1.800" fill="#ffe9c9"/>`,
    );

export const game: GameDefinition = {
    title: 'Beacon Defense',
    cabinet: {
        panel: '#2f7f86',
        trim: '#0b2029',
        marquee: '#ffe3a1',
        buttons: ['#e0573a', '#ffc91f'],
    },
    instructions:
        'The lamp barge never stops. Slide your thumb to sail the beacon, which shoots at whatever is near. Break the wrecks ahead of the barge, and be back before the drifters get to it. Embers double your fire.',
    floor: '#231f3d',
    ticksPerSecond: TICKS_PER_SECOND,
    view: VIEW,
    ground,
    layers: (spec) => {
        const canyon = waterOf(spec);
        return [
            ripples({
                depth: 1,
                color: '#d5f5ec48',
                width: 0.13,
                every: 3.4,
                // Only where a whole wave fits between the banks. A layer's
                // `y` counts from where the view is at its lowest.
                strength: ({ x, y }) =>
                    canyon.room({ x, y: y + HEIGHT - VIEW.height }) > 1.9
                        ? 1
                        : 0,
            }),
        ];
    },
    pilot,
    exhaust: {
        styles: {
            foam: {
                colors: ['#ffffff', '#c9f0ec', '#8fd0d4', '#4d93a4'],
                size: 0.24,
                weight: 0.6,
            },
        },
        spray: {
            style: 'foam',
            spread: 0.3,
            speed: 2.2,
            count: 90,
            seconds: 1.4,
        },
        wake: { back: 1, side: 0.4 },
    },
    radar: {
        height: 9,
        line: '#ffffff70',
        dots: {
            ember: '#ffd257',
            jam: '#e9d3b8',
            drifter: '#ff6f86',
            barge: '#ffc45c',
            beacon: '#7dffe0',
        },
    },
    sprites: {
        pictures: {
            barge: svgPicture(
                64,
                40,
                '<path d="M5 7h40c9 2 14 8 17 13-3 5-8 11-17 13H5C2 24 2 16 5 7Z" transform="translate(-1 3)" fill="#0b2338" opacity=".55"/><path d="M5 7h40c9 2 14 8 17 13-3 5-8 11-17 13H5C2 24 2 16 5 7Z" fill="#7a3b3f"/><path d="M8 10h36c7 2 11 6 14 10-3 4-7 8-14 10H8c-2-7-2-13 0-20Z" fill="#d98a4e"/><path d="M12 13h8v14h-8ZM42 14l9 6-9 6Z" fill="#a85a3f"/><circle cx="31" cy="20" r="10" fill="#7a3b3f"/><circle cx="31" cy="20" r="8" fill="#ffd36e"/><circle cx="31" cy="20" r="4.500" fill="#fffbe6"/>',
            ),
            beacon: svgPicture(
                44,
                32,
                '<path d="M4 7h22c8 1 13 5 15 9-2 4-7 8-15 9H4C2 19 2 13 4 7Z" transform="translate(-1 2.500)" fill="#0b2338" opacity=".55"/><path d="M4 7h22c8 1 13 5 15 9-2 4-7 8-15 9H4C2 19 2 13 4 7Z" fill="#0f6f73"/><path d="M7 10h18c6 1 10 3 12 6-2 3-6 5-12 6H7c-1-4-1-8 0-12Z" fill="#7dffe0"/><circle cx="19" cy="16" r="6" fill="#0f4f5c"/><circle cx="19" cy="16" r="3.600" fill="#f2fff9"/><path d="M24 14.500h12v3H24Z" fill="#0f4f5c"/>',
            ),
            reach: {
                ring: '#7dffe03d',
                width: 0.06,
                rings: 1,
            },
            // The light of the lamp, up to where it pushes the beacon away.
            halo: svgPicture(
                80,
                80,
                '<radialGradient id="l"><stop offset=".2" stop-color="#ffd36e" stop-opacity=".55"/><stop offset="1" stop-color="#ffb545" stop-opacity=".08"/></radialGradient><circle cx="40" cy="40" r="39" fill="url(#l)" stroke="#ffe0a3" stroke-width=".8" stroke-opacity=".6" stroke-dasharray="4 4"/>',
            ),
            jam: svgPicture(
                60,
                60,
                '<ellipse cx="29" cy="34" rx="27" ry="24" fill="#0b2338" opacity=".45"/><g stroke="#3b2440" stroke-width="2.500" stroke-linejoin="round"><path d="M4 20 52 34l-3 8L2 28Z" fill="#a9785f"/><path d="M12 50 40 6l8 5-28 44Z" fill="#c99a74"/><path d="M24 4 34 3l8 50-9 3Z" fill="#8a5f5b"/><path d="M6 38 54 18l3 7L9 46Z" fill="#dcb58a"/></g><path d="m22 12 14 4-12 12Z" fill="#f3e6d2" opacity=".9"/>',
            ),
            ember: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="19" fill="#ffb545" opacity=".22"/><circle cx="20" cy="20" r="13" fill="#ffb545" opacity=".35"/><path d="M20 4c2 8 11 11 9 20-1 6-5 9-9 9s-9-3-9-9c0-5 4-6 5-10 2 2 3 3 3 5 2-4 2-9 1-15Z" fill="#ff7d3b"/><path d="M20 17c1 4 5 5 4 10-1 3-2 4-4 4s-5-1-5-5c0-3 3-4 5-9Z" fill="#ffeaa0"/>',
            ),
            dock: svgPicture(
                60,
                60,
                '<circle cx="30" cy="30" r="29" fill="#ffe39b" opacity=".2"/><circle cx="30" cy="30" r="20" fill="#5a3f64"/><circle cx="30" cy="30" r="16" fill="#f6ead2"/><path d="M30 14a16 16 0 0 1 14 8L30 30ZM30 46a16 16 0 0 1-14-8l14-8Z" fill="#e0605a"/><circle cx="30" cy="30" r="7" fill="#ffd257"/><circle cx="30" cy="30" r="3.500" fill="#fffbe6"/>',
            ),
            pulse: glowPicture('#d7fff0', 1),
            glow: glowPicture('#ffcf5c', 0.7),
            drift0: drifter(0),
            drift1: drifter(5),
            drift2: drifter(9),
            ...Object.fromEntries(winds),
            ...Object.fromEntries(
                TURNS.map((turn, i) => [`eye${i}`, eye(turn)]),
            ),
        },
        kinds: {
            bank: null,
            pool: null,
            ...Object.fromEntries(
                Object.keys(WINDS).map((id) => [
                    id,
                    {
                        pictures: Array.from(
                            { length: FRAMES },
                            (_, i) => `${id}${i}`,
                        ),
                        every: 2,
                    },
                ]),
            ),
            eye: {
                pictures: TURNS.map((_, i) => `eye${i}`),
                every: 3,
                size: 5,
            },
            reach: { pictures: ['reach'] },
            dock: { pictures: ['dock'], size: 3 },
            ember: { pictures: ['ember'], size: 1.7 },
            jam: { pictures: ['jam'], size: 1.25 },
            halo: { pictures: ['halo'], size: HALO / (HALO - 1) },
            barge: { pictures: ['barge'], size: 1.6, heads: true },
            pulse: { pictures: ['pulse'], size: 1.8 },
            beacon: { pictures: ['beacon'], size: 1.6, heads: true },
            drifter: {
                pictures: ['drift0', 'drift1', 'drift2', 'drift1'],
                every: 3,
                size: 1.7,
                heads: true,
            },
        },
        statuses: { bright: { pictures: ['glow'], size: 2.6 } },
    },
    trails: { pulse: { color: '#b8ffe6', seconds: 0.14, width: 0.25 } },
    bursts: {
        bursts: {
            pop: {
                colors: ['#ff8f8a', '#b83a6b', '#ffe9c9'],
                count: 12,
                speed: 8,
                seconds: 0.5,
            },
            crack: {
                colors: ['#dcb58a', '#a9785f', '#f3e6d2'],
                count: 26,
                speed: 9,
                seconds: 0.8,
                shake: 0.15,
            },
            hit: {
                colors: ['#ffd36e', '#ff7d3b', '#ffffff'],
                count: 34,
                speed: 11,
                seconds: 0.9,
                ring: 5,
                shake: 0.7,
            },
            ember: {
                colors: ['#ffb545', '#ffeaa0'],
                says: 'Double fire!',
                count: 16,
                speed: 6,
                seconds: 1,
            },
            home: {
                colors: ['#ffd36e', '#ffffff', '#7dffe0'],
                count: 60,
                speed: 13,
                seconds: 1.3,
                ring: 9,
            },
            rises: { colors: ['#ff8f8a'], count: 6, speed: 4, seconds: 0.4 },
        },
        cues: [
            { on: 'spawn', who: 'drifter', burst: 'rises' },
            { on: 'defeat', who: 'drifter', burst: 'pop' },
            { on: 'defeat', who: 'jam', burst: 'crack' },
            { on: 'remove', who: 'target', burst: 'hit' },
            { on: 'remove', who: 'ember', burst: 'ember' },
            { on: 'remove', who: 'dock', burst: 'home' },
        ],
    },
    sound: {
        sounds: {
            pulse: [
                {
                    wave: 'noise',
                    notes: [500],
                    slide: 0.4,
                    seconds: 0.035,
                    volume: 0.1,
                },
                {
                    wave: 'triangle',
                    notes: [140],
                    slide: 0.5,
                    seconds: 0.05,
                    volume: 0.2,
                },
            ],
            pop: {
                wave: 'triangle',
                notes: [392, 262],
                seconds: 0.12,
                volume: 0.2,
            },
            crack: {
                wave: 'noise',
                notes: [420],
                slide: 0.3,
                seconds: 0.35,
                volume: 0.4,
            },
            hit: [
                {
                    wave: 'noise',
                    notes: [240],
                    slide: 0.4,
                    seconds: 0.4,
                    volume: 0.5,
                },
                {
                    wave: 'triangle',
                    notes: [110, 82],
                    seconds: 0.4,
                    volume: 0.5,
                },
            ],
            ember: { wave: 'triangle', notes: [523, 784], seconds: 0.25 },
            won: {
                wave: 'triangle',
                notes: [392, 523, 659, 784],
                seconds: 0.7,
            },
            lost: { wave: 'sine', notes: [330, 247, 185], seconds: 0.9 },
        },
        cues: [
            { on: 'spawn', who: 'pulse', sound: 'pulse' },
            { on: 'defeat', who: 'drifter', sound: 'pop' },
            { on: 'defeat', who: 'jam', sound: 'crack' },
            { on: 'remove', who: 'target', sound: 'hit' },
            { on: 'remove', who: 'ember', sound: 'ember' },
            { on: 'won', sound: 'won' },
            { on: 'lost', sound: 'lost' },
        ],
    },
    tally: [
        { label: 'Lamp', counter: 'charge', color: '#ffd36e', low: 1 },
        { label: 'Score', counter: 'score' },
    ],
    score: 'score',
    bot: () => escort(1),
    places: {
        ...places,
        map,
        // Lamps saved anywhere help everywhere, so it pays to go back.
        marks: {
            counter: 'charge',
            most: CHARGE,
            color: '#ffd36e',
            gives: (lamps) => {
                const embers = gifts(lamps);
                return embers
                    ? `${lamps} lamps: ${embers} extra ${
                          embers === 1 ? 'ember' : 'embers'
                      }`
                    : undefined;
            },
        },
        nodes: places.nodes.map((place, i) => ({
            ...place,
            spec: (lamps: number) => specWith(place.id, lamps),
            bot: () => escort(i + 1),
        })),
    },
    spec: specFor(1),
};
