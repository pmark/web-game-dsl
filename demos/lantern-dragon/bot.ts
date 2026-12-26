import { createPilot } from '../../src/gamespec/pilot';
import type { Player } from '../../src/gamespec/trials';
import { HEIGHT, WIDTH, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

/** Never turns, so it only bounces around. */
const idle = (): Player => {
    const dragon = createPilot(pilot);
    return (now, order) => {
        dragon.steer(now, undefined, order);
        return undefined;
    };
};

const LAMPS = ['fire', 'wind', 'frost'];
const LINE = ['ember', 'gust', 'chill'];
const INK = ['blot', 'blotch'];

/** Goes for the nearest lantern or the gate. A `careful` one looks where it is going. */
const seeker =
    ({ careful = false } = {}) =>
    (): Player => {
        const dragon = createPilot(pilot);
        return (now, order) => {
            const head = now.entities.find(({ kind }) => kind === 'head');
            if (!head) return undefined;
            const { x, y } = head.at;
            const near = (kinds: readonly string[]) =>
                now.entities
                    .filter(({ kind }) => kinds.includes(kind))
                    .map((e) => ({
                        ...e,
                        gap: Math.hypot(e.at.x - x, e.at.y - y),
                    }))
                    .sort((a, b) => a.gap - b.gap);
            const [goal] = [
                ...near(['gate']),
                ...near([...LAMPS, ...(careful ? ['icicle'] : [])]),
            ];
            const to = goal?.at ?? { x: WIDTH / 2, y: HEIGHT / 2 };
            const straight = Math.atan2(to.y - y, to.x - x);
            if (!careful) {
                const stick = { x: Math.cos(straight), y: Math.sin(straight) };
                dragon.steer(now, stick, order);
                return undefined;
            }
            const own = near(LINE);
            const foes = near(INK);
            // Tries ways to turn, and looks a little ahead along each.
            const going = dragon.push();
            const heading = Math.atan2(going.y, going.x);
            let best = straight;
            let least = Number.POSITIVE_INFINITY;
            for (let i = -8; i <= 8; i++) {
                const way = heading + i * 0.35;
                const off = Math.atan2(
                    Math.sin(way - straight),
                    Math.cos(way - straight),
                );
                let cost = Math.abs(off);
                let turned = heading;
                let ax = x;
                let ay = y;
                for (let step = 1; step <= 30; step++) {
                    const left = Math.atan2(
                        Math.sin(way - turned),
                        Math.cos(way - turned),
                    );
                    turned += Math.max(-0.13, Math.min(0.13, left));
                    ax += Math.cos(turned) * 0.2;
                    ay += Math.sin(turned) * 0.2;
                    const soon = 1 + (30 - step) / 10;
                    if (ax < 1 || ay < 1 || ax > WIDTH - 1 || ay > HEIGHT - 1)
                        cost += 0.1 * soon;
                    for (const { at } of own)
                        if (Math.hypot(at.x - ax, at.y - ay) < 1.9)
                            cost += 0.5 * soon;
                    for (const { at, radius } of foes)
                        if (Math.hypot(at.x - ax, at.y - ay) < radius + 1.6)
                            cost += 0.5 * soon;
                }
                if (cost < least) [best, least] = [way, cost];
            }
            dragon.steer(now, { x: Math.cos(best), y: Math.sin(best) }, order);
            return undefined;
        };
    };

export const keeper = seeker({ careful: true });
export const players = { idle, greedy: seeker(), keeper };
