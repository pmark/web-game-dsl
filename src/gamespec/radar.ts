/** A small map of the whole arena, for a game that shows only a part of it. */
import type { GameSnapshot } from './simulation.js';
import type { GameSpec } from './spec.js';
import type { Terrain } from './terrain.js';

/**
 * What the map shows. Kinds that aren't listed are left out.
 *
 * @ideas minimap; radar; find the way home; see threats beyond the screen
 * @example { height: 3, line: '#ffffff80', dots: { ship: '#fff', fruit: '#ffb45e' } }
 */
export type RadarOptions = Readonly<{
    /** Its height in arena units, at the top of the window. */
    height: number;
    /** The color of the ground and the frame. */
    line: string;
    /** A color for each kind. Later ones are drawn on top. */
    dots: Readonly<Record<string, string>>;
}>;

/**
 * Draws the map across the top of the canvas. `unit` is canvas pixels for an
 * arena unit, and `sides` marks the part that the window shows. In an arena
 * that `loops`, the window stays in the middle and the world slides past it.
 */
export function drawRadar(
    g: CanvasRenderingContext2D,
    { height, line, dots }: RadarOptions,
    arena: GameSpec['arena'],
    { entities }: Pick<GameSnapshot, 'entities'>,
    unit: number,
    sides: Readonly<{
        left: number;
        right: number;
        top: number;
        bottom: number;
    }>,
    terrain?: Terrain,
) {
    const edge = 0.6 * unit;
    const across = (g.canvas.width - 2 * edge) / arena.width;
    /** The place at the left edge of the map. */
    const first =
        arena.loops === undefined
            ? 0
            : (sides.left + sides.right - arena.width) / 2;
    const top = arena.loopsY
        ? (sides.top + sides.bottom - arena.height) / 2
        : 0;
    const down = (height * unit) / arena.height;
    g.save();
    g.setTransform(1, 0, 0, 1, edge, edge);
    g.fillStyle = '#00000038';
    g.beginPath();
    g.roundRect(0, 0, arena.width * across, height * unit, 0.4 * unit);
    g.fill();
    g.strokeStyle = line;
    g.lineWidth = Math.max(1, 0.07 * unit);
    if (terrain) {
        g.beginPath();
        // Read at even steps, since the bends of a world that goes round move.
        const steps = 90;
        for (let i = 0; i <= steps; i++) {
            const x = (i / steps) * arena.width;
            g.lineTo(x * across, terrain.at(first + x) * down);
        }
        g.stroke();
    }
    g.strokeRect(
        (sides.left - first) * across,
        arena.loopsY ? (sides.top - top) * down : 0,
        (sides.right - sides.left) * across,
        arena.loopsY ? (sides.bottom - sides.top) * down : height * unit,
    );
    for (const [kind, color] of Object.entries(dots)) {
        g.fillStyle = color;
        const wide = 0.42 * unit;
        for (const entity of entities)
            if (entity.kind === kind)
                g.fillRect(
                    (entity.at.x - first) * across - wide / 2,
                    (entity.at.y - top) * down - wide / 2,
                    wide,
                    wide,
                );
    }
    g.restore();
}
