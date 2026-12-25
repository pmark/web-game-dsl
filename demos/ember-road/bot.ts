/** Plays a building plan, for tests and `?autoplay`. */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import { type TowerId, startCommand, towerOf, towers, waveOf } from './game.js';

/** Pads in the order to build on. The middle of the road comes first. */
const ORDER = [2, 3, 4, 5, 0, 1, 6, 7];

/**
 * The next order for `plan`, which names a tower for each pad in turn and
 * repeats. It saves up for the next step, and starts a wave when it can't
 * afford one.
 */
export function chooseOrder(
    { entities, counters, state }: GameSnapshot,
    plan: readonly TowerId[],
): Order | undefined {
    const spots = entities.filter(
        ({ kind }) => kind === 'pad' || towerOf(kind) !== undefined,
    );
    const { gold } = counters;
    const steps = ORDER.map((index, i) => ({
        spot: spots[index],
        id: plan[i % plan.length],
    })).filter(({ spot }) => spot);
    // Half the towers, then upgrades, then the rest.
    const build = (some: typeof steps) =>
        some.find(({ spot }) => spot.kind === 'pad');
    const next = build(steps.slice(0, 4));
    const old = steps.find(
        ({ spot }) => towerOf(spot.kind)?.upgraded === false,
    );
    const wanted = next ?? old ?? build(steps);
    if (wanted) {
        const { spot, id } = wanted;
        const empty = spot.kind === 'pad';
        const price = empty ? towers[id].price : towers[id].upgrade;
        if (gold >= price)
            return {
                command: `${empty ? 'build' : 'upgrade'}-${id}`,
                target: spot.id,
            };
    }
    const { wave, fighting } = waveOf(state);
    const gate = entities.find(({ kind }) => kind === 'gate');
    return fighting || !gate
        ? undefined
        : { command: startCommand(wave), target: gate.id };
}
