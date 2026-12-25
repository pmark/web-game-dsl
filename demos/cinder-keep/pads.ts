/** Which pad or totem each button acts on. */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import { orderFor, refundFor } from './game.js';

export const ACTIONS = ['build', 'upgrade', 'sell'] as const;
export type Action = (typeof ACTIONS)[number];

const CAN: Readonly<Record<Action, (kind: string) => boolean>> = {
    build: (kind) => kind === 'pad',
    upgrade: (kind) => kind === 'totem',
    sell: (kind) => refundFor(kind) !== undefined,
};

/**
 * The nearest thing to the player that this action works on. Looking for the
 * nearest pad of any sort would stop Build beside a totem, even with a free
 * pad in the room.
 */
export function spotFor(
    { entities }: Pick<GameSnapshot, 'entities'>,
    action: Action,
) {
    const hero = entities.find(({ kind }) => kind === 'hero');
    if (!hero) return undefined;
    let best: (typeof entities)[number] | undefined;
    let least = Number.POSITIVE_INFINITY;
    for (const entity of entities) {
        if (!CAN[action](entity.kind)) continue;
        const gap = Math.hypot(
            entity.at.x - hero.at.x,
            entity.at.y - hero.at.y,
        );
        if (gap >= least) continue;
        least = gap;
        best = entity;
    }
    return best;
}

/** The order that a button would give now, or nothing if it has no use. */
export function orderNow(
    now: Pick<GameSnapshot, 'entities'>,
    action: Action,
): Order | undefined {
    const spot = spotFor(now, action);
    return spot && { command: orderFor(spot.kind, action), target: spot.id };
}
