/** Plans to compare with `npm run trials -- corner-coach`. */
import { randomFrom } from '../../src/gamespec/random.js';
import type { Player } from '../../src/gamespec/trials.js';
import type { RoomPlan, Upgrade } from '../cinder-keep/game.js';
import { newRun, newSave, offers } from '../cinder-keep/run.js';
import { agentFor } from './agent.js';
import { usualPlan } from './contest.js';
import { NO_PLAN, type Plan } from './plan.js';
import { ROOMS, coachRoom } from './room.js';

/** A room somewhere in a run, with upgrades that the run could have by then. */
export function situation(seed: number, room = 1 + (seed % ROOMS)): RoomPlan {
    let run = newRun(seed);
    const random = randomFrom(seed, 'situation');
    while (run.room < room) {
        const upgrade: Upgrade = random.pick(offers(run, newSave));
        run = {
            ...run,
            room: run.room + 1,
            health: Number.MAX_SAFE_INTEGER,
            gold: 8 + run.room * 3,
            upgrades: [...run.upgrades, upgrade],
        };
    }
    return run;
}
export const specFor = (seed: number) => coachRoom(situation(seed));

const follows =
    (planFor: (seed: number) => Partial<Plan>) =>
    (seed: number): Player =>
        agentFor(() => ({ ...NO_PLAN, ...planFor(seed) }), seed);

export const players = {
    'no plan': follows(() => ({})),
    reckless: follows(() => ({ distance: 'close', pickups: 'grab' })),
    'one plan': follows(() => ({ place: 'middle', gold: 'build' })),
    coached: follows((seed) =>
        usualPlan({ room: situation(seed), losses: 0, attempt: 0 }),
    ),
};
