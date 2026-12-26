import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { TANK } from './game.js';

/** A whole trip: fuel and points go from one landing site to the next. */
export type Trip = Readonly<{
    depth: number;
    fuel: number;
    score: number;
    landings: number;
}>;

export const start: Trip = { depth: 1, fuel: TANK, score: 0, landings: 0 };
/** What a new lander costs. There are no lives, only fuel. */
export const CRASH = 150;

/** What a landing or a crash is worth. */
export function reward({ depth }: Trip, { status, counters }: GameSnapshot) {
    if (status !== 'won') return { points: 0, fuel: -CRASH };
    const { landed, feather } = counters;
    return {
        points: landed * 50 * (feather ? 2 : 1),
        // Less and less, so that every trip ends.
        fuel: Math.max(20, 40 + landed * 30 - depth * 5),
    };
}

/** Where the trip goes on once a site is over. With no fuel left, it ends. */
export function goOn(trip: Trip, end: GameSnapshot): Trip {
    const { points, fuel } = reward(trip, end);
    const won = end.status === 'won' ? 1 : 0;
    return {
        depth: trip.depth + won,
        fuel: Math.max(0, Math.min(TANK, end.counters.fuel + fuel)),
        score: trip.score + points,
        landings: trip.landings + won,
    };
}
