/** Plays a building plan, for tests and `?autoplay`. */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import {
    type TowerId,
    UPGRADES,
    kindOf,
    startCommand,
    towerOf,
    towers,
    waveOf,
} from './game.js';

/** Pads in the order to build on. The middle of the road comes first. */
const ORDER = [2, 3, 4, 5, 0, 1, 6, 7];

/**
 * The next order for `plan`, which names a tower for each pad in turn and
 * repeats. It saves up for the next step, and starts a wave when it can't
 * afford one. `most` is how many upgrades it gives each tower.
 */
export function chooseOrder(
    { entities, counters, state }: GameSnapshot,
    plan: readonly TowerId[],
    most = UPGRADES,
): Order | undefined {
    const spots = entities.filter(
        ({ kind }) => kind === 'pad' || towerOf(kind) !== undefined,
    );
    const steps = ORDER.map((index, i) => ({
        spot: spots[index],
        id: plan[i % plan.length],
    }))
        .filter(({ spot }) => spot)
        .map(({ spot, id }) => ({ spot, id, tower: towerOf(spot.kind) }));
    const pad = (some: typeof steps) => some.find(({ tower }) => !tower);
    const upgrade = (level: number) =>
        level < most
            ? steps.find(({ tower }) => tower?.level === level)
            : undefined;
    // Half the towers, an upgrade each, the rest, then all of one tower's.
    const wanted =
        pad(steps.slice(0, 4)) ??
        upgrade(0) ??
        pad(steps) ??
        upgrade(2) ??
        upgrade(1);
    if (wanted) {
        const { spot, id, tower } = wanted;
        const price = tower ? tower.next?.price ?? 0 : towers[id].price;
        if (counters.gold >= price)
            return {
                command: tower
                    ? `upgrade-${kindOf(tower.id, tower.level)}`
                    : `build-${id}`,
                target: spot.id,
            };
    }
    const { wave, fighting } = waveOf(state);
    const gate = entities.find(({ kind }) => kind === 'gate');
    return fighting || !gate
        ? undefined
        : { command: startCommand(wave), target: gate.id };
}
