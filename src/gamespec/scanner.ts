/** Radar arcs that show a player where a gun that only shoots ahead can reach. */
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import { inCone } from './shape.js';
import type { GameSpec } from './spec.js';

/** Arcs on their way out at once, and how long each takes to get there, in seconds. */
const ARCS = 3;
const SWEEP = 1.5;
/** How long they take to come and to go, in seconds. */
const COMES = 0.25;
const GOES = 0.6;

/**
 * Pulses of radar ahead of a shooter whose `aim` or `near` has a `within`. They
 * come while a target is in range but outside that cone, so the player knows to
 * turn, and fade away once the gun has something to shoot at or nothing is near.
 * They only show the rules and change nothing.
 *
 * Pass `ticked` on from `play`, and call `draw` before the sprites. `heading`
 * says which way an entity looks, as `sprites.heading` does.
 */
export function createScanner(spec: GameSpec, kind: string, color = '#ffffff') {
    const emitter = spec.kinds.find(({ id }) => id === kind)?.emitter;
    const { target, range, within } = emitter?.aim ?? emitter?.near ?? {};
    if (target === undefined || range === undefined || within === undefined)
        throw new TypeError(
            `Invalid scanner: the emitter of "${kind}" needs an aim or near with a within`,
        );
    const reach = range;
    const cone = within;
    const kinds = new Set(
        spec.kinds
            .filter(
                ({ id, tags = [] }) => id === target || tags.includes(target),
            )
            .map(({ id }) => id),
    );
    let looks = 0;
    let wanted = false;
    let shown = 0;
    let time = 0;

    return {
        /** Notes what is in range, and whether any of it is ahead. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            const own = after.entities.find((one) => one.kind === kind);
            const was = before.entities.find(({ id }) => id === own?.id);
            if (before.tick === 0) looks = 0;
            wanted = false;
            if (!own) return;
            const x = own.at.x - (was ?? own).at.x;
            const y = own.at.y - (was ?? own).at.y;
            if (x !== 0 || y !== 0) looks = Math.atan2(y, x);
            for (const { id, kind: its, at, radius, box } of after.entities) {
                if (id === own.id || !kinds.has(its)) continue;
                const to = { x: at.x - own.at.x, y: at.y - own.at.y };
                if (Math.hypot(to.x, to.y) > reach) continue;
                const size = box ? Math.min(box.width, box.height) / 2 : radius;
                if (inCone(to, looks, size, cone)) {
                    wanted = false;
                    return;
                }
                wanted = true;
            }
        },
        /** Draws the arcs, brighter or fainter by the time since the last frame. */
        draw(
            g: CanvasRenderingContext2D,
            { entities, unit, seconds, tick }: Frame,
            heading: (id: number) => number,
        ) {
            if (tick === 0) shown = 0;
            shown = wanted
                ? Math.min(1, shown + seconds / COMES)
                : Math.max(0, shown - seconds / GOES);
            const own = entities.find((one) => one.kind === kind);
            if (shown === 0 || !own) {
                // The next one starts with an arc at the bow.
                time = 0;
                return;
            }
            time += seconds;
            const from = own.radius * 2;
            const way = heading(own.id);
            const half = (cone * Math.PI) / 180;
            g.save();
            g.strokeStyle = color;
            g.lineCap = 'round';
            for (let i = 0; i < ARCS; i++) {
                const age = time / SWEEP - i / ARCS;
                if (age < 0) continue;
                const part = age % 1;
                // Quick to light up at the bow, then fainter the farther out.
                const light = Math.min(1, part * 6) * (1 - part);
                g.globalAlpha = shown * light * 0.8;
                g.lineWidth = Math.max(1, (0.3 - part * 0.16) * unit);
                g.beginPath();
                g.arc(
                    own.at.x * unit,
                    own.at.y * unit,
                    (from + (reach - from) * part) * unit,
                    way - half,
                    way + half,
                );
                g.stroke();
            }
            g.restore();
        },
    };
}
