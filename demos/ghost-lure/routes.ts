/**
 * Named routes: at most five pointer waypoints, each with a reason drawn from
 * the layout. Positions are arena units; ticks run at 12 per second.
 */
import type { Route } from './route';

/** Yard one, no upgrade. Salt circles at (5,4) and (15,16) are spent by one catch each. */
export const YARD_ONE_ROUTE: Route = [
    // Wait left of the upper circle so the right-hand ghost crosses it.
    { tick: 1, to: { x: 2, y: 5 } },
    // Once it is caught, cross to the far side of the lower circle for the second ghost.
    { tick: 19, to: { x: 17.5, y: 16 } },
];

/** Yard two with Quick Feet. The lantern is absent, so the wisp must lead the top ghost itself. */
export const QUICK_FEET_ROUTE: Route = [
    // Sprint right under the top-left ghost, to the far side of the upper circle,
    // so the top ghost is led into it. A slower wisp is caught on the way.
    { tick: 1, to: { x: 18.5, y: 8 } },
    // After the first catch, slip down to the far side of the lower circle for the second.
    { tick: 18, to: { x: 18, y: 16 } },
];

/** Yard two with Decoy Lantern. The lantern pulls the top ghost into the upper circle for free. */
export const DECOY_LANTERN_ROUTE: Route = [
    // Run straight down to the far side of the lower circle; the other ghost is led into it.
    { tick: 1, to: { x: 18, y: 16 } },
];

/**
 * Yard two with Quick Feet, one waypoint, same as the decoy route. The unlocked
 * circle sits on the diagonal the chasing top ghost walks, so it catches that
 * ghost; without it the top ghost reaches the wisp.
 */
export const SECOND_CIRCLE_ROUTE: Route = [{ tick: 1, to: { x: 18, y: 16 } }];
