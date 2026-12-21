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
