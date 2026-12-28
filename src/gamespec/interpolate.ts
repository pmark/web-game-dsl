import type { GameSnapshot } from './simulation.js';

/**
 * Entities to draw part-way between two consecutive ticks, for display only.
 * `progress` is 0 at `previous` and 1 at `current`. An entity removed by the
 * current tick stays put until 1, listed first so live entities draw over it.
 * In an arena that `loops`, pass its size as `around`, and nothing is drawn
 * crossing the world on its way to the other side.
 */
export function interpolate(
    previous: GameSnapshot,
    current: GameSnapshot,
    progress: number,
    around: Readonly<{ width: number; height: number }> = {
        width: Number.POSITIVE_INFINITY,
        height: Number.POSITIVE_INFINITY,
    },
): GameSnapshot['entities'] {
    if (progress >= 1) return current.entities;
    const amount = Math.max(0, progress);
    const before = new Map(previous.entities.map((e) => [e.id, e]));
    const live = current.entities.map((entity) => {
        const old = before.get(entity.id);
        before.delete(entity.id);
        if (
            !old ||
            Math.abs(entity.at.x - old.at.x) > around.width / 2 ||
            Math.abs(entity.at.y - old.at.y) > around.height / 2
        )
            return entity;
        const from = old.at;
        const turn =
            (entity.heading ?? 0) - (old.heading ?? entity.heading ?? 0);
        return {
            ...entity,
            // The short way round.
            ...(entity.heading !== undefined && {
                heading:
                    entity.heading -
                    Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - amount),
            }),
            radius: old.radius + (entity.radius - old.radius) * amount,
            at: {
                x: from.x + (entity.at.x - from.x) * amount,
                y: from.y + (entity.at.y - from.y) * amount,
            },
        };
    });
    return [...before.values(), ...live];
}
