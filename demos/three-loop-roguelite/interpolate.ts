import type { GameSnapshot } from '../../src/gamespec/simulation.js';

type Entities = GameSnapshot['entities'];

/**
 * Entities to draw part-way between two consecutive ticks, for display only.
 * `progress` is 0 at `previous` and 1 at `current`. An entity removed by the
 * current tick stays put until 1, listed first so the ship draws over it.
 */
export function interpolate(
    previous: GameSnapshot,
    current: GameSnapshot,
    progress: number,
): Entities {
    if (progress >= 1) return current.entities;
    const amount = Math.max(0, progress);
    const before = new Map(previous.entities.map((e) => [e.id, e]));
    const live = current.entities.map((entity) => {
        const from = before.get(entity.id)?.at;
        before.delete(entity.id);
        if (!from) return entity;
        return {
            ...entity,
            at: {
                x: from.x + (entity.at.x - from.x) * amount,
                y: from.y + (entity.at.y - from.y) * amount,
            },
        };
    });
    return [...before.values(), ...live];
}
