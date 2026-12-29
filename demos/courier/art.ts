/** Pictures and sounds of Courier Run. Whatever is red hurts, and gold is what you are after. */
import type { SoundTable } from '../../src/gamespec/sound';
import type { GameSpec } from '../../src/gamespec/spec';
import { type SpriteTable, svgPicture } from '../../src/gamespec/sprites';
import { DOOR_Y, HEIGHT, START_Y, WIDTH } from './spec';

const INK = '#2a1f3d';

const COURIER = (left: number, right: number) =>
    svgPicture(
        40,
        44,
        `<ellipse cx="20" cy="40" rx="12" ry="3" fill="${INK}" opacity=".25"/>
<path d="M15 33v${left}M25 33v${right}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
<path d="M9 24c0-7 5-10 11-10s11 3 11 10v8c0 3-3 4-11 4S9 35 9 32Z" fill="#1f7ae0" stroke="#fff" stroke-width="2"/>
<path d="M11 21 29 33" stroke="#ffd45e" stroke-width="3"/><rect x="21" y="27" width="12" height="9" rx="2.500" fill="#b06a35" stroke="#fff" stroke-width="1.500"/>
<circle cx="20" cy="13" r="9" fill="#ffd9b8" stroke="#fff" stroke-width="2"/>
<path d="M10 11c0-7 5-9 10-9s10 2 10 8l5 2c-6 1-16-2-25-1Z" fill="#155bb0"/>
<circle cx="19" cy="15" r="1.500" fill="${INK}"/><circle cx="25" cy="15" r="1.500" fill="${INK}"/><path d="M20 18.500c1.500 1.200 3 1.200 4 0" stroke="${INK}" stroke-width="1.300" fill="none"/>`,
    );

/** A ride from above, driving to the right. */
const ride = (long: number, body: string, load: string) =>
    svgPicture(
        long,
        24,
        `<path d="M5 3h8M5 21h8M${long - 14} 3h8M${
            long - 14
        } 21h8" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><rect x="1.500" y="3" width="${
            long - 3
        }" height="18" rx="6" fill="${body}" stroke="#5c0f24" stroke-width="1.500"/>${load}<circle cx="${
            long - 3.5
        }" cy="7" r="1.800" fill="#fff3b0"/><circle cx="${
            long - 3.5
        }" cy="17" r="1.800" fill="#fff3b0"/>`,
    );

const BALL = svgPicture(
    32,
    32,
    `<path d="m16 0 4 6 7-3-1 7 6 3-5 5 4 6-7 1-1 7-7-3-6 4-2-7-7-1 3-7-4-5 6-3-1-7 7 2Z" fill="#a81836"/><circle cx="16" cy="16" r="10.500" fill="#ef3e4a"/><path d="M9 14c1-4 4-6 8-6" stroke="#ffb3a8" stroke-width="2.500" stroke-linecap="round" fill="none"/>`,
);

const ROLLER = (turn: number) =>
    svgPicture(
        32,
        32,
        `<circle cx="16" cy="16" r="15" fill="#ef3e4a" stroke="#5c0f24" stroke-width="1.500"/><g transform="rotate(${turn} 16 16)" stroke="#ffe3cf" stroke-width="4"><path d="M16 2v28M2 16h28"/></g><circle cx="16" cy="16" r="5" fill="#5c0f24"/>`,
    );

const BOULDER = (turn: number) =>
    svgPicture(
        48,
        48,
        `<path d="M15 3 32 2l12 10 3 16-9 14-16 4L7 40 1 25 5 10Z" fill="#c22340" stroke="#5c0f24" stroke-width="2"/><g transform="rotate(${turn} 24 24)"><circle cx="24" cy="24" r="17" fill="#ef3e4a"/><path d="m13 17 9 3 3 9m4-18-2 7 8 4M14 31l7 1" stroke="#8f1731" stroke-width="2.500" fill="none" stroke-linecap="round"/></g>`,
    );
/** Harmless yet, and thin. */
const SPARK = (way: string) =>
    svgPicture(
        120,
        16,
        `<path d="${way}" stroke="#ff8a4c" stroke-width="1.500" stroke-dasharray="6 6" fill="none"/>`,
    );
const BEAM = (way: string) =>
    svgPicture(
        120,
        16,
        `<path d="M2 8h116" stroke="#ef3e4a" stroke-width="10" stroke-linecap="round" opacity=".55"/><path d="${way}" stroke="#ef3e4a" stroke-width="4.500" fill="none" stroke-linejoin="round"/><path d="${way}" stroke="#fff" stroke-width="1.800" fill="none" stroke-linejoin="round"/>`,
    );

const LETTERBOX = (body: string, dark: string, flag: string, more: string) =>
    svgPicture(
        44,
        44,
        `<ellipse cx="22" cy="40" rx="15" ry="3" fill="${INK}" opacity=".25"/><path d="M22 28v12" stroke="#6d4a35" stroke-width="6"/>
<path d="M6 30V17a9 9 0 0 1 9-9h14a9 9 0 0 1 9 9v13Z" fill="${body}" stroke="#fff" stroke-width="2"/><path d="M6 30V17a9 9 0 0 1 18 0v13Z" fill="${dark}"/>${flag}${more}`,
    );
const FLAG_UP =
    '<path d="M35 20V3" stroke="#fff" stroke-width="2.500"/><path d="M34 2h9l-3 4 3 4h-9Z" fill="#36c76e"/>';
const FLAG_DOWN =
    '<path d="M34 20h9" stroke="#fff" stroke-width="2.500"/><path d="M37 20h6v5h-6Z" fill="#8f879c"/>';

const parcel = (tape: string, box: string, side: string) =>
    svgPicture(
        36,
        34,
        `<path d="M2 10 18 3l16 7v16l-16 7-16-7Z" fill="${box}" stroke="#fff" stroke-width="2"/><path d="m2 10 16 7 16-7v16l-16 7-16-7Z" fill="${side}" opacity=".55"/><path d="M18 17v16M10 6.500l16 7v6" stroke="${tape}" stroke-width="4" fill="none"/>`,
    );

export const sprites: SpriteTable = {
    pictures: {
        run1: COURIER(6, 2),
        run2: COURIER(2, 6),
        car: ride(
            44,
            '#ef3e4a',
            '<path d="M27 5h5c3 4 3 10 0 14h-5Z" fill="#ffd9cf"/><rect x="9" y="6" width="15" height="12" rx="3" fill="#c22340"/>',
        ),
        truck: ride(
            50,
            '#d92b45',
            '<path d="M37 5h4c3 4 3 10 0 14h-4Z" fill="#ffd9cf"/><rect x="4" y="5" width="28" height="14" rx="2" fill="#8f1731"/><path d="M11 5v14m7-14v14m7-14v14" stroke="#c22340" stroke-width="2"/>',
        ),
        scooter: svgPicture(
            32,
            24,
            `<path d="M3 12h26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><rect x="5" y="7" width="17" height="10" rx="5" fill="#ff5a4d" stroke="#5c0f24" stroke-width="1.500"/><path d="M24 3v18" stroke="#5c0f24" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="12" r="5" fill="#ffd9cf"/>`,
        ),
        train: svgPicture(
            50,
            24,
            `<path d="M0 12h50" stroke="${INK}" stroke-width="5"/><rect x="2" y="2" width="46" height="20" rx="4" fill="#c22340" stroke="#5c0f24" stroke-width="1.500"/><path d="M6 6h38M6 18h38" stroke="#ffd45e" stroke-width="2"/><rect x="8" y="9" width="8" height="6" rx="1.500" fill="#ffe3cf"/><rect x="21" y="9" width="8" height="6" rx="1.500" fill="#ffe3cf"/><rect x="34" y="9" width="8" height="6" rx="1.500" fill="#ffe3cf"/>`,
        ),
        boulder1: BOULDER(0),
        boulder2: BOULDER(45),
        boulder3: BOULDER(90),
        boulder4: BOULDER(135),
        coil: svgPicture(
            24,
            24,
            '<circle cx="12" cy="12" r="11" fill="#7c748f"/><circle cx="12" cy="12" r="7" fill="#4a4261"/><circle cx="12" cy="12" r="3" fill="#ffd45e"/>',
        ),
        spark1: SPARK('M2 8 22 5l9 7 20-6 13 6 17-7 13 6 22-5'),
        spark2: SPARK('M2 6l18 6 14-7 17 7 15-6 14 6 18-6 20 4'),
        beam1: BEAM('M2 8 14 3l12 10L38 3l12 10L62 3l12 10L86 3l12 10 20-7'),
        beam2: BEAM('M2 8l12 5L26 3l12 10L50 3l12 10L74 3l12 10L98 3l20 6'),
        ball: BALL,
        roller1: ROLLER(0),
        roller2: ROLLER(30),
        roller3: ROLLER(60),
        stone: svgPicture(
            30,
            30,
            '<circle cx="15" cy="16" r="13.500" fill="#7c748f"/><circle cx="15" cy="13.500" r="11.500" fill="#b5aec4"/><circle cx="11" cy="10" r="3.500" fill="#d8d3e2"/>',
        ),
        hub: svgPicture(
            40,
            40,
            '<circle cx="20" cy="20" r="18.500" fill="#7c748f"/><circle cx="20" cy="20" r="14.500" fill="#63c5df"/><circle cx="20" cy="20" r="9" fill="#a8e6f2"/><circle cx="20" cy="20" r="5" fill="#b5aec4"/>',
        ),
        vent: svgPicture(
            40,
            40,
            '<circle cx="20" cy="20" r="18.500" fill="#4a4261"/><circle cx="20" cy="20" r="15" fill="#2a1f3d"/><path d="M8 13h24M6 20h28M8 27h24" stroke="#7c748f" stroke-width="3.500"/>',
        ),
        hiss: svgPicture(
            40,
            40,
            '<circle cx="20" cy="20" r="18" fill="none" stroke="#ff8a4c" stroke-width="3" stroke-dasharray="7 5"/><circle cx="16" cy="22" r="4" fill="#fff" opacity=".85"/><circle cx="23" cy="17" r="5" fill="#fff" opacity=".85"/>',
        ),
        hiss2: svgPicture(
            40,
            40,
            '<circle cx="20" cy="20" r="18" fill="none" stroke="#ef3e4a" stroke-width="4" stroke-dasharray="7 5" stroke-dashoffset="6"/><circle cx="14" cy="18" r="6" fill="#fff" opacity=".9"/><circle cx="25" cy="22" r="7" fill="#fff" opacity=".9"/>',
        ),
        steam1: svgPicture(
            44,
            44,
            '<path d="M22 1c5 0 7 4 10 5s8 2 9 7-1 6-1 9 3 6 1 10-6 4-9 6-5 5-10 5-6-4-10-5-8-1-9-6 1-6 1-10-3-6-1-10 6-4 9-6 5-5 10-5Z" fill="#ef3e4a"/><circle cx="22" cy="22" r="14.500" fill="#ff9d8a"/><circle cx="17" cy="18" r="7" fill="#fff"/><circle cx="27" cy="25" r="8" fill="#fff"/>',
        ),
        steam2: svgPicture(
            44,
            44,
            '<path d="M22 1c5 0 7 4 10 5s8 2 9 7-1 6-1 9 3 6 1 10-6 4-9 6-5 5-10 5-6-4-10-5-8-1-9-6 1-6 1-10-3-6-1-10 6-4 9-6 5-5 10-5Z" fill="#ef3e4a" transform="rotate(20 22 22)"/><circle cx="22" cy="22" r="15.500" fill="#ff9d8a"/><circle cx="26" cy="17" r="8" fill="#fff"/><circle cx="18" cy="26" r="8" fill="#fff"/>',
        ),
        hedge: svgPicture(
            76,
            38,
            '<rect x="1" y="4" width="74" height="33" rx="13" fill="#2c6b46"/><rect x="1" y="1" width="74" height="28" rx="13" fill="#4a9a5c"/><g fill="#7cc36f"><circle cx="15" cy="11" r="5"/><circle cx="34" cy="16" r="4"/><circle cx="50" cy="9" r="5"/><circle cx="63" cy="17" r="4"/></g>',
        ),
        arch: svgPicture(
            80,
            76,
            '<rect x="1" y="1" width="78" height="74" rx="8" fill="#8a5a6e"/><rect x="1" y="1" width="78" height="60" rx="8" fill="#b57a80"/><path d="M8 12h20m6 0h20m6 0h12M4 24h14m6 0h20m6 0h20M8 36h20m6 0h20m6 0h12M4 48h14m6 0h20m6 0h20" stroke="#8a5a6e" stroke-width="2.500"/>',
        ),
        parcel: parcel('#fff3c4', '#f5b52e', '#c9781f'),
        heart: svgPicture(
            36,
            36,
            '<circle cx="18" cy="18" r="17" fill="#fff"/><path d="M18 29C7 21 6 15 8 11.500c2.500-4 8-3 10 1 2-4 7.500-5 10-1C30 15 29 21 18 29Z" fill="#ff6fa3"/>',
        ),
        shut: LETTERBOX(
            '#a39db3',
            '#7c748f',
            FLAG_DOWN,
            '<rect x="16" y="16" width="16" height="10" rx="1.500" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 2"/>',
        ),
        open: LETTERBOX(
            '#ffd45e',
            '#e09a2a',
            FLAG_UP,
            '<path d="M18 20h13" stroke="#6d4a35" stroke-width="3.500" stroke-linecap="round"/>',
        ),
        step: svgPicture(
            48,
            48,
            '<circle cx="24" cy="24" r="23" fill="#fff" opacity=".75"/><circle cx="24" cy="24" r="19.500" fill="#58c08a"/><circle cx="24" cy="24" r="14" fill="none" stroke="#d6f5e0" stroke-width="2" stroke-dasharray="5 4"/>',
        ),
        bump: svgPicture(
            44,
            44,
            `<circle cx="22" cy="24" r="10" fill="#ffd9b8" stroke="#fff" stroke-width="2"/><path d="m16 21 4 4m0-4-4 4m8-4 4 4m0-4-4 4" stroke="${INK}" stroke-width="1.800"/><circle cx="22" cy="30" r="2" fill="${INK}"/><g fill="#ffd45e"><path d="m8 8 2 4 4 .500-3 3 1 4-4-2-4 2 1-4-3-3 4-.500Z"/><path d="m35 5 2 4 4 .500-3 3 1 4-4-2-4 2 1-4-3-3 4-.500Z"/></g>`,
        ),
    },
    kinds: {
        step: { pictures: ['step'], size: 1.1 },
        vent: 'vent',
        hiss: { pictures: ['hiss', 'hiss2'], every: 6, size: 1.15 },
        jet: null,
        clock: null,
        tick: null,
        houses: null,
        hedge: { pictures: ['hedge'], size: 1.05 },
        stone: { pictures: ['stone'], size: 1.15 },
        hub1: { pictures: ['hub'], size: 1.15 },
        hub2: { pictures: ['hub'], size: 1.15 },
        ...Object.fromEntries(
            ['11', '12', '13', '21', '22', '23'].map((id) => [
                `ball${id}`,
                { pictures: ['ball'], size: 1.15 },
            ]),
        ),
        roller: {
            pictures: ['roller1', 'roller2', 'roller3'],
            every: 3,
        },
        boulder: {
            pictures: ['boulder1', 'boulder2', 'boulder3', 'boulder4'],
            every: 4,
        },
        coil: 'coil',
        spark: { pictures: ['spark1', 'spark2'], every: 3 },
        beam: { pictures: ['beam1', 'beam2'], every: 3 },
        train: { pictures: ['train'], faces: 'right' },
        scooter: { pictures: ['scooter'], size: 1.25, faces: 'right' },
        car: { pictures: ['car'], faces: 'right' },
        truck: { pictures: ['truck'], faces: 'right' },
        steam: { pictures: ['steam1', 'steam2'], every: 5, size: 1.1 },
        ...Object.fromEntries(
            [1, 2, 3, 4, 5, 6].map((i) => [`gate${i}`, null]),
        ),
        arch: 'arch',
        // On top of whatever drives over them, so that a plan can count on them.
        shut: { pictures: ['shut'], size: 1.35 },
        open: { pictures: ['open'], size: 1.55, glow: '#ffd45e' },
        parcel: { pictures: ['parcel'], size: 1.1, glow: '#ffe08a' },
        heart: { pictures: ['heart'], glow: '#ffffff' },
        courier: {
            pictures: ['run1', 'run2'],
            every: 4,
            size: 1.9,
            faces: 'right',
            glow: '#ffffff',
        },
        bump: { pictures: ['bump'], size: 1.9 },
    },
};

type Look = Readonly<{
    floor: string;
    /** The lines between the paving stones. */
    joint: string;
    /** The strip to wait on. */
    strip: string;
    /** Walls and roofs. */
    houses: readonly (readonly [string, string])[];
}>;
/** One for each district, in the order of `DISTRICTS`. None has any red, because red hurts. */
const LOOKS: readonly Look[] = [
    {
        floor: '#e9d6b4',
        joint: '#d9c29a',
        strip: '#a9cf8a',
        houses: [
            ['#e58f6b', '#a8503f'],
            ['#6fa9c9', '#3f6f96'],
            ['#f0c674', '#b5813a'],
            ['#9a86c4', '#64518f'],
            ['#86b98a', '#4f8060'],
        ],
    },
    {
        floor: '#d3cfc8',
        joint: '#bdb7ae',
        strip: '#9fb7b0',
        houses: [
            ['#8b93a1', '#565e70'],
            ['#b59a78', '#7a6248'],
        ],
    },
    {
        floor: '#dbe3b0',
        joint: '#c6d197',
        strip: '#8cc48a',
        houses: [
            ['#f4e3c1', '#5f9a63'],
            ['#d9c3a0', '#3f7f5c'],
        ],
    },
    {
        floor: '#f3dcc8',
        joint: '#e5c6ae',
        strip: '#8fd0c8',
        houses: [
            ['#fff1d0', '#2f8f9d'],
            ['#ffd45e', '#7a5aa8'],
        ],
    },
    {
        floor: '#d6ccc0',
        joint: '#c0b3a4',
        strip: '#b9b07a',
        houses: [
            ['#a88b6c', '#5d4a3a'],
            ['#7f8f8a', '#48574f'],
        ],
    },
    {
        floor: '#e3cda2',
        joint: '#cfb584',
        strip: '#c2b280',
        houses: [
            ['#c9a26b', '#8a6536'],
            ['#dcc08c', '#a07c45'],
        ],
    },
    {
        floor: '#c4cedb',
        joint: '#adb9c9',
        strip: '#e6d272',
        houses: [
            ['#6d7f99', '#3b4a63'],
            ['#e0c65a', '#54627a'],
        ],
    },
    {
        floor: '#eaf2f6',
        joint: '#d2e0e8',
        strip: '#a9d5e2',
        houses: [
            ['#8fb3c9', '#ffffff'],
            ['#b9a58f', '#f6fbff'],
        ],
    },
    {
        floor: '#d9c7a4',
        joint: '#bfa980',
        strip: '#7fc0cf',
        houses: [
            ['#f2f0e6', '#2f6f8f'],
            ['#9cc7c9', '#275a75'],
        ],
    },
    {
        floor: '#5d6394',
        joint: '#50567f',
        strip: '#6f9c94',
        houses: [
            ['#3d3f70', '#25264a'],
            ['#4d4580', '#2d2852'],
        ],
    },
];

/** The town, with a road wherever this level has one. */
export function scene(g: CanvasRenderingContext2D, u: number, spec: GameSpec) {
    const box = (color: string, x: number, y: number, w: number, h: number) => {
        g.fillStyle = color;
        g.fillRect(x * u, y * u, w * u, h * u);
    };
    const round = (
        color: string,
        x: number,
        y: number,
        w: number,
        h: number,
        r: number,
    ) => {
        g.fillStyle = color;
        g.beginPath();
        g.roundRect(x * u, y * u, w * u, h * u, r * u);
        g.fill();
    };
    const all = (wanted: string) =>
        spec.spawns.filter(({ kind }) => kind === wanted).map(({ at }) => at);
    const look = LOOKS[spec.counters.district] ?? LOOKS[0];
    box(look.floor, 0, 0, WIDTH, HEIGHT);
    // Paving stones, laid like bricks.
    g.strokeStyle = look.joint;
    g.lineWidth = 0.05 * u;
    g.beginPath();
    for (let y = 0; y < HEIGHT; y++) {
        g.moveTo(0, y * u);
        g.lineTo(WIDTH * u, y * u);
        for (let x = (y % 2) * 0.9; x < WIDTH; x += 1.8) {
            g.moveTo(x * u, y * u);
            g.lineTo(x * u, (y + 1) * u);
        }
    }
    g.stroke();
    const rails = new Set(all('train').map((at) => at.y));
    for (const y of new Set(all('arch').map((at) => at.y))) {
        box('#c9b189', 0, y - 1.02, WIDTH, 2.04);
        box('#4f4864', 0, y - 0.9, WIDTH, 1.8);
        if (rails.has(y)) {
            for (let x = 2.2; x < WIDTH - 2.2; x += 0.7)
                box('#8a6a50', x, y - 0.7, 0.3, 1.4);
            for (const side of [-0.45, 0.35])
                box('#c9c3d6', 0, y + side, WIDTH, 0.1);
            continue;
        }
        for (let x = 2.4; x < WIDTH - 2.4; x += 1.5)
            box('#8a82a0', x, y - 0.05, 0.75, 0.1);
    }
    // A groove from each stone to the one after it, where a ball rolls.
    const stones = all('stone');
    const groove = (color: string, wide: number) => {
        g.strokeStyle = color;
        g.lineWidth = wide * u;
        g.lineCap = 'round';
        g.beginPath();
        for (let i = 0; i + 1 < stones.length; i += 2) {
            g.moveTo(stones[i].x * u, stones[i].y * u);
            g.lineTo(stones[i + 1].x * u, stones[i + 1].y * u);
        }
        g.stroke();
    };
    groove('#8a6a4055', 1.3);
    groove('#6d4a3566', 0.22);
    for (const { x, y } of [...all('hub1'), ...all('hub2')]) {
        g.fillStyle = look.joint;
        g.beginPath();
        g.arc(x * u, y * u, 3.1 * u, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#ef3e4a40';
        g.lineWidth = 0.9 * u;
        g.beginPath();
        g.arc(x * u, y * u, 2.6 * u, 0, Math.PI * 2);
        g.stroke();
    }
    // Where a wire will be live.
    for (const { x, y } of all('coil'))
        box('#4a426155', x - 2.4, y - 0.05, 4.8, 0.1);
    // A strip of grass to wait on.
    round(look.strip, -1, START_Y - 1.5, WIDTH + 2, 4, 0.6);
    // The houses, seen from the street.
    const door = all('shut')[0]?.x ?? WIDTH / 2;
    const wide = WIDTH / 5;
    for (let i = 0; i < 5; i++) {
        const [wall, roof] = look.houses[i % look.houses.length];
        const x = i * wide;
        box(wall, x, 0, wide, 1.5);
        box(roof, x, 0, wide, 0.45);
        for (const at of [0.45, 1.85])
            round('#fff3c4', x + at, 0.68, 0.7, 0.55, 0.08);
        box('#00000022', x, 1.4, wide, 0.14);
    }
    round('#ffe7a8', door - 1.5, DOOR_Y - 0.75, 3, 1.7, 0.4);
}

export const sound: SoundTable = {
    sounds: {
        go: { wave: 'triangle', notes: [330], slide: 1.8, seconds: 0.12 },
        parcel: { wave: 'triangle', notes: [659, 988], seconds: 0.18 },
        heart: { wave: 'sine', notes: [784, 1047, 1319], seconds: 0.35 },
        bump: { wave: 'square', notes: [196, 131], slide: 0.6, seconds: 0.28 },
        hiss: { wave: 'noise', notes: [2400], seconds: 0.2, volume: 0.05 },
        // Six ticks, to the end of the time.
        tick: {
            wave: 'square',
            notes: [880, 40, 880, 40, 988, 40, 988, 40, 1175, 40, 1175, 40],
            seconds: 1.5,
            volume: 0.12,
        },
        home: {
            wave: 'triangle',
            notes: [523, 659, 784, 1047],
            seconds: 0.5,
        },
        lost: { wave: 'sine', notes: [330, 262, 196], seconds: 0.8 },
    },
    cues: [
        { on: 'state', state: 'dash', sound: 'go' },
        { on: 'counter', counter: 'parcels', sound: 'parcel' },
        { on: 'counter', counter: 'held', sound: 'heart' },
        { on: 'spawn', who: 'bump', sound: 'bump' },
        { on: 'spawn', who: 'tick', sound: 'tick' },
        { on: 'spawn', who: 'hiss', sound: 'hiss' },
        { on: 'won', sound: 'home' },
        { on: 'lost', sound: 'lost' },
    ],
};
