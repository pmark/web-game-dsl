/** The rules are in `spec.ts` and the way around in `course.ts`. How a flight looks and sounds is in `kit/looks.ts`. */
import { ace } from './bot';
import { plan } from './course';
import { islandFor } from './kit/island';
import { defineFlight } from './kit/looks';
import { LEVELS, specFor } from './spec';

export const { game, options } = defineFlight({
    title: 'Stunt Jet',
    instructions:
        'Slide your thumb up to take off. Fly through the hoops, and land gently!',
    plan,
    specFor,
    levels: LEVELS,
    setting: islandFor(plan),
    goal: { label: 'Hoops', counter: 'hoops' },
    bot: ace,
});
