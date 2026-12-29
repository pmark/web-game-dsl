/** The sea around the island: how the window lies in it, and the bright reef at the bottom. */
import type { Prop } from '../../src/gamespec/scene3d';
import type { Point } from '../../src/gamespec/spec';
import {
    type Finds,
    type Sky,
    bumps,
    islandFor,
} from '../stunt-jet/kit/island';
import type { FlightPlan } from '../stunt-jet/kit/plan';
import { HOME } from '../stunt-jet/kit/rules';
import { coral, fan, kelp, whale, wreckage } from './models';

/** The middle of the window is this high over the sea, so there is more to do under it than over it. */
export const SEA_WAY = -5;
/** How far up and down the jet can go from the middle of the window. */
export const RANGE = 12;
/** Where the sea begins in the window. */
export const SURFACE = HOME.y + SEA_WAY;

/** Hoops under and over the waves in turn at first. Later the way stays under them for longer. */
export const bySurface =
    (level: number) =>
    ({ y }: Point, n: number) => {
        const wet = level === 1 ? n % 2 === 1 : n % 3 !== 0;
        // Clear of the waves.
        return wet ? y - SURFACE >= 5 : y - SURFACE <= -2.4;
    };

/** The island with its village at the airstrip, and a sea to dive in. */
export const reefFor = (
    plan: FlightPlan,
    {
        sky,
        more = () => [],
    }: Readonly<{ sky?: Sky; more?: (finds: Finds) => Prop[] }> = {},
) =>
    islandFor(plan, {
        clear: true,
        sky,
        // Deep enough to dive.
        seabed: {
            height: (out, at) => Math.max(-22 + 2.5 * bumps(at), out * -0.85),
            color(high, at) {
                if (high < -16)
                    return bumps({ x: at.x * 1.7, y: at.y * 1.7 }) > 0.25
                        ? '#c65fb0'
                        : '#e8b56a';
                return high < -7 ? '#3f8f99' : '#7cc4a8';
            },
        },
        more(finds) {
            const { scatter, afloat, near, beside } = finds;
            const deep = (high: number, at: Point) =>
                high < -16 && near(at) < 30;
            return [
                // The village comes to the airstrip.
                ...['#ef4d3a', '#ffbf3f', '#6fd8c4', '#c65fb0'].map(
                    (color, i) => ({
                        parts: fan(color, i * 0.17),
                        at: Array.from({ length: 18 }, (_, n) => {
                            const side = n % 2 ? 1 : -1;
                            const back = ((n * 7 + i * 3) % 5) * 0.5;
                            return beside(
                                side * (8.6 + back),
                                112 + n * 3.6 + i * 0.9,
                                n % 2 ? 180 : 0,
                            );
                        }),
                    }),
                ),
                { parts: coral('#ff8fb0'), at: scatter(70, deep, 5) },
                { parts: coral('#ffbf3f'), at: scatter(60, deep, 5) },
                { parts: kelp, at: scatter(90, deep, 4) },
                { parts: wreckage, at: scatter(3, deep, 60) },
                { parts: whale, at: afloat(5, 40) },
                ...more(finds),
            ];
        },
    });
