/**
 * Named routes: fixed pointer waypoints found by a seeded search over the
 * spec (see RECORD.md). Replaying one with identical inputs is deterministic.
 */
import type { Route } from './route';

/** Yard one, no upgrade: wins at the yard deadline. */
export const YARD_ONE_ROUTE: Route = [
    { tick: 1, to: { x: 11.91, y: 1 } },
    { tick: 7, to: { x: 15.28, y: 3.88 } },
    { tick: 24, to: { x: 18.55, y: 16.4 } },
    { tick: 42, to: { x: 8.59, y: 14.18 } },
    { tick: 47, to: { x: 5.46, y: 13.85 } },
    { tick: 49, to: { x: 5.93, y: 18.6 } },
    { tick: 56, to: { x: 4.2, y: 6.72 } },
    { tick: 56, to: { x: 1, y: 2.14 } },
    { tick: 81, to: { x: 18.64, y: 11.43 } },
    { tick: 89, to: { x: 6.58, y: 3.39 } },
    { tick: 90, to: { x: 2.85, y: 3.17 } },
    { tick: 92, to: { x: 18.41, y: 13.19 } },
];

/** Yard two with Quick Feet and one salt circle: wins at the deadline. */
export const QUICK_FEET_ROUTE: Route = [
    { tick: 8, to: { x: 2.62, y: 10.81 } },
    { tick: 14, to: { x: 9.42, y: 18.02 } },
    { tick: 26, to: { x: 18.41, y: 6.25 } },
    { tick: 43, to: { x: 19, y: 1 } },
    { tick: 51, to: { x: 1, y: 9.65 } },
    { tick: 72, to: { x: 2.04, y: 1 } },
    { tick: 83, to: { x: 19, y: 1 } },
    { tick: 108, to: { x: 8.14, y: 17.28 } },
    { tick: 114, to: { x: 9.37, y: 5.38 } },
];

/** Yard two with Decoy Lantern and one salt circle: wins at the deadline. */
export const DECOY_LANTERN_ROUTE: Route = [
    { tick: 1, to: { x: 10.61, y: 19 } },
    { tick: 21, to: { x: 10.4, y: 2.4 } },
    { tick: 22, to: { x: 18.63, y: 1.89 } },
    { tick: 39, to: { x: 8.26, y: 1 } },
    { tick: 46, to: { x: 1, y: 8.14 } },
    { tick: 61, to: { x: 2.75, y: 17.26 } },
    { tick: 62, to: { x: 9.16, y: 17.82 } },
    { tick: 80, to: { x: 12.18, y: 19 } },
    { tick: 84, to: { x: 16.9, y: 5.55 } },
    { tick: 94, to: { x: 16.69, y: 7.42 } },
    { tick: 95, to: { x: 13.22, y: 2.38 } },
    { tick: 107, to: { x: 1.95, y: 4.6 } },
    { tick: 111, to: { x: 1, y: 14.68 } },
    { tick: 111, to: { x: 6.38, y: 14.63 } },
    { tick: 112, to: { x: 1.14, y: 4.38 } },
    { tick: 119, to: { x: 8.6, y: 16.72 } },
];

/** Yard two with Quick Feet: wins only with the unlocked second salt circle. */
export const SECOND_CIRCLE_ROUTE: Route = [
    { tick: 3, to: { x: 1, y: 13.45 } },
    { tick: 16, to: { x: 17.53, y: 4.48 } },
    { tick: 21, to: { x: 6.02, y: 19 } },
    { tick: 28, to: { x: 7.35, y: 19 } },
    { tick: 56, to: { x: 1.89, y: 14.9 } },
    { tick: 63, to: { x: 15.97, y: 8.04 } },
    { tick: 68, to: { x: 1, y: 8.28 } },
    { tick: 68, to: { x: 4.75, y: 19 } },
    { tick: 76, to: { x: 1, y: 19 } },
    { tick: 79, to: { x: 1, y: 13.63 } },
    { tick: 85, to: { x: 12.93, y: 1 } },
];
