/** Lines that things leave behind them, which fade from the far end. */
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point } from './spec.js';

/**
 * The line behind one kind of thing. It is only drawn, so it can't touch
 * anything.
 *
 * @ideas missile trail; vapor trail; tracer; comet tail; path of a thrown ball
 * @example { color: '#c79bff', width: 0.22, seconds: 1.2 }
 */
export type Trail = Readonly<{
    /** Its color. */
    color: string;
    /** How wide it is, in arena units. Defaults to 0.2. */
    width?: number;
    /** How long each part of it stays, also after the thing is gone. Defaults to 1. */
    seconds?: number;
}>;

/** It fades in this many steps, each drawn as one path, so many trails stay cheap. */
const STEPS = 5;

type Track = { style: number; points: (Point & { time: number })[] };

/**
 * Draws trails for a game's kinds. Pass `ticked` on from `play`, and call `draw`
 * before the sprites, so that each trail comes out from under its own thing.
 */
export function createTrails(
    spec: GameSpec,
    trails: Readonly<Record<string, Trail>>,
    ticksPerSecond: number,
) {
    const { width, height, loops, loopsY } = spec.arena;
    const kinds = Object.keys(trails);
    const styles = Object.values(trails);
    for (const kind of kinds)
        if (!spec.kinds.some(({ id }) => id === kind))
            throw new TypeError(
                `Invalid trails: the game has no kind "${kind}"`,
            );
    const lasts = styles.map(({ seconds = 1 }) => seconds * ticksPerSecond);
    const tracks = new Map<number, Track>();
    return {
        /** Notes where everything went. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            if (before.tick === 0) tracks.clear();
            for (const { id, kind, at } of [
                ...before.entities,
                ...after.entities,
                ...(after.left ?? []),
            ]) {
                const style = kinds.indexOf(kind);
                if (style < 0) continue;
                const track = tracks.get(id) ?? { style, points: [] };
                tracks.set(id, track);
                const last = track.points.at(-1);
                // In a world that goes round, the line comes along.
                if (loops !== undefined && last) {
                    const by = Math.round((at.x - last.x) / width) * width;
                    const down = loopsY
                        ? Math.round((at.y - last.y) / height) * height
                        : 0;
                    if (by || down)
                        track.points = track.points.map((point) => ({
                            ...point,
                            x: point.x + by,
                            y: point.y + down,
                        }));
                }
                const end = track.points.at(-1);
                if (end?.x !== at.x || end.y !== at.y)
                    track.points.push({ ...at, time: after.tick });
            }
            for (const [id, { style, points }] of tracks) {
                while (
                    points.length &&
                    after.tick - points[0].time > lasts[style]
                )
                    points.shift();
                if (points.length === 0) tracks.delete(id);
            }
        },
        /** Draws them all. */
        draw(g: CanvasRenderingContext2D, { entities, tick, unit }: Frame) {
            if (tracks.size === 0) return;
            const heads = new Map(entities.map(({ id, at }) => [id, at]));
            g.save();
            g.lineCap = 'butt';
            styles.forEach(({ color, width = 0.2 }, style) => {
                g.strokeStyle = color;
                for (let step = 0; step < STEPS; step++) {
                    g.globalAlpha = 1 - (step + 0.5) / STEPS;
                    g.lineWidth = width * unit * (1 - (step / STEPS) * 0.6);
                    g.beginPath();
                    for (const [id, track] of tracks) {
                        if (track.style !== style) continue;
                        // Up to where the thing is drawn, which is behind its last tick.
                        const head = heads.get(id);
                        const { points } = track;
                        const end = points.length - (head ? 1 : 0);
                        for (let i = 0; i < end; i++) {
                            const to = i + 1 < end ? points[i + 1] : head;
                            if (!to) break;
                            const old = (tick - points[i].time) / lasts[style];
                            if (Math.max(0, Math.floor(old * STEPS)) !== step)
                                continue;
                            g.moveTo(points[i].x * unit, points[i].y * unit);
                            g.lineTo(to.x * unit, to.y * unit);
                        }
                    }
                    g.stroke();
                }
            });
            g.restore();
        },
        /** Forgets them all, for a new game. */
        clear: () => tracks.clear(),
    };
}
