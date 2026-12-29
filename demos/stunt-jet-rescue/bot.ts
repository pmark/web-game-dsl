/** Players that test the game: `npm run trials -- stunt-jet-rescue`. */
import type { Player } from '../../src/gamespec/trials';
import { players as all, pilot } from '../stunt-jet/kit/players';
import { GIFT } from '../stunt-jet/kit/sea';
import { LEVELS, specOf } from './game';

export { ace } from '../stunt-jet/kit/players';
/** The seed picks the level. Whoever is past the reef has its gift, as on the page. */
export const specFor = (seed: number) => {
    const level = 1 + (seed % LEVELS);
    const spec = specOf(level);
    return {
        ...spec,
        counters: { ...spec.counters, [GIFT]: level > 2 ? 1 : 0 },
    };
};
/** The one that `npm run check:game` expects to win. */
export const thoughtful = 'ace';
export const players = {
    ...all,
    /** Flies well, and leaves everyone in the water. */
    passer: (): Player => pilot(/^turtle(Far)?$/, false),
};
