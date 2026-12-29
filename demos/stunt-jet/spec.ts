/** What is Stunt Jet's own: how many hoops it takes, and how far apart they are. The rest is in `kit/rules.ts`. */
import type { GameSpec } from '../../src/gamespec/spec';
import { plan } from './course';
import { flightRules } from './kit/rules';
import { trail } from './kit/trail';

export { AHEAD } from './kit/plan';
export { GROUND, HEIGHT, HOME, WIDTH } from './kit/rules';

/** How far up and down the jet can go from the middle of the window. */
export const RANGE = 10;
export const LEVELS = 3;
/** Hoops to fly through in each level. About 16 come by. */
export const goalOf = (level: number) => 7 + level;

export const specFor = (level: number): GameSpec =>
    flightRules({
        level,
        plan,
        range: RANGE,
        goal: { counter: 'hoops', value: goalOf(level) },
        // Each level asks for longer ways.
        spawns: trail({
            level,
            legs: plan.legs,
            range: RANGE,
            least: 7 + level,
            most: 10 + level * 2,
        }),
    });
