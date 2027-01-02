/** The handful of shapes that a game's picture can have, so that it looks great on any screen. */
import type { ScreenFit } from './screen.js';

/**
 * Width divided by height. `middle` suits a short phone or a tablet, and `wide` a laptop or
 * a phone on its side. Few of them, so that each game can be tried in every shape it has.
 *
 * @plain
 */
export const SHAPES = {
    middle: 38 / 42,
    wide: 60 / 42,
} satisfies Record<'middle' | 'wide', number>;

/**
 * What is different in one of the wider shapes.
 *
 * @plain
 */
export type WiderShape = Readonly<{
    /** Arena units across, if not as wide as the shape usually is. */
    width?: number;
    /**
     * The view's `ahead` in this shape, which must be less where seeing more
     * would make the game easier. In an arena that `loops`, half the width and
     * the distance it looks ahead have to be less than half the arena.
     */
    ahead?: number;
}>;

/**
 * Wider shapes that a game also has, besides its own. `{ middle: {}, wide: {} }` gives it both.
 *
 * A game that shows a part of a larger world shows more of it. One that shows its whole
 * arena keeps it in the middle, with its `scene` going on at both sides.
 *
 * @ideas full screen on any device; fill the width; wide screen; no black bars; laptop and phone
 * @example { middle: {}, wide: { ahead: 0.3 } }
 */
export type Shapes = Readonly<{
    /** For a short phone or a tablet: 38 across for 42 down. */
    middle?: WiderShape;
    /** For a laptop, or a phone on its side: 60 across for 42 down. */
    wide?: WiderShape;
}>;

/**
 * One shape of a game's window, in arena units.
 *
 * @plain
 */
export type Window = Readonly<{
    /** From side to side. */
    width: number;
    /** From top to bottom. */
    height: number;
    /** How many seconds ahead a view looks in it. */
    ahead?: number;
}>;

/** Every window that a game has, its own first, then the wider ones. */
export function windowsOf(own: Window, shapes: Shapes = {}): Window[] {
    const wider = (['middle', 'wide'] as const).flatMap((name) => {
        const shape = shapes[name];
        if (!shape) return [];
        const width = shape.width ?? Math.round(own.height * SHAPES[name]);
        return width > own.width
            ? [{ ...own, width, ahead: shape.ahead ?? own.ahead }]
            : [];
    });
    return [own, ...wider];
}

/**
 * The window that looks best in the room there is. `fit` tells how large a shape
 * comes out. That is the largest picture, or with `whole`, for a game that shows its whole arena,
 * the widest one that hardly makes the arena smaller.
 */
export function bestWindow(
    windows: readonly Window[],
    fit: (shape: number) => ScreenFit,
    whole = false,
): Window {
    const sized = windows.map((window) => ({
        window,
        fits: fit(window.width / window.height),
    }));
    const tallest = Math.max(...sized.map(({ fits }) => fits.height));
    const good = ({ fits }: (typeof sized)[number]) =>
        whole
            ? fits.height < tallest * 0.95
                ? 0
                : fits.width
            : fits.width * fits.height;
    return sized.reduce((best, one) => (good(one) > good(best) ? one : best))
        .window;
}

/**
 * Dims the scenery beside an arena and draws a line where the arena ends, so that
 * nobody thinks that the sides can be played on. 0 is the arena's left edge.
 */
export function shadeSides(
    g: CanvasRenderingContext2D,
    /** Dots for each arena unit. */
    unit: number,
    arena: Readonly<{ width: number; height: number }>,
    /** Arena units that the scenery goes on for, on each side. */
    more: number,
) {
    const [side, down] = [more * unit, arena.height * unit];
    const right = arena.width * unit;
    g.globalAlpha = 1;
    g.fillStyle = '#0b0b1473';
    g.fillRect(-side, 0, side, down);
    g.fillRect(right, 0, side, down);
    g.fillStyle = '#ffffff59';
    const line = Math.max(2, 0.08 * unit);
    g.fillRect(-line, 0, line, down);
    g.fillRect(right, 0, line, down);
}
