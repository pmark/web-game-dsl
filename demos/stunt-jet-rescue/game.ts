/** Which flight each level is. A gift that is won in one works in all of them. */
import { defineFlights } from '../stunt-jet/kit/looks';
import { ace } from '../stunt-jet/kit/players';
import { GIFT } from '../stunt-jet/kit/sea';
import { coralReef } from './coral-reef';
import { seaRescue } from './sea-rescue';

export const { game, optionsFor, specOf } = defineFlights({
    title: 'Stunt Jet Rescue',
    instructions:
        'Slide your thumb up to take off. Hold still over people to lift them up. Lost turtles follow you. Dive deep, then shoot up!',
    levels: [
        [seaRescue, 1],
        [coralReef, 1],
        // The same people again, with a jet that can leap.
        [seaRescue, 2],
        [seaRescue, 3],
    ],
    keeps: [GIFT],
    goal: { label: 'Rescued', counter: 'saved' },
    extra: { label: 'Little ones', counter: 'turtles' },
    bot: ace,
});
export const LEVELS = 4;
