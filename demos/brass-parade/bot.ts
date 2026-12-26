import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Player } from '../../src/gamespec/trials';
import { FLOOR, LINE, TOYS, WIDTH, levels } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

type Entity = GameSnapshot['entities'][number];
const isToy = ({ kind }: Entity) => (TOYS as readonly string[]).includes(kind);
const falls = ({ kind }: Entity) => kind === 'note' || kind === 'boom';

const idle = (): Player => () => undefined;

/** Stands under the band. One that is `careful` also steps out of the way of the music. */
const gunner =
    ({ careful = false } = {}) =>
    (): Player =>
    ({ entities }) => {
        const own = entities.find(({ kind }) => kind === 'cannon');
        if (!own) return undefined;
        const { x } = own.at;
        const nearest = (all: readonly Entity[]) =>
            all.reduce<Entity | undefined>(
                (best, one) =>
                    !best || Math.abs(one.at.x - x) < Math.abs(best.at.x - x)
                        ? one
                        : best,
                undefined,
            );
        const toys = entities.filter(isToy);
        const low = Math.max(...toys.map(({ at }) => at.y));
        // Those near the line first.
        const urgent = toys.filter(
            ({ at }) => low > LINE - 6 && at.y > low - 1,
        );
        const prize = entities.find(
            ({ kind, at }) =>
                kind === 'key' ||
                (kind.endsWith('Loose') && at.y > 18 && at.y < FLOOR),
        );
        const goal =
            prize && careful
                ? prize
                : nearest(urgent.length > 0 ? urgent : toys) ?? own;
        if (!careful) return { x: goal.at.x, y: FLOOR };
        const music = entities.filter(
            (one) => falls(one) && one.at.y > FLOOR - 9 && one.at.y < FLOOR + 1,
        );
        /** How bad it is to stand here, from the music that comes down on it. */
        const risk = (at: number) =>
            music.reduce((sum, { at: its, radius }) => {
                const clear = Math.abs(its.x - at) - radius - 0.9;
                return sum + (clear < 0.25 ? 12 - (FLOOR - its.y) : 0);
            }, 0);
        const spots = Array.from({ length: 21 }, (_, i) => x + (i - 10) * 0.5);
        const best = spots
            .filter((at) => at > 0.9 && at < WIDTH - 0.9)
            .map((at) => ({
                at,
                cost:
                    risk(at) * 3 +
                    Math.abs(at - goal.at.x) +
                    Math.abs(at - x) * 0.1,
            }))
            .reduce((a, b) => (b.cost < a.cost ? b : a));
        return { x: best.at, y: FLOOR };
    };

/** Players of different skill, to test whether the levels are fair. */
export const players = {
    idle,
    greedy: gunner(),
    keeper: gunner({ careful: true }),
};
export const keeper = players.keeper;
