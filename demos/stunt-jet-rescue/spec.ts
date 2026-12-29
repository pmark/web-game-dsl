/** Who needs help, and where the hoops are. Everything else comes from Stunt Jet's `kit`. */
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { rescues } from '../stunt-jet/kit/rescues';
import { HOME, flightRules } from '../stunt-jet/kit/rules';
import { sea } from '../stunt-jet/kit/sea';
import { trail } from '../stunt-jet/kit/trail';
import { SEA_WAY, plan } from './course';

/** How far up and down the jet can go from the middle of the window. */
const RANGE = 12;
export const LEVELS = 3;
/** Where the sea begins in the window. */
const SURFACE = HOME.y + SEA_WAY;
/** Where people are in the water, at each stop. More of them, and farther apart, at the second. */
export const PEOPLE: readonly (readonly Point[])[] = [
    [
        { x: 9, y: 24 },
        { x: 21, y: 17 },
    ],
    [
        { x: 8, y: 14 },
        { x: 22, y: 13 },
        { x: 23, y: 28 },
        { x: 7, y: 27 },
    ],
];
/** People to bring home in each level, of the 6 in the water. */
export const goalOf = (level: number) => 2 + level;

export const extras = [sea(plan, SURFACE), rescues(plan, PEOPLE)];

export const specFor = (level: number): GameSpec =>
    flightRules({
        level,
        plan,
        range: RANGE,
        goal: { counter: 'saved', value: goalOf(level) },
        extras,
        spawns: trail({
            level,
            // The last ones come before the way goes up from the sea.
            legs: plan.legs.map((leg, i) =>
                i === plan.legs.length - 1 ? { ...leg, to: leg.to - 58 } : leg,
            ),
            range: RANGE,
            least: 4,
            most: 22,
            suits: ({ y }, n) => {
                // Under and over in turn at first. Later it stays under for longer.
                const wet = level === 1 ? n % 2 === 1 : n % 3 !== 0;
                // Clear of the waves.
                return wet ? y - SURFACE >= 5 : y - SURFACE <= -2.4;
            },
        }),
    });
