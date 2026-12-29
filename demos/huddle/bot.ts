/** Players that test the game: `npm run trials -- huddle`. */
import type { Player } from '../../src/gamespec/trials';
import { chaser, matchmaker, player } from './player';
import { LEVELS, pondFor } from './ponds';
import { rules } from './spec';

/**
 * For checks that play only a few: levels that have every thing between them, most of them
 * from the last thirty, because careless shoving still gets by before that.
 */
const TOUR = [1, 78, 97, 71, 100, 91, 54, 75, 94, 25];
/** Then all over the hundred. */
export const specFor = (seed: number) =>
    rules(pondFor(TOUR[seed - 1] ?? 1 + ((seed * 37) % LEVELS)));

export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: 9 + 6 * Math.cos(tick / 25),
            y: 13 + 9 * Math.sin(tick / 25),
        }),
    chaser,
    late: (seed = 1): Player => player({ skill: 'slow', seed }),
    matchmaker,
};
