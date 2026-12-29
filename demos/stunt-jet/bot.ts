/** Players that test the game: `npm run trials -- stunt-jet`. */
import { specFor as rules } from './spec';

export { ace, players } from './kit/players';
/** The seed picks the level, because a level is the same each time. */
export const specFor = (seed: number) => rules(1 + (seed % 3));
