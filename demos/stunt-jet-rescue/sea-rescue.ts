/** People have fallen out of their boats. Around the island at the height of the waves, with two stops. */
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { svgPicture } from '../../src/gamespec/sprites';
import type { Flight } from '../stunt-jet/kit/looks';
import { around, planFlight, spot } from '../stunt-jet/kit/plan';
import { rescueFeel, rescueLooks, rescues } from '../stunt-jet/kit/rescues';
import { flightRules } from '../stunt-jet/kit/rules';
import { prizes, sea, seaLooks } from '../stunt-jet/kit/sea';
import { trail } from '../stunt-jet/kit/trail';
import { raft, swimmer } from './models';
import { RANGE, SEA_WAY, SURFACE, bySurface, reefFor } from './reef';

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
    above: { close: 0.85, lift: 12 },
});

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

const extras = [sea(plan, SURFACE), rescues(plan, PEOPLE)];
/** Out of reach, until the baby whale is a friend. */
export const PRIZES = [
    { state: 'flying', tick: 520, x: 11 },
    { state: 'onward1', tick: 290, x: 19 },
];
const sky = prizes(PRIZES, SURFACE);

export const specFor = (level: number): GameSpec =>
    flightRules({
        level,
        plan,
        range: RANGE,
        goal: { counter: 'saved', value: goalOf(level) },
        extras,
        spawns: [
            ...trail({
                level,
                // The last ones come before the way goes up from the sea.
                legs: plan.legs.map((leg, i) =>
                    i === plan.legs.length - 1
                        ? { ...leg, to: leg.to - 58 }
                        : leg,
                ),
                range: RANGE,
                least: 4,
                most: 22,
                suits: bySurface(level),
                free: sky.free,
            }),
            ...sky.spawns,
        ],
    });

export const seaRescue: Flight = {
    plan,
    specFor,
    extras,
    setting: reefFor(plan),
    looks: [
        seaLooks,
        rescueFeel,
        rescueLooks({
            person: swimmer,
            trouble: raft,
            picture: svgPicture(
                40,
                40,
                '<circle cx="20" cy="20" r="14" fill="none" stroke="#ef4d3a" stroke-width="8"/><circle cx="20" cy="20" r="8" fill="#f0c39a"/>',
            ),
            below: 6.4,
            // On the waves.
            high: -SEA_WAY + 0.1,
        }),
    ],
};
