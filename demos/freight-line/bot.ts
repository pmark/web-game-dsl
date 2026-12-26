import { createPilot } from '../../src/gamespec/pilot';
import type { Player } from '../../src/gamespec/trials';
import { FENCE, HEIGHT, WAGONS, WIDTH, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

const FOES: readonly string[] = ['engine', ...WAGONS, 'wasp', 'crow'];

/** Runs to below the lowest wagon. A `careful` one leads it, and keeps away from all that bites. */
const thrower =
    ({ careful = false } = {}) =>
    (): Player => {
        const squirrel = createPilot(pilot);
        const before = new Map<number, number>();
        return (now, order) => {
            const own = now.entities.find(({ kind }) => kind === 'squirrel');
            if (!own) return undefined;
            const foes = now.entities
                .filter(({ kind }) => FOES.includes(kind))
                .map((one) => {
                    const went = one.at.x - (before.get(one.id) ?? one.at.x);
                    before.set(one.id, one.at.x);
                    return { ...one, went };
                });
            const nuts = now.entities.find(({ kind }) => kind === 'nuts');
            const goal = foes
                .filter(({ at }) => at.y < own.at.y - 2)
                .sort(
                    (a, b) =>
                        Math.abs(a.at.x - own.at.x) -
                        a.at.y * 0.8 -
                        (Math.abs(b.at.x - own.at.x) - b.at.y * 0.8),
                )[0];
            const lead =
                goal && careful
                    ? (goal.went * (own.at.y - goal.at.y)) / 1.1
                    : 0;
            const aim =
                careful && nuts
                    ? nuts.at.x
                    : Math.max(
                          1,
                          Math.min(WIDTH - 1, (goal?.at.x ?? 10) + lead),
                      );
            let x = Math.max(-1, Math.min(1, (aim - own.at.x) / 1.5));
            let y = Math.max(-1, Math.min(1, (HEIGHT - 6 - own.at.y) / 2));
            if (careful)
                for (const { at, radius } of foes) {
                    const dx = own.at.x - at.x;
                    const dy = own.at.y - at.y;
                    const far = Math.hypot(dx, dy) || 1;
                    const gap = far - radius - own.radius;
                    if (gap > 3.2 || at.y < FENCE - 2) continue;
                    const push = 2.4 * (1 - gap / 3.2);
                    x += (dx / far) * push;
                    y += (dy / far) * push;
                }
            const long = Math.max(1, Math.hypot(x, y));
            squirrel.steer(now, { x: x / long, y: y / long }, order);
            return undefined;
        };
    };

/** Players of different skill, to test whether the levels are fair. */
export const players = {
    idle,
    greedy: thrower(),
    keeper: thrower({ careful: true }),
};
export const keeper = players.keeper;
