/** Arrows at the edge of the picture, to what is out of sight. */
import type { Frame } from './play.js';
import type { Point } from './spec.js';

/**
 * When something out of sight gets an arrow.
 *
 * @plain
 */
export type Warning = Readonly<{
    /** The color of its arrow. */
    color: string;
    /** How near it must be to what the view follows, in arena units. */
    within: number;
}>;

/**
 * Which kinds get an arrow while they are out of sight, and how near they must be to what
 * the view follows, in arena units. For an enemy that shoots, give the `range` of its `aim`.
 *
 * @ideas off-screen enemy warning; danger from outside the picture; fair on a small screen
 * @example { spitter: { color: '#ff7c56', within: 14 } }
 */
export type Warnings = Readonly<Record<string, Warning>>;

/**
 * An arrow to draw at the edge.
 *
 * @plain
 */
export type EdgeArrow = Readonly<{
    /** Its color. */
    color: string;
    /** Across the window, from 0 to 1. */
    x: number;
    /** Down the window, from 0 to 1. */
    y: number;
    /** Where it points, in radians. */
    way: number;
}>;

/** An arrow at a place on the canvas that points `way`, in radians. */
export function drawArrow(
    g: CanvasRenderingContext2D,
    { x, y }: Point,
    way: number,
    unit: number,
    color: string,
) {
    g.save();
    g.setTransform(1, 0, 0, 1, x, y);
    g.rotate(way);
    g.beginPath();
    g.moveTo(unit, 0);
    g.lineTo(-0.7 * unit, -0.85 * unit);
    g.lineTo(-0.25 * unit, 0);
    g.lineTo(-0.7 * unit, 0.85 * unit);
    g.closePath();
    g.lineJoin = 'round';
    g.lineWidth = 0.35 * unit;
    g.strokeStyle = '#0b1530';
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.restore();
}

/**
 * Where the arrows go, from 0 to 1 across and down the window, for everything in `warnings`
 * that is near `from` but outside `sides`.
 */
export function warned(
    warnings: Warnings,
    { entities }: Pick<Frame, 'entities'>,
    from: Point,
    sides: Readonly<{
        left: number;
        right: number;
        top: number;
        bottom: number;
    }>,
): EdgeArrow[] {
    const wide = (sides.right - sides.left) / 2;
    const high = (sides.bottom - sides.top) / 2;
    return entities.flatMap(({ kind, at }) => {
        const warning = warnings[kind];
        if (!warning) return [];
        if (Math.hypot(at.x - from.x, at.y - from.y) > warning.within)
            return [];
        const x = at.x - sides.left - wide;
        const y = at.y - sides.top - high;
        // Half of it in sight is enough.
        if (Math.abs(x) < wide && Math.abs(y) < high) return [];
        const out = Math.max(Math.abs(x) / wide, Math.abs(y) / high);
        return [
            {
                color: warning.color,
                x: 0.5 + x / out / wide / 2,
                y: 0.5 + y / out / high / 2,
                way: Math.atan2(y, x),
            },
        ];
    });
}
