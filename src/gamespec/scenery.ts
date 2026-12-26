/** Ready-made scenery for a page: skies, mountains, weather and glows. The rules never see it. */
import { type ImagePicture, svgPicture } from './sprites.js';
import type { Layer } from './view.js';

/**
 * A line of hills or mountains that goes on forever.
 *
 * @ideas far mountains; rolling hills; dunes; treetops; waves
 * @example { depth: 0.3, color: '#6f4672', top: 26, high: 2.4, wide: 26 }
 */
export type RidgeOptions = Readonly<{
    /** How much it moves with the game, from 0 for the sky to 1 for the ground. */
    depth: number;
    /** One flat color, which draws fast. */
    color: string;
    /** The middle of its line, as a `y` in the farthest view. */
    top: number;
    /** About how far it rises and falls from there. */
    high: number;
    /** Arena units from one large hill to the next. */
    wide: number;
    /** Straight slopes and sharp tops, for mountains. */
    sharp?: true;
}>;

/**
 * Makes a `layer` of hills. Three with a `depth` of about 0.12, 0.3 and 0.55
 * look deep. Let their colors go from the sky's to the ground's.
 */
export function ridge({
    depth,
    color,
    top,
    high,
    wide,
    sharp,
}: RidgeOptions): Layer {
    const often = (Math.PI * 2) / wide;
    const wave = sharp
        ? (x: number) => (Math.asin(Math.sin(x)) * 2) / Math.PI
        : Math.sin;
    return {
        depth,
        draw(g, left, right, bottom) {
            // On whole steps, so that the line doesn't shimmer as it moves.
            const step = 0.75;
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(left - step, bottom);
            for (
                let x = Math.floor(left / step) * step;
                x <= right + step;
                x += step
            )
                g.lineTo(
                    x,
                    top -
                        (wave(x * often) +
                            wave(x * often * 2.3 + 1) * 0.5 +
                            wave(x * often * 5.1 + 2) * 0.16) *
                            high,
                );
            g.lineTo(right + step, bottom);
            g.fill();
        },
    };
}

/**
 * Small flecks that drift through the view, such as snow.
 *
 * @ideas snow; rain; falling leaves; dust; rising embers; stars that pass by
 * @example { depth: 0.6, color: '#ffffffb0', count: 40, size: 0.16, speed: { x: -1.5, y: 4 } }
 */
export type WeatherOptions = Readonly<{
    /** How much it moves with the game. Above 1 is in front of it. */
    depth: number;
    /** One flat color. See-through ones look farther away. */
    color: string;
    /** How many are in the view at once. Some 40 is plenty. */
    count: number;
    /** How wide each is, in arena units. */
    size: number;
    /** Which way it drifts. */
    speed: Readonly<{
        /** Arena units per second to the right. */
        x: number;
        /** Arena units per second down. Below 0 it rises. */
        y: number;
    }>;
}>;

/** Makes a `layer` of weather. Two with different depths look deep. */
export function weather({
    depth,
    color,
    count,
    size,
    speed,
}: WeatherOptions): Layer {
    // Where a fleck is in a tile that repeats. Never beside its neighbors.
    const spot = (i: number, by: number) => (i * by) % 1;
    const wrap = (value: number, from: number, by: number) =>
        from + ((((value - from) % by) + by) % by);
    return {
        depth,
        draw(g, left, right, bottom) {
            const wide = right - left + size;
            const seconds = performance.now() / 1000;
            g.fillStyle = color;
            for (let i = 1; i <= count; i++) {
                // Each has a pace of its own.
                const pace = 0.7 + 0.6 * spot(i, 0.381);
                const x = spot(i, 0.618) * wide + speed.x * pace * seconds;
                const y = spot(i, 0.755) * 60 + speed.y * pace * seconds;
                g.fillRect(
                    wrap(x, left - size, wide),
                    wrap(y, bottom - 60, 60),
                    size,
                    size,
                );
            }
        },
    };
}

/** Fills a canvas with a sky, from the top color to the bottom one. For `scene`, which is drawn once. */
export function paintSky(
    g: CanvasRenderingContext2D,
    colors: readonly string[],
) {
    const { width, height } = g.canvas;
    const sky = g.createLinearGradient(0, 0, 0, height);
    colors.forEach((color, i) =>
        sky.addColorStop(i / Math.max(1, colors.length - 1), color),
    );
    g.fillStyle = sky;
    g.fillRect(0, 0, width, height);
}

/**
 * A soft round light as a picture for `sprites`. `strength` is how solid its
 * middle is, from 0 to 1.
 *
 * @ideas glowing shot; lamp; magic aura; gravity well; gust of wind
 */
export function glowPicture(color: string, strength = 1): ImagePicture {
    return svgPicture(
        40,
        40,
        `<radialGradient id="g"><stop offset=".1" stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><circle cx="20" cy="20" r="20" fill="url(#g)"/>`,
    );
}
