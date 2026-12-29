/** The way from the airstrip around the island and back. The timetable is made by `kit/plan.ts`. */
import { around, planFlight, spot } from './kit/plan';

export { LEAVES, SPEED, STRIP, SWINGS } from './kit/plan';

export const plan = planFlight({
    way: [
        spot(207, 58, 11.5),
        spot(194, 45, 17),
        spot(168, 38, 19),
        // With the sea on the right, where the side camera is.
        ...around(92, (i) => 19 + (i % 2)),
        spot(160, 226, 19.5),
        spot(187, 223, 17.5),
        spot(204, 213, 12),
    ],
});
export const { flight, landing: LANDING, lasts: LASTS } = plan;
export const [PLAY] = plan.legs;
