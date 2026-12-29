/** Says how hard a meadow is, by having a player with a person's hands try it a few times. */
import type { Judged } from '../../src/gamespec/levelMaker';
import { playOut } from '../../src/gamespec/trials';
import { type LaterMeadow, grow } from './later';
import { human, keeper } from './player';

const TRIES = 6;

/** How easy a meadow is, from 0 to 1, or nothing if nobody won it. */
export function judge(meadow: LaterMeadow): Judged | undefined {
    const spec = grow(meadow);
    let ease = 0;
    let won = playOut(spec, keeper()).result === 'won';
    for (let seed = 1; seed <= TRIES; seed++) {
        const { result, ticks, end } = playOut(spec, human(keeper, seed, 1.2));
        won ||= result === 'won';
        ease +=
            result === 'won'
                ? 0.5 + 0.5 * (1 - ticks / meadow.lasts)
                : 0.5 * Math.min(1, end.counters.honey / meadow.goal);
    }
    return won ? { ease: ease / TRIES } : undefined;
}
