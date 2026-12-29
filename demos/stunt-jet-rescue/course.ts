/** The way around the island at the height of the waves, with two stops. The timetable is made by `kit/plan.ts`. */
import { around, planFlight, spot } from '../stunt-jet/kit/plan';

/** The middle of the window is this high over the sea, so there is more to do under it than over it. */
export const SEA_WAY = -5;
/** How high over the course the jet hovers. */
export const UP = 12;

export const plan = planFlight({
    way: [
        spot(208, 56, 12),
        spot(196, 37, 16),
        spot(175, 21, 9),
        spot(151, 11, 0),
        ...around(122, () => SEA_WAY),
        spot(152, 250, SEA_WAY),
        spot(181, 239, 1),
        spot(202, 217, 10),
    ],
    stops: [635, 1055],
    // More of the way up and down than in Stunt Jet, so that the camera dives too.
    rides: 0.82,
    above: { close: 0.85, lift: UP },
});
