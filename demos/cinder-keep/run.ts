/** What happens between rooms. It has no clock, page or storage of its own. */
import { randomFrom } from '../../src/gamespec/random.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import {
    HEALTH,
    ROOMS,
    type RoomPlan,
    STARTING_GOLD,
    UNLOCK,
    type Upgrade,
    allUpgrades,
    fullHealth,
    upgrades,
} from './game.js';

/** Hearts that a rest between rooms gives back. */
export const REST = 2;

/** What outlives a run. It is plain data, so a page can store it as JSON. */
export type Save = Readonly<{ unlocked: readonly Upgrade[]; best: number }>;
export const newSave: Save = { unlocked: [], best: 0 };

export const newRun = (seed: number): RoomPlan => ({
    seed,
    room: 1,
    health: HEALTH,
    gold: STARTING_GOLD,
    upgrades: [],
});

/** Three upgrades to choose from after a room. The seed decides which. */
export function offers(plan: RoomPlan, save: Save): Upgrade[] {
    const open = allUpgrades.filter((id) => {
        const { needs, locked } = upgrades[id];
        return (
            !plan.upgrades.includes(id) &&
            (!locked || save.unlocked.includes(id)) &&
            (!needs || needs.some((need) => plan.upgrades.includes(need)))
        );
    });
    return randomFrom(plan.seed, 'offers', plan.room).some(open, 3);
}

/** The next room, with what was left at the end of this one. */
export function nextRoom(
    plan: RoomPlan,
    end: GameSnapshot,
    choice: Upgrade,
): RoomPlan {
    if (end.status !== 'won' || plan.room >= ROOMS)
        throw new Error('Only a cleared room leads to another');
    const chosen = [...plan.upgrades, choice];
    const hero = end.entities.find(({ kind }) => kind === 'hero');
    const gained = fullHealth(chosen) - fullHealth(plan.upgrades);
    return {
        seed: plan.seed,
        room: plan.room + 1,
        health: Math.min(
            fullHealth(chosen),
            (hero?.health ?? 1) + REST + gained,
        ),
        gold: end.counters.gold,
        upgrades: chosen,
    };
}

/** The save after a room is cleared. */
export function progress(save: Save, cleared: number): Save {
    const earned =
        cleared >= UNLOCK.room && !save.unlocked.includes(UNLOCK.upgrade);
    return {
        unlocked: earned ? [...save.unlocked, UNLOCK.upgrade] : save.unlocked,
        best: Math.max(save.best, cleared),
    };
}

/** Checks a stored save, or starts a new one if it is missing or damaged. */
export function readSave(kept: unknown): Save {
    try {
        const value = kept as { unlocked: Upgrade[]; best: number };
        const { best } = value;
        if (!Array.isArray(value.unlocked) || !Number.isInteger(best))
            return newSave;
        return {
            unlocked: allUpgrades.filter((id) => value.unlocked.includes(id)),
            best: Math.max(0, Math.min(ROOMS, best)),
        };
    } catch {
        return newSave;
    }
}
