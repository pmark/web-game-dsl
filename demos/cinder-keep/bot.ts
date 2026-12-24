/** A player for tests and `?autoplay`. It also chooses upgrades and builds. */
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { chooseTarget } from '../tinderbox/bot.js';
import { PRICES } from './game.js';

/** Tinderbox's bot, which also keeps clear of the king and his coals. */
export function chooseMove(now: GameSnapshot, lean?: Point) {
    return chooseTarget(now, lean, ['king', 'coal']);
}

/** Builds on every pad first, then upgrades. */
export function chooseOrder({
    entities,
    counters,
}: GameSnapshot): Order | undefined {
    const pad = entities.find(({ kind }) => kind === 'pad');
    if (pad)
        return counters.gold >= PRICES.build
            ? { command: 'build', target: pad.id }
            : undefined;
    const totem = entities.find(({ kind }) => kind === 'totem');
    return totem && counters.gold >= PRICES.upgrade
        ? { command: 'upgrade', target: totem.id }
        : undefined;
}
