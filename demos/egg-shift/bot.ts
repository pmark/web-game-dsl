import type { Player } from '../../src/gamespec/trials';
import { GROUND_Y, NEST_Y, levels } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

/** Follows the lowest egg, whatever it is. */
const grabber = (): Player => (now) => {
    const [lowest] = now.entities
        .filter(
            ({ kind, at }) =>
                ['egg', 'gold', 'hot', 'cold'].includes(kind) &&
                at.y < GROUND_Y - 1.5,
        )
        .sort((a, b) => b.at.y - a.at.y);
    return lowest && { x: lowest.at.x, y: NEST_Y };
};

const PACE: Readonly<Record<string, number>> = { hot: 1.25, gold: 0.8 };
const due = ({ kind, at }: { kind: string; at: { y: number } }) =>
    (NEST_Y - at.y) / (PACE[kind] ?? 1);

/** Goes for the dear egg that lands first, but from the side that a cold one isn't on. */
export const keeper = (): Player => (now) => {
    const nest = now.entities.find(({ kind }) => kind === 'nest');
    if (!nest) return undefined;
    const warm = nest.statuses?.includes('warm');
    const falling = now.entities.filter(({ at }) => at.y < NEST_Y + 2);
    const [first] = falling
        .filter(({ kind }) => ['egg', 'gold', 'hot'].includes(kind))
        // A hot one falls faster, so it can land first from higher up.
        .sort((a, b) => due(a) - due(b));
    const cold = falling.filter(
        ({ kind, at }) => kind === 'cold' && !warm && at.y > NEST_Y - 5,
    );
    const goal = first?.at.x ?? nest.at.x;
    // The nest is wide, so there are several places to catch an egg from.
    const [best] = [0, -0.6, 0.6, -1.2, 1.2, -1.7, 1.7, -2.6, 2.6]
        .filter((off) => !first || Math.abs(off) < 2 || first.at.y < NEST_Y - 6)
        .map((off) => goal + off)
        .map((x) => ({
            x,
            clash: cold.filter(({ at }) => Math.abs(at.x - x) < 2.2).length,
            off: Math.abs(x - goal),
        }))
        .sort((a, b) => a.clash - b.clash || a.off - b.off);
    return { x: best.x, y: NEST_Y };
};

export const players = { idle, grabber, keeper };
