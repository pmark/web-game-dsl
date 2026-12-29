/** Says how hard a pond is, by having a player with slow hands try it a few times. */
import type { Judged } from '../../src/gamespec/levelMaker';
import { createSimulation } from '../../src/gamespec/simulation';
import { chaser, matchmaker, player } from './player';
import { MOST_ICE, type Pond, rules } from './spec';

/** Tries that a level gets from slow hands. */
const TRIES = 6;
/** Five minutes. A longer level is no fun. */
const MOST_TICKS = 6000;
/** Twenty seconds. A draft where a lucky chain wins sooner in any of these tries is thrown out. */
const LEAST_TICKS = 400;

/** How one try goes: 1 for no trouble at all, and less than 0.5 for a loss. */
function attempt(pond: Pond, how: Parameters<typeof player>[0]) {
    const sim = createSimulation(rules(pond));
    const play = player(how);
    let now = sim.snapshot();
    let worst = 0;
    while (now.status === 'running' && now.tick < MOST_TICKS) {
        now = sim.step(play(now, sim.order, sim.can));
        const ice = now.entities.filter(({ kind }) => kind === 'ice').length;
        worst = Math.max(worst, ice - pond.ice.length);
    }
    const left = MOST_ICE - pond.ice.length;
    const won = now.status === 'won';
    return {
        won,
        ticks: now.tick,
        ease: won
            ? 0.5 + 0.5 * Math.max(0, 1 - worst / left)
            : 0.5 * Math.min(1, now.counters.done / pond.needs),
    };
}

/** How easy a pond is, from 0 to 1, or nothing if it can't be won or is over at once. */
export function judge(pond: Pond, level: number): Judged | undefined {
    if (!attempt(pond, { skill: 'quick', seed: 1 }).won) return undefined;
    const tries = Array.from({ length: TRIES }, (_, i) =>
        attempt(pond, { skill: 'slow', seed: i + 1 }),
    );
    if (tries.some(({ won, ticks }) => won && ticks < LEAST_TICKS))
        return undefined;
    // Later on, looking for a match should pay, and shoving whatever is nearest should not.
    const wins = (mind: typeof chaser) =>
        [1, 2, 3].filter(
            (seed) => attempt(pond, { skill: 'sharp', seed, mind }).won,
        ).length;
    return {
        faults:
            0.05 *
            (3 + wins(chaser) - wins(matchmaker)) *
            Math.min(1, level / 30),
        ease: tries.reduce((sum, { ease }) => sum + ease, 0) / TRIES,
    };
}
