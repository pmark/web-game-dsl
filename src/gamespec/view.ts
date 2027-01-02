/** A window onto an arena larger than the screen, which follows and zooms smoothly. */
import type { Box, GameSpec, Point } from './spec.js';

/**
 * How much of the arena the window shows, and when it moves closer.
 *
 * @ideas side-scrolling camera; zoom in near the ground; zoom out up high; world larger than the screen
 * @example { width: 30, height: 44, follows: 'ship', closest: 1.8, within: 14 }
 */
export type ViewOptions = Readonly<{
    /** Arena units across when it is farthest away. */
    width: number;
    /** Arena units from top to bottom when it is farthest away. */
    height: number;
    /** The kind to follow. When there is none left, it stays where it was. */
    follows: string;
    /** How many times larger things look when it is closest. Defaults to 1, which never zooms. */
    closest?: number;
    /**
     * It starts to move closer this far above the ground. In an arena with
     * `loopsY` there is no ground, so this is a speed instead, in arena units
     * per second: it is closest when the target stands still, and farthest at
     * this speed. Defaults to 12.
     */
    within?: number;
    /** Looks this many seconds ahead of where things go. Defaults to 0.5. */
    ahead?: number;
}>;

/**
 * Scenery behind the game that moves more slowly the farther away it is.
 *
 * @ideas parallax mountains; far city; clouds; depth
 * @example { depth: 0.3, draw: (g, left, right, bottom) => g.fillRect(left, 30, right - left, bottom - 30) }
 */
export type Layer = Readonly<{
    /** How much it moves with the game, from 0 for the sky to 1 for the ground. */
    depth: number;
    /**
     * Draws the part from `left` to `right`, in arena units, down to `bottom`
     * from `top`.
     * It runs in every frame, so keep to a few plain shapes: a full screen of
     * gradients or pictures is slow on a phone.
     */
    draw: (
        g: CanvasRenderingContext2D,
        left: number,
        right: number,
        bottom: number,
        top?: number,
    ) => void;
}>;

/** How fast it catches up, each second. */
const MOVES = 4;
const ZOOMS = 1.6;
const clamp = (value: number, low: number, high: number) =>
    low > high ? (low + high) / 2 : Math.min(high, Math.max(low, value));

/**
 * Follows one thing over an arena that doesn't fit on the screen. Call `move`
 * once in each frame, then `enter` before drawing in arena units. It only
 * looks, so it can't change the rules.
 */
export function createView(options: ViewOptions, arena: GameSpec['arena']) {
    const { height, closest = 1, within = 12 } = options;
    let { width, ahead = 0.5 } = options;
    let at = { x: arena.width / 2, y: arena.height / 2 };
    let zoom = 1;
    let last: Point | undefined;
    let speed = { x: 0, y: 0 };

    const keep = () => {
        const x = width / zoom / 2;
        const y = height / zoom / 2;
        at = {
            // A world that goes round has no sides.
            x:
                arena.loops === undefined
                    ? clamp(at.x, x, arena.width - x)
                    : at.x,
            y: arena.loopsY ? at.y : clamp(at.y, y, arena.height - y),
        };
    };
    return {
        /** Arena units across when it is farthest away, for `play`. */
        get width() {
            return width;
        },
        /** Arena units from top to bottom when it is farthest away, for `play`. */
        height: height,
        /** What the window shows now: its middle, and how close it is. */
        now: () => ({ ...at, zoom }),
        /** Shows more or less of the arena from side to side, for a screen of another shape. */
        widen(across: number, seconds = 0.5) {
            width = across;
            ahead = seconds;
            keep();
        },
        /** Goes to a new place at once, for a new level. */
        reset() {
            last = undefined;
            speed = { x: 0, y: 0 };
        },
        /** Follows `target`. `ground` is the height of the ground under it, as a `y`. */
        move(seconds: number, target?: Point, ground = arena.height) {
            if (!target) return;
            const high = arena.loopsY
                ? Math.hypot(speed.x, speed.y)
                : ground - target.y;
            const above = clamp(high / within, 0, 1);
            // Slow at both ends, so that it never starts or stops with a jerk.
            const far = above * above * (3 - 2 * above);
            const wanted = closest + (1 - closest) * far;
            // More sky than ground.
            const rise = arena.loopsY ? 0 : (height / zoom) * 0.12;
            if (!last) {
                zoom = wanted;
                at = { x: target.x, y: target.y - rise };
            } else if (seconds > 0) {
                const soon = 1 - Math.exp(-MOVES * seconds);
                speed = {
                    x:
                        speed.x +
                        ((target.x - last.x) / seconds - speed.x) * soon,
                    y:
                        speed.y +
                        ((target.y - last.y) / seconds - speed.y) * soon,
                };
                zoom += (wanted - zoom) * (1 - Math.exp(-ZOOMS * seconds));
                at = {
                    x: at.x + (target.x + speed.x * ahead - at.x) * soon,
                    y:
                        at.y +
                        (target.y -
                            rise +
                            speed.y * ahead * (arena.loopsY ? 1 : 0.5) -
                            at.y) *
                            soon,
                };
            }
            last = { ...target };
            keep();
        },
        /** Lets `g` draw in arena units, on top of the transform it has. `unit` is canvas pixels for one of them when farthest away. */
        enter(g: CanvasRenderingContext2D, unit: number) {
            const scale = unit * zoom;
            g.transform(
                scale,
                0,
                0,
                scale,
                (width / 2) * unit - at.x * scale,
                (height / 2) * unit - at.y * scale,
            );
        },
        /** The canvas pixel where the arena begins, for sparks. */
        corner: (unit: number): Point => ({
            x: (width / 2) * unit - at.x * unit * zoom,
            y: (height / 2) * unit - at.y * unit * zoom,
        }),
        /** The edges of what it shows. */
        sides: () => ({
            left: at.x - width / zoom / 2,
            right: at.x + width / zoom / 2,
            top: at.y - height / zoom / 2,
            bottom: at.y + height / zoom / 2,
        }),
        /** Keeps what the window shows, so that a large world costs no more to draw than a small one. `size` is the largest one in any look. */
        shows<T extends Readonly<{ at: Point; radius: number; box?: Box }>>(
            entities: readonly T[],
            size = 1,
        ): T[] {
            const x = width / zoom / 2;
            const y = height / zoom / 2;
            return entities.filter((entity) => {
                // A little more, for a picture that is turned or squashed.
                const { radius, box } = entity;
                const far = box ? Math.max(box.width, box.height) / 2 : radius;
                const more = far * size * 1.5 + 1;
                return (
                    Math.abs(entity.at.x - at.x) < x + more &&
                    Math.abs(entity.at.y - at.y) < y + more
                );
            });
        },
        /** Where in the arena a place on the window is, both from 0 to 1. */
        place: (across: number, down: number): Point => ({
            x: at.x + ((across - 0.5) * width) / zoom,
            y: at.y + ((down - 0.5) * height) / zoom,
        }),
        /** Draws a layer. A `y` in it is where it shows when the view is farthest away and at the bottom. */
        layer(
            g: CanvasRenderingContext2D,
            { depth, draw }: Layer,
            unit: number,
        ) {
            const close = 1 + (zoom - 1) * depth;
            const scale = unit * close;
            const x = at.x * depth;
            // How far the view is above its lowest place moves far things less.
            const y = arena.loopsY
                ? at.y * depth
                : height / 2 - (arena.height - height / 2 - at.y) * depth;
            g.save();
            g.transform(
                scale,
                0,
                0,
                scale,
                (width / 2) * unit - x * scale,
                (height / 2) * unit - y * scale,
            );
            const half = width / close / 2;
            const tall = height / close / 2;
            draw(g, x - half, x + half, y + tall, y - tall);
            g.restore();
        },
    };
}

/**
 * What `createView` returns.
 *
 * @plain
 */
export type View = ReturnType<typeof createView>;
