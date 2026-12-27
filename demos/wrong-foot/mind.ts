/** The machine that learns how you move. It decides where the light goes. */
import { createForesight } from '../../src/gamespec/foresight';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { HEIGHT, MOST_FLAIR, SURE, WIDTH, pilot } from './spec';

/** How far ahead it guesses: 0.8 seconds. */
export const AHEAD = 24;
/** Off by less than this part of the farthest you get, it read you right. */
const RIGHT = 0.35;
/** Off by more than this, it fell for a feint. */
const WRONG = 0.7;
/** How long it stares at where you should have been. */
const STARES = 36;

/**
 * Makes one for a whole game. It learns from the first step to the last, and
 * keeps what it learned from level to level.
 */
export function createMind(): Player {
    const foresight = createForesight({
        kind: 'hero',
        ahead: AHEAD,
        reach: AHEAD * pilot.top,
        fears: ['waltzer', 'puppet', 'doorman', 'candle'],
        likes: ['guest'],
    });
    let stares: { at: Point; left: number } | undefined;
    return (now, order) => {
        if (now.tick === 0) stares = undefined;
        const seen = foresight.watch(now, { width: WIDTH, height: HEIGHT });
        const light = now.entities.find(({ kind }) => kind === 'light');
        if (!seen || !light) return undefined;
        const { read, flair } = now.counters;
        const say = (command: string) => order({ command, target: light.id });
        if (stares) {
            stares.left--;
            const { at, left } = stares;
            if (left <= 0) stares = undefined;
            return at;
        }
        const { was, off } = seen;
        if (was === undefined || off === undefined) return seen.at;
        if (light.statuses?.includes('sure')) {
            if (off < WRONG) return seen.at;
            stares = { at: was, left: STARES };
            say(flair < MOST_FLAIR ? 'fooled' : 'fooledAgain');
            return was;
        }
        if (read >= SURE) say('certain');
        else if (off < RIGHT) say('warmer');
        else if (read > 0) say('colder');
        return seen.at;
    };
}
