import type { Player } from '../../src/gamespec/trials';
import { levels, pace } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

/** Jumps on a beat, whatever is ahead. */
const masher = (): Player => (now, order) => {
    const buggy = now.entities.find(({ kind }) => kind === 'buggy');
    if (buggy && now.tick % 45 === 0)
        order({ command: 'jump', target: buggy.id });
    return undefined;
};

/** Jumps when trouble is `ticks` away. */
export const driver = (ticks: number) => (): Player => {
    let was = 0;
    return (now, order) => {
        const buggy = now.entities.find(({ kind }) => kind === 'buggy');
        if (!buggy) return undefined;
        const { x } = buggy.at;
        const speed = x - was || pace(1);
        was = x;
        const next = now.entities
            .filter(
                ({ kind, at }) =>
                    (kind === 'pit' || kind === 'boulder') && at.x > x,
            )
            .sort((a, b) => a.at.x - b.at.x)[0];
        if (next && (next.at.x - x) / speed < ticks)
            order({ command: 'jump', target: buggy.id });
        return undefined;
    };
};

export const keeper = driver(22);
export const players = { idle, masher, late: driver(9), keeper };
