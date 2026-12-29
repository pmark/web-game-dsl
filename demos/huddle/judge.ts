/** Says how hard a pond is, by having a player with slow hands try it a few times. */
import { createSimulation } from '../../src/gamespec/simulation';
import { player } from './bot';
import { MOST_ICE, type Pond, rules } from './spec';

/** Tries that a level gets from slow hands. */
const TRIES = 6;
/** Five minutes. A longer level is no fun. */
const MOST_TICKS = 6000;
/** Twenty seconds. A lucky chain that ends a level sooner is no level. */
const LEAST_TICKS = 400;

/** How one try goes: 1 for no trouble at all, and less than 0.5 for a loss. */
function attempt(pond: Pond, seed: number, skill: 'slow' | 'quick') {
    const sim = createSimulation(rules(pond));
    const play = player({ skill, seed });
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
export function judge(pond: Pond): number | undefined {
    if (!attempt(pond, 1, 'quick').won) return undefined;
    const tries = Array.from({ length: TRIES }, (_, i) =>
        attempt(pond, i + 1, 'slow'),
    );
    if (tries.some(({ won, ticks }) => won && ticks < LEAST_TICKS))
        return undefined;
    return tries.reduce((sum, { ease }) => sum + ease, 0) / TRIES;
}
