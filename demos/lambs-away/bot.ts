import { createPilot } from '../../src/gamespec/pilot';
import type { Player } from '../../src/gamespec/trials';
import { levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

/** Chases the nearest raider. A `careful` one lines up first and saves falling lambs. */
const hunter =
    ({ careful = false } = {}) =>
    (): Player => {
        const flight = createPilot(pilot);
        return (now, order) => {
            const all = (...kinds: string[]) =>
                now.entities.filter(({ kind }) => kinds.includes(kind));
            const [ship] = all('ship');
            if (!ship) return undefined;
            const { x, y } = ship.at;
            const gap = (one: { at: { x: number; y: number } }) =>
                Math.hypot(one.at.x - x, one.at.y - y);
            const nearest = (list: ReturnType<typeof all>) =>
                [...list].sort((a, b) => gap(a) - gap(b))[0];
            const fly = (dx: number, dy: number) => {
                const long = Math.max(1, Math.hypot(dx, dy));
                flight.steer(now, { x: dx / long, y: dy / long }, order);
                return undefined;
            };
            if (careful) {
                const falling = nearest(
                    all('lamb').filter(
                        (lamb) => lamb.at.y < 28 && gap(lamb) < 16,
                    ),
                );
                if (falling)
                    return fly(
                        (falling.at.x - x) / 2,
                        (falling.at.y + 1.5 - y) / 2,
                    );
            }
            const prey = nearest(all('ram')) ?? nearest(all('laden'));
            const close = prey && gap(prey) < 30 ? prey : undefined;
            const target = close ?? nearest(all('laden', 'saucer', 'ram'));
            if (!target)
                return careful && all('towed').length
                    ? fly(0, 1)
                    : fly(0, (24 - y) / 4);
            const dx = target.at.x - x;
            const dy = target.at.y - y;
            if (!careful) return fly(dx / 4, dy / 2);
            // Level with it, some way off, and nose toward it.
            const side = Math.sign(dx) || 1;
            const far = Math.abs(dx);
            // Backing away from a ram would turn its back on it.
            const near = target.kind === 'ram' ? 0 : 7;
            return fly(
                far > 13 ? side : far < near ? -side : side * 0.12,
                dy / 2.5,
            );
        };
    };

export const keeper = hunter({ careful: true });
export const players = { idle, reckless: hunter(), keeper };
