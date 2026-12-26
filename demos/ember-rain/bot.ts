import type { Player } from '../../src/gamespec/trials';
import { GIFTS, HEIGHT, LAUNCHER, ROCKET, WIDTH, levels } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

const fingerOf = (now: Parameters<Player>[0]) =>
    now.entities.find(({ kind }) => kind === 'finger')?.id ?? 0;
const FALLING = ['ember', 'shard', 'splitter'];
const WANTED: readonly string[] = [...FALLING, ...GIFTS];

/** Shoots somewhere, as often as it can. */
const masher = (): Player => (now, order) => {
    if (now.tick % 7) return undefined;
    order({ command: 'fire', target: fingerOf(now) });
    return {
        x: ((now.tick * 37) % (WIDTH * 10)) / 10,
        y: ((now.tick * 53) % (HEIGHT * 7)) / 10 + 3,
    };
};

/** Shoots at the lowest one, or with `leads` at where it is about to be, and only when no cloud waits there. */
const gunner = (leads: boolean) => (): Player => {
    const was = new Map<number, { x: number; y: number }>();
    let ready = 0;
    return (now, order, can) => {
        const target = fingerOf(now);
        const list = now.entities
            .filter(({ kind }) => WANTED.includes(kind))
            .map(({ id, at }) => {
                const old = was.get(id) ?? at;
                was.set(id, at);
                const goal = { ...at };
                // Where it is when the rocket gets there. Twice is close enough.
                for (let i = 0; leads && i < 2; i++) {
                    const far = Math.sqrt(
                        (goal.x - LAUNCHER.x) ** 2 + (goal.y - LAUNCHER.y) ** 2,
                    );
                    const ahead = far / ROCKET + 5;
                    goal.x = at.x + (at.x - old.x) * ahead;
                    goal.y = at.y + (at.y - old.y) * ahead;
                }
                return goal;
            })
            .sort((a, b) => b.y - a.y);
        if (now.tick < ready || !can({ command: 'fire', target }))
            return undefined;
        // Low enough to matter, and not yet somebody else's.
        const [next] = list.filter(
            ({ x, y }) =>
                y > 5 &&
                y < 24 &&
                !now.entities.some(
                    ({ kind, at }) =>
                        /cross|burst|flame|frost|steam/.test(kind) &&
                        (at.x - x) ** 2 + (at.y - y) ** 2 < 2.5,
                ),
        );
        if (!next) return undefined;
        ready = now.tick + 6;
        order({ command: 'fire', target });
        return next;
    };
};

export const keeper = gunner(true);
export const players = { idle, masher, late: gunner(false), keeper };
