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

/** Where the map goes on a canvas this wide, in whole pixels. */
export function radarBox(across: number, height: number, unit: number) {
    const inset = Math.round(0.6 * unit);
    return {
        /** From the top and the left of the canvas. */
        edge: inset,
        /** From side to side. */
        width: across - 2 * inset,
        /** From top to bottom. */
        height: Math.round(height * unit),
        /** The radius of its corners. */
        round: 0.4 * unit,
    };
}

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
    /** The whole arena seen from above, to draw under the dots, as large as `radarBox` says. */
    ground?: CanvasImageSource,
) {
    const box = radarBox(g.canvas.width, height, unit);
    const across = box.width / arena.width;
    /** The place at the left edge of the map. */
    const first =
        arena.loops === undefined
            ? 0
            : (sides.left + sides.right - arena.width) / 2;
    const top = arena.loopsY
        ? (sides.top + sides.bottom - arena.height) / 2
        : 0;
    const down = box.height / arena.height;
    /** Only then does the window's top and bottom say something. */
    const tall = arena.loopsY || ground !== undefined;
    g.save();
    g.setTransform(1, 0, 0, 1, box.edge, box.edge);
    if (ground) g.drawImage(ground, 0, 0);
    else {
        g.fillStyle = '#00000038';
        g.beginPath();
        g.roundRect(0, 0, box.width, box.height, box.round);
        g.fill();
    }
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
        tall ? (sides.top - top) * down : 0,
        (sides.right - sides.left) * across,
        tall ? (sides.bottom - sides.top) * down : box.height,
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
