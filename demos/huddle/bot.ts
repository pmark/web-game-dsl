/** Players that test the game: `npm run trials -- huddle`. */
import type { Player } from '../../src/gamespec/trials';
import { chaser, matchmaker, player } from './player';
import { LEVELS, pondFor } from './ponds';
import { rules } from './spec';

/** A few levels that have everything between them, for checks that play only a few. */
const TOUR = [1, 99, 96, 25, 54, 94, 70, 100, 46, 88];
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
