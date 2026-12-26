import { createPilot } from '../../src/gamespec/pilot';
import type { Player } from '../../src/gamespec/trials';
import { levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

const ICE = ['berg', 'nest', 'floe', 'chip'];

/**
 * Sails at the nearest ice, since it only shoots ahead. A `careful` one turns away
 * in time, comes back for another run, and fetches seals.
 */
const sailor =
    ({ careful = false } = {}) =>
    (): Player => {
        const ship = createPilot(pilot);
        /** Whether it makes room for another run at the ice. */
        let leaves = false;
        return (now, order) => {
            const own = now.entities.find(({ kind }) => kind === 'ship');
            if (!own) return undefined;
            const seen = now.entities.map(({ kind, at, radius }) => {
                const x = at.x - own.at.x;
                const y = at.y - own.at.y;
                const far = Math.hypot(x, y) || 1;
                return { kind, x: x / far, y: y / far, gap: far - radius - 1 };
            });
            const nearest = (kinds: readonly string[]) =>
                seen
                    .filter(({ kind }) => kinds.includes(kind))
                    .sort((a, b) => a.gap - b.gap)[0];
            const seal = careful ? nearest(['seal']) : undefined;
            const goal = seal ?? nearest([...ICE, 'whaler']);
            let x = 0;
            let y = 0;
            // Full speed there, and to a stop at a good distance to shoot from.
            if (goal) {
                if (goal.gap < 3.2) leaves = true;
                if (goal.gap > 6.5) leaves = false;
                // Slowly at it, which leaves time to shoot, and fast away.
                const near = goal.gap < 10 ? 0.35 : 1;
                const pull = seal || !careful ? 1 : leaves ? -1 : near;
                x = goal.x * pull;
                y = goal.y * pull;
            }
            if (careful)
                for (const { kind, x: dx, y: dy, gap } of seen) {
                    const room =
                        kind === 'eye'
                            ? 6
                            : ICE.includes(kind) || kind === 'whaler'
                              ? 4.5
                              : kind === 'harpoon'
                                  ? 3
                                  : 0;
                    if (room === 0 || gap >= room) continue;
                    const push = 2.2 * (1 - gap / room);
                    x -= dx * push;
                    y -= dy * push;
                }
            const long = Math.max(1, Math.hypot(x, y));
            ship.steer(now, { x: x / long, y: y / long }, order);
            return undefined;
        };
    };

export const keeper = sailor({ careful: true });
export const players = { idle, reckless: sailor(), keeper };
