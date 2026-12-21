/** Named routes are pointer waypoints; they expand to one input per tick. */
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { GameSpec, Point } from '../../src/gamespec/spec';

export type Waypoint = Readonly<{ tick: number; to: Point }>;
export type Route = readonly Waypoint[];

/** Input for each step; a waypoint sets the pointer from its tick onward. */
export function routeInputs(
    route: Route,
    ticks: number,
): (Point | undefined)[] {
    const inputs: (Point | undefined)[] = Array.from(
        { length: ticks },
        () => undefined,
    );
    for (const { tick, to } of route)
        if (tick >= 1 && tick <= ticks) inputs[tick - 1] = to;
    return inputs;
}

export function playRoute(
    spec: GameSpec,
    route: Route,
    ticks: number,
): GameSnapshot[] {
    const sim = createSimulation(spec);
    const snapshots = [sim.snapshot()];
    for (const input of routeInputs(route, ticks))
        snapshots.push(sim.step(input));
    return snapshots;
}

export function finalOf(snapshots: readonly GameSnapshot[]): GameSnapshot {
    return snapshots[snapshots.length - 1];
}

/** Small seeded generator so jitter trials are repeatable. */
export function seededRandom(seed: number): () => number {
    let a = seed | 0;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Moves each waypoint by up to `space` units on each axis and up to `ticks` ticks. */
export function jitterRoute(
    route: Route,
    random: () => number,
    space = 0.5,
    ticks = 2,
): Route {
    return route.map(({ tick, to }) => ({
        tick: Math.max(1, tick + Math.round((random() * 2 - 1) * ticks)),
        to: {
            x: to.x + (random() * 2 - 1) * space,
            y: to.y + (random() * 2 - 1) * space,
        },
    }));
}

/** Share of jittered replays of `route` that end in a win. */
export function winRate(
    spec: GameSpec,
    route: Route,
    ticks: number,
    trials = 200,
    seed = 1,
): number {
    const random = seededRandom(seed);
    let wins = 0;
    for (let i = 0; i < trials; i++)
        if (
            finalOf(playRoute(spec, jitterRoute(route, random), ticks))
                .status === 'won'
        )
            wins++;
    return wins / trials;
}
