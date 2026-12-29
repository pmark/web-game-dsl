/** Players that test the game: `npm run trials -- honey-hurry`. */
import type { Player } from '../../src/gamespec/trials';
import { grow } from './later';
import { LEVELS, meadowFor } from './meadows';
import { gather, human, keeper } from './player';

/** Level 1 for the seed 1, and then levels all over the hundred. */
export const specFor = (seed: number) =>
    grow(meadowFor(1 + (((seed - 1) * 13) % LEVELS)));

export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: 12 + 8 * Math.cos(tick / 40),
            y: 12 + 8 * Math.sin(tick / 40),
        }),
    one: (): Player => gather(1),
    three: (): Player => gather(3),
    six: (): Player => gather(6),
    ten: (): Player => gather(10),
    greedy: (): Player => gather(30),
    keeper,
    slow: (): Player => human(keeper),
};
