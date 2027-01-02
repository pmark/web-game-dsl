/** Ready-made scenery for a page: skies, mountains, weather and glows. The rules never see it. */
import type { Point } from './spec.js';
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
    /** How far below `top` it is painted. Defaults to all the way down. Where a nearer hill or the ground always covers it, stopping there saves a phone much work. */
    deep?: number;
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
    deep = Number.POSITIVE_INFINITY,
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
            const end = Math.min(bottom, top + deep);
            g.fillStyle = color;
            g.beginPath();
            g.moveTo(left - step, end);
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
            g.lineTo(right + step, end);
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

/**
 * Small waves on open water seen from above, for a layer. Each one fades in,
 * drifts a little and fades out, and the next comes up somewhere else.
 *
 * @ideas sea; lake; ripples; moonlight on water; sand dunes from above; snow drifts
 * @example { depth: 1, color: '#bfe8e855', width: 0.12, every: 5 }
 */
export type RippleOptions = Readonly<{
    /** How much they move with the game, from 0 to 1. */
    depth: number;
    /** Their color when they are strongest, mostly see-through. */
    color: string;
    /** How thick the lines are, in arena units. */
    width: number;
    /** About how far apart they are, in arena units. */
    every: number;
    /** About how many seconds each one takes to come and go. Defaults to 7, which is calm. */
    seconds?: number;
    /**
     * How strong a wave is at a place, from 0 for none to 1. Give 0 for land, or
     * more near a light. It runs once for each new wave, so it may take its time.
     * Its place is the layer's. With a `depth` of 1 that is the arena's, but
     * where the arena is taller than the `view` and has no `loopsY`, add the
     * arena's height less the view's to its `y`.
     */
    strength?: (at: Point) => number;
}>;

/** Makes a layer of small waves. They hold still for reduced motion. */
export function ripples({
    depth,
    color,
    width,
    every,
    seconds = 7,
    strength = () => 1,
}: RippleOptions): Layer {
    /** The wave that one square of the water shows, and how long each lasts there. */
    type Square = {
        pace: number;
        start: number;
        turn: number;
        at: Point;
        long: number;
        strong: number;
    };
    const squares = new Map<string, Square>();
    const mix = (i: number, j: number, k: number) =>
        Math.abs(Math.sin(i * 12.99 + j * 78.23 + k * 37.72) * 43758.5) % 1;
    const calm =
        typeof matchMedia === 'function'
            ? matchMedia('(prefers-reduced-motion: reduce)')
            : { matches: false };
    let clock = 0;
    let last = performance.now();
    /** One wave. Copying it is less work than drawing each curve. */
    let picture: HTMLCanvasElement | undefined;
    /** Canvas pixels in an arena unit when the picture was made. */
    let sharp = 0;

    function paint(scale: number) {
        sharp = scale;
        const half = every * 0.24;
        const high = half * 0.175;
        const made = document.createElement('canvas');
        made.width = Math.ceil((half + width) * 2 * scale);
        made.height = Math.ceil((high + width * 2) * scale);
        const g = made.getContext('2d');
        if (g) {
            g.scale(scale, scale);
            g.strokeStyle = color;
            g.lineWidth = width;
            g.lineCap = 'round';
            g.beginPath();
            g.moveTo(width, high + width);
            g.quadraticCurveTo(
                width + half,
                width - high,
                width + half * 2,
                high + width,
            );
            g.stroke();
        }
        picture = made;
        return made;
    }

    function squareAt(i: number, j: number): Square {
        const key = `${i},${j}`;
        let square = squares.get(key);
        if (!square) {
            square = {
                pace: seconds * (0.75 + 0.5 * mix(i, j, 0.5)),
                start: mix(i, j, 0.7),
                turn: -1,
                at: { x: 0, y: 0 },
                long: 0,
                strong: 0,
            };
            squares.set(key, square);
        }
        const turn = Math.floor(clock / square.pace + square.start);
        if (turn !== square.turn) {
            const size = mix(i, j, turn + 0.3);
            square.turn = turn;
            square.at = {
                x: (i + mix(i, j, turn + 0.1)) * every,
                y: (j + mix(i, j, turn + 0.2)) * every,
            };
            square.long = every * (0.32 + 0.32 * size);
            // Some squares stay empty for a while.
            square.strong = size < 0.15 ? 0 : strength(square.at);
        }
        return square;
    }
    return {
        depth,
        draw(g, left, right, bottom, top = 0) {
            const now = performance.now();
            // After a pause they go on from where they were.
            if (!calm.matches) clock += Math.min(100, now - last) / 1000;
            last = now;
            // Made again for another screen size, not in every frame of a zoom.
            const scale = g.getTransform().a;
            const wave =
                picture && Math.abs(scale / sharp - 1) < 0.25
                    ? picture
                    : paint(scale);
            const slim = wave.height / wave.width;
            // A world without an end would fill the memory.
            if (squares.size > 2000) squares.clear();
            // A wave reaches out of its square, so one just past the view may show.
            const more = every / 2;
            for (
                let j = Math.floor(top / every) - 1;
                j * every < bottom + more;
                j++
            )
                for (
                    let i = Math.floor(left / every) - 1;
                    i * every < right + more;
                    i++
                ) {
                    const square = squareAt(i, j);
                    if (!square.strong) continue;
                    const part =
                        clock / square.pace + square.start - square.turn;
                    const seen = square.strong * Math.sin(part * Math.PI) ** 2;
                    if (seen < 0.02) continue;
                    const long = square.long * (0.7 + 0.3 * seen);
                    const x = square.at.x + (part - 0.5) * every * 0.25;
                    g.globalAlpha = seen;
                    g.drawImage(
                        wave,
                        x - long / 2,
                        square.at.y,
                        long,
                        long * slim,
                    );
                }
            g.globalAlpha = 1;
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
    g.save();
    // All of it, also where the scene's own place is in the middle of a wider one.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = sky;
    g.fillRect(0, 0, width, height);
    g.restore();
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
