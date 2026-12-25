import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { ARENA, PICKUPS } from './game.js';

const ENEMIES = new Set(['slime', 'slimelet', 'moth', 'beetle']);
const WANTED = new Set<string>(PICKUPS);
const STEPS = 16;

/**
 * Keeps away from enemies, oil and fire, heads for power-ups, and drifts back to the middle. It isn't
 * told which powers are in play, so runs with different powers can be compared fairly. `lean` shifts
 * the spot it prefers, which gives each trial a different path.
 */
export function chooseTarget(
    { entities }: GameSnapshot,
    lean: Point = { x: 0, y: 0 },
    /** Enemy kinds from another game. */
    others: readonly string[] = [],
): Point | undefined {
    const hero = entities.find(({ kind }) => kind === 'hero');
    if (!hero) return undefined;
    const threats = entities.filter(
        ({ kind }) => ENEMIES.has(kind) || others.includes(kind),
    );
    let best: Point = hero.at;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= STEPS; i++) {
        const angle = (i / STEPS) * Math.PI * 2;
        const reach = i === STEPS ? 0 : 1.6;
        const at = {
            x: hero.at.x + Math.cos(angle) * reach,
            y: hero.at.y + Math.sin(angle) * reach,
        };
        if (
            at.x < 1 ||
            at.y < 1 ||
            at.x > ARENA.width - 1 ||
            at.y > ARENA.height - 1
        )
            continue;
        let danger =
            Math.hypot(
                at.x - ARENA.width / 2 - lean.x,
                at.y - ARENA.height / 2 - lean.y,
            ) * 0.02;
        for (const { kind, at: spot } of entities)
            if (WANTED.has(kind))
                danger += Math.hypot(at.x - spot.x, at.y - spot.y) * 0.05;
        for (const threat of threats) {
            const gap =
                Math.hypot(at.x - threat.at.x, at.y - threat.at.y) -
                threat.radius -
                hero.radius;
            danger += 1 / Math.max(0.15, gap) ** 2;
        }
        for (const { kind, at: spot, radius, statuses } of entities) {
            const hot = kind === 'brazier' || statuses?.includes('burning');
            if (kind !== 'oil' && !hot) continue;
            const gap = Math.hypot(at.x - spot.x, at.y - spot.y) - radius;
            if (gap < hero.radius + 0.3) danger += hot ? 1.5 : 0.5;
        }
        if (danger < least) {
            least = danger;
            best = at;
        }
    }
    return best;
}
