/** Players that test the game: `npm run trials -- stunt-jet-rescue`. */
import type { Player } from '../../src/gamespec/trials';
import { players as all, pilot } from '../stunt-jet/kit/players';
import { specFor as rules } from './spec';

export { ace } from '../stunt-jet/kit/players';
/** The seed picks the level, because a level is the same each time. */
export const specFor = (seed: number) => rules(1 + (seed % 3));
/** The one that `npm run check:game` expects to win. */
export const thoughtful = 'ace';
export const players = {
    ...all,
    /** Flies well, and leaves everyone in the water. */
    hoops: (): Player => pilot(/^hoop(Far)?$/, false),
};
