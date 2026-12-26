import { createPilot } from '../../src/gamespec/pilot';
import type { Point } from '../../src/gamespec/spec';
import { createTerrain } from '../../src/gamespec/terrain';
import type { Player } from '../../src/gamespec/trials';
import { HOME_X, WIDTH, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

/** Picks up to `most` fruit, tows them home and starts over. */
const picker =
    (most: number, reckless = false) =>
    (): Player => {
        const flight = createPilot(pilot);
        let ground: ReturnType<typeof createTerrain> | undefined;
        return (now, order) => {
            const at = (kind: string) =>
                now.entities.filter((entity) => entity.kind === kind);
            // Reads the hills from their circles, as a person sees them.
            ground ??= createTerrain([
                { x: 0, y: 30 },
                ...at('ground')
                    .map(({ at: { x, y } }) => ({ x, y: y - 0.9 }))
                    .sort((a, b) => a.x - b.x)
                    .filter(
                        ({ x }, i, all) => i === 0 || x > all[i - 1].x + 0.01,
                    ),
                { x: WIDTH, y: 30 },
            ]);
            const [ship] = at('ship');
            if (!ship) return undefined;
            const { x, y } = ship.at;
            const ripe = [...at('fruit'), ...at('windfall')].sort(
                (a, b) => Math.abs(a.at.x - x) - Math.abs(b.at.x - x),
            );
            const full = at('cargo').length >= most || ripe.length === 0;
            const goal: Point = full
                ? { x: HOME_X, y: ground.at(HOME_X) - 3 }
                : ripe[0].at;
            const away = goal.x - x;
            let to = goal.y - 0.3;
            if (!reckless && Math.abs(away) > 3) {
                // High enough for the hills just ahead.
                const way = Math.sign(away);
                to = Math.min(
                    ...[0, 2, 4, 6, 8, 10].map(
                        (far) => (ground?.at(x + way * far) ?? 0) - 5,
                    ),
                );
            }
            // Climbs before it goes on.
            const low = Math.max(0.1, 1 - Math.max(0, y - to) / 3);
            const stick = { x: (away / 5) * low, y: (to - y) / 3 };
            const long = Math.max(1, Math.sqrt(stick.x ** 2 + stick.y ** 2));
            flight.steer(now, { x: stick.x / long, y: stick.y / long }, order);
            return undefined;
        };
    };

export const keeper = picker(3);
export const players = {
    idle,
    reckless: picker(3, true),
    single: picker(1),
    keeper,
};
