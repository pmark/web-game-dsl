/** The village's island, painted like a picture book: its land, its light, and what stands on it. */
import { type Spot, createCourse } from '../../../src/gamespec/flight';
import { randomFrom } from '../../../src/gamespec/random';
import type { Prop, Setting } from '../../../src/gamespec/scene3d';
import type { GameSpec, Point } from '../../../src/gamespec/spec';
import {
    airship,
    airstrip,
    boat,
    boulder,
    cloud,
    hangar,
    house,
    lighthouse,
    maple,
    pine,
    tower,
    windmill,
    windsock,
} from '../models';
import { type FlightPlan, STRIP, WORLD } from './plan';

/** The colors of a time of day. */
export type Sky = Readonly<
    Record<
        'haze' | 'light' | 'shade' | 'shallow' | 'deep' | 'cloud' | 'under',
        string
    >
>;
/** Noon, sunset and night, one for each level. Painted like a picture book: plain skies, and shade that is a color of its own. */
const SKIES: readonly Sky[] = [
    {
        haze: '#6d9fd6',
        light: '#ffe9c4',
        shade: '#b9a5e6',
        shallow: '#69c2ae',
        deep: '#2f8d92',
        cloud: '#fbeede',
        under: '#2b8fa3',
    },
    {
        haze: '#f3a765',
        light: '#ffc98a',
        shade: '#b77fd0',
        shallow: '#e58f86',
        deep: '#74508f',
        cloud: '#ffe3c2',
        under: '#7a4f93',
    },
    {
        haze: '#3a3a78',
        light: '#b9b4ff',
        shade: '#7f78d6',
        shallow: '#3f8f99',
        deep: '#23365f',
        cloud: '#8d86cf',
        under: '#1d3f73',
    },
];

/** Autumn trees. */
const LEAVES_OF = ['#f26a3d', '#ffb545', '#b8323a'];

const MIDDLE = WORLD / 2;

const smooth = (from: number, to: number, value: number) => {
    const part = Math.min(1, Math.max(0, (value - from) / (to - from)));
    return part * part * (3 - 2 * part);
};
/** Slow bumps, the same on every visit. */
export const bumps = ({ x, y }: Point) =>
    Math.sin(x * 0.13 + Math.sin(y * 0.09) * 1.7) *
    Math.sin(y * 0.15 + Math.sin(x * 0.08) * 1.3);

/** How far a place is from the airstrip. */
const offStrip = ({ x, y }: Point) =>
    Math.hypot(
        Math.max(0, Math.abs(x - STRIP.x) - 7),
        Math.max(0, STRIP.from - y, y - STRIP.to),
    );

/** An island with a round mountain, low and flat wherever the jet comes by. */
function heightWith(seabed: Seabed, at: Point): number {
    const flat = 1 - smooth(5, 14, offStrip(at));
    return flat * STRIP.high + (1 - flat) * wild(seabed, at);
}
function wild(seabed: Seabed, at: Point): number {
    const [x, y] = [at.x - MIDDLE, at.y - MIDDLE];
    const out = Math.hypot(x, y);
    const way = Math.atan2(y, x);
    const shore = 91 + 8 * Math.sin(3 * way + 1) + 5 * Math.sin(5 * way);
    const inland = shore - out;
    if (inland < 0) return seabed.height(-inland, at);
    const hill = 27 * (1 - smooth(4, 46, Math.hypot(x + 6, y - 4)));
    // The top is a bowl.
    const bowl = 9 * (1 - smooth(2, 10, Math.hypot(x + 6, y - 4)));
    const rolling = (3.4 + 3.2 * bumps(at)) * smooth(12, 34, inland);
    return 0.12 * Math.min(8, inland) + rolling + hill - bowl;
}

/** The land under water. */
export type Seabed = Readonly<{
    /** How high it is, this far from the shore. */
    height: (out: number, at: Point) => number;
    color: (high: number, at: Point) => string;
}>;
/** Shallow, for a jet that stays over it. */
const SHALLOW: Seabed = {
    height: (out) => Math.max(-3.5, out * -0.22),
    color: () => '#4fa39b',
};

/** Each side of the island is one plain color, as if cut from paper: moss, rust, wine, amber and forest. */
const SIDES = [
    '#b9c069',
    '#c4692c',
    '#96403a',
    '#dd8d3e',
    '#5b7a45',
    '#b9c069',
    '#a9503c',
];

function colorWith(seabed: Seabed, high: number, at: Point): string {
    const [x, y] = [at.x - MIDDLE + 6, at.y - MIDDLE - 4];
    const out = Math.hypot(x, y);
    const wavy = bumps({ x: at.x * 1.4, y: at.y * 1.4 });
    if (high < -0.6) return seabed.color(high, at);
    if (offStrip(at) < 9) return '#b9c069';
    // Tall, dry grass along the shore.
    if (high < 1.05) return '#f2ac4e';
    if (out < 7) return '#f0793a';
    // The mountain is purple, and its top is pink.
    if (high > 21 + wavy * 2) return '#e3a3c4';
    if (out < 43 + wavy * 7)
        return high > 13 + wavy * 5 ? '#b56aa8' : '#84508f';
    const way =
        Math.atan2(y, x) / (2 * Math.PI) + 0.5 + wavy * 0.025 + out * 0.0008;
    return SIDES[Math.floor(way * SIDES.length) % SIDES.length];
}

type Place = Readonly<{
    x: number;
    y: number;
    size?: number;
    turn?: number;
    up?: number;
}>;
/** What finds places for more things on the island and around it. */
export type Finds = Readonly<{
    /** Places that suit, at least so far `apart`, each turned a little differently. */
    scatter: (
        count: number,
        suits: (high: number, at: Point) => boolean,
        apart?: number,
    ) => Place[];
    /** Places on the water. */
    afloat: (count: number, apart: number) => Place[];
    /** How far a place is from the way of the jet. */
    near: (at: Point) => number;
    /** This far to the side of the airstrip's middle. */
    beside: (off: number, y: number, turn?: number) => Place;
}>;

/** Makes the island for a flight. The seed of the rules picks its light. */
export function islandFor(
    plan: FlightPlan,
    {
        seabed = SHALLOW,
        clear = false,
        sky: own,
        more = () => [],
    }: Readonly<{
        seabed?: Seabed;
        /** The water can be seen through, for a jet that goes under it. */
        clear?: boolean;
        /** Always this light, and not that of the level. */
        sky?: Sky;
        more?: (finds: Finds) => Prop[];
    }> = {},
) {
    const flown = createCourse(plan.course);
    /** Places under the course, one every few units. */
    const under = Array.from(
        { length: 240 },
        (_, i): Spot => flown.at((i / 240) * flown.length).at,
    );
    const height = (at: Point) => heightWith(seabed, at);
    return (spec: GameSpec): Setting => {
        const sky = own ?? SKIES[((spec.seed ?? 1) - 1) % SKIES.length];
        const random = randomFrom(5, 'island');
        /** Finds places that suit, and turns each a little differently. */
        const scatter = (
            count: number,
            suits: (high: number, at: Point) => boolean,
            apart = 0,
        ) => {
            const found: {
                x: number;
                y: number;
                size: number;
                turn: number;
            }[] = [];
            for (let i = 0; i < 6000 && found.length < count; i++) {
                const at = {
                    x: random.next() * WORLD,
                    y: random.next() * WORLD,
                };
                if (!suits(height(at), at) || offStrip(at) < 12) continue;
                if (
                    found.some(
                        (one) => Math.hypot(one.x - at.x, one.y - at.y) < apart,
                    )
                )
                    continue;
                found.push({
                    ...at,
                    size: 0.85 + random.next() * 0.6,
                    turn: random.next() * 360,
                });
            }
            return found;
        };
        const near = ({ x, y }: Point) =>
            Math.min(
                ...under.map((spot) => Math.hypot(spot.x - x, spot.y - y)),
            );
        /** On the water, wherever the sea floor is. */
        const afloat = (count: number, apart: number) =>
            scatter(
                count,
                (high, at) => high < -1.5 && near(at) > 12,
                apart,
            ).map((at) => ({
                ...at,
                up: -height(at),
            }));
        /** In the air, out of the way of the jet and of the camera. */
        const aloft = (count: number, low: number, high: number) =>
            scatter(
                count,
                (_, at) =>
                    near(at) > 34 ||
                    (Math.hypot(at.x - MIDDLE, at.y - MIDDLE) < 46 &&
                        near(at) > 30),
                20,
            ).map((at) => ({
                ...at,
                up: low + random.next() * (high - low) - height(at),
            }));
        const [village, fleet, balloons] = [
            scatter(
                26,
                (high, at) => high > 1.1 && high < 6 && near(at) < 26,
                7,
            ),
            afloat(14, 16),
            aloft(6, 26, 34),
        ];
        const maples = scatter(84, (high) => high > 0.8 && high < 7);
        const third = <T>(all: readonly T[], which: number) =>
            all.filter((_, i) => i % 3 === which);
        const half = <T>(all: readonly T[], which: number) =>
            all.filter((_, i) => i % 2 === which);
        const mills = scatter(
            4,
            (high, at) =>
                high > 1.5 && high < 7 && near(at) > 11 && near(at) < 24,
            40,
        );
        const beside = (off: number, y: number, turn = 0) => ({
            x: STRIP.x + off,
            y,
            turn,
        });
        const props: Prop[] = [
            {
                parts: airstrip(STRIP.to - STRIP.from),
                at: [beside(0, (STRIP.from + STRIP.to) / 2, 90)],
            },
            { parts: tower, at: [beside(-13, 106)] },
            { parts: hangar, at: [beside(-15, 124), beside(-15, 135)] },
            {
                parts: windsock,
                at: [beside(-9.5, 112, 60), beside(-9.5, 160, 60)],
            },
            {
                parts: boulder,
                at: scatter(40, (high) => high > -0.4 && high < 0.7),
            },
            ...LEAVES_OF.map((color, i) => ({
                parts: maple(color),
                at: third(maples, i),
            })),
            { parts: pine, at: scatter(80, (high) => high > 2.5 && high < 14) },
            { parts: house('#96403a'), at: half(village, 0) },
            { parts: house('#3d6f9e'), at: half(village, 1) },
            { parts: windmill, at: mills.map((at) => ({ ...at, size: 1 })) },
            { parts: boat('#f26a3d'), at: half(fleet, 0) },
            { parts: boat('#fbeede'), at: half(fleet, 1) },
            {
                parts: lighthouse,
                at: afloat(3, 60).map((at) => ({
                    ...at,
                    up: at.up - 0.3,
                    size: 1.1,
                })),
            },
            { parts: cloud(sky.cloud), at: aloft(26, 18, 46) },
            { parts: airship('#b8323a', '#ffb545'), at: half(balloons, 0) },
            { parts: airship('#84508f', '#e3a3c4'), at: half(balloons, 1) },
            // Last, so that they change nothing about where the others stand.
            ...more({ scatter, afloat, near, beside }),
        ];
        return {
            paint: true,
            haze: sky.haze,
            light: sky.light,
            shade: sky.shade,
            size: { width: WORLD, height: WORLD },
            land: {
                height,
                color: (high, at) => colorWith(seabed, high, at),
                step: 3.4,
                margin: 90,
            },
            water: {
                shallow: sky.shallow,
                deep: sky.deep,
                foam: '#d9f0e2',
                ...(clear ? { under: sky.under } : {}),
            },
            props,
        };
    };
}
