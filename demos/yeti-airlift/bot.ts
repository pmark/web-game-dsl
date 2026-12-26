import { createPilot } from '../../src/gamespec/pilot';
import type { Point } from '../../src/gamespec/spec';
import { createTerrain } from '../../src/gamespec/terrain';
import type { Player } from '../../src/gamespec/trials';
import { HOME_X, SEATS, WIDTH, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

/** Lands by hikers, blows the snow off frozen ones and takes up to `most` home. */
const ferry =
    (most: number, { reckless = false } = {}) =>
    (): Player => {
        const flight = createPilot(pilot);
        let ground: ReturnType<typeof createTerrain> | undefined;
        return (now, order) => {
            const at = (...kinds: string[]) =>
                now.entities.filter(({ kind }) => kinds.includes(kind));
            // Reads the hills from their circles, as a person sees them.
            ground ??= createTerrain([
                { x: 0, y: 34 },
                ...at('ground')
                    .map(({ at: { x, y } }) => ({ x, y: y - 0.9 }))
                    .sort((a, b) => a.x - b.x)
                    .filter(
                        ({ x }, i, all) => i === 0 || x > all[i - 1].x + 0.01,
                    ),
                { x: WIDTH, y: 34 },
            ]);
            const [copter] = at('copter');
            if (!copter) return undefined;
            const { x, y } = copter.at;
            const out = at('waiting', 'walker', 'snowman').sort(
                (a, b) => Math.abs(a.at.x - x) - Math.abs(b.at.x - x),
            );
            const full = at('rider').length >= most || out.length === 0;
            const next = out[0];
            const frozen = !full && next.kind === 'snowman';
            const goal: Point = full
                ? { x: HOME_X, y: ground.at(HOME_X) - 1.5 }
                : {
                      x: next.at.x,
                      y: ground.at(next.at.x) - (frozen ? 5 : 1.1),
                  };
            const away = goal.x - x;
            let to = goal.y;
            if (!reckless && Math.abs(away) > 2.5) {
                // High enough for the hills just ahead.
                const way = Math.sign(away);
                to = Math.min(
                    ...[0, 2, 4, 6, 8, 10].map(
                        (far) => (ground?.at(x + way * far) ?? 0) - 7,
                    ),
                );
            }
            // Climbs before it goes on, and comes down gently.
            const low = Math.max(0.1, 1 - Math.max(0, y - to) / 3);
            const down = reckless ? 1 : 0.5;
            const stick = {
                x: (away / 6) * low,
                y: Math.min(down, (to - y) / 4),
            };
            const long = Math.max(1, Math.sqrt(stick.x ** 2 + stick.y ** 2));
            flight.steer(now, { x: stick.x / long, y: stick.y / long }, order);
            return undefined;
        };
    };

export const keeper = ferry(SEATS);
export const players = {
    idle,
    reckless: ferry(SEATS, { reckless: true }),
    single: ferry(1),
    keeper,
};
