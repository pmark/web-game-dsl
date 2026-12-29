/** Players that test the game: `npm run trials -- chain-reaction`. */
import { LEVELS, seaAt } from './levels';
import { rules } from './spec';

export { players } from './players';

/**
 * For checks that play only a few: levels that have every thing between them, most of
 * them from the second half, where waiting for the right moment matters most.
 */
const TOUR = [8, 80, 100, 67, 90, 96, 84, 63, 99, 59];
/** Then all over the hundred. */
export const specFor = (seed: number) =>
    rules(seaAt(TOUR[seed - 1] ?? 1 + ((seed * 37) % LEVELS)));
