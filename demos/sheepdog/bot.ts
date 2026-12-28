/** Players for `npm run trials -- sheepdog`, the tests and `?autoplay`. */
import { randomFrom } from '../../src/gamespec/random';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { sheepdog } from './spec';

/**
 * The same field, with the flock standing a little differently. In each level
 * the wolves come 7% sooner than in the one before.
 */
export function specFor(seed: number, level = 1): GameSpec {
    const random = randomFrom(seed, 'flock');
    return {
        ...sheepdog,
        spawns: sheepdog.spawns.map((spawn) => {
            const { kind, tick, at } = spawn;
            if (kind === 'wolf')
                return {
                    ...spawn,
                    tick: Math.round(tick * 0.93 ** (level - 1)),
                };
            if (kind !== 'sheep') return spawn;
            const x = Math.max(1, at.x + random.next() * 2 - 1);
            return { ...spawn, at: { x, y: at.y + random.next() * 2 - 1 } };
        }),
    };
}

const GATE = { x: 9, y: 6 };
const PEN = { x: 9, y: 1.5 };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const of = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted);

/** Runs at the nearest sheep, which only scatters them. */
const chaser = (): Player => (now) => {
    const [dog] = of(now, 'dog');
    const [nearest] = of(now, 'sheep').sort(
        (a, b) => gap(a.at, dog.at) - gap(b.at, dog.at),
    );
    return nearest?.at;
};

/** Gets behind a few sheep at a time, and `guards` them from wolves. */
export const herder =
    (guards = true): Player =>
    (now, order, can) => {
        const [dog] = of(now, 'dog');
        const sheep = of(now, 'sheep');
        if (sheep.length === 0) return undefined;
        if (guards) {
            const threat = of(now, 'wolf')
                .map((wolf) => ({
                    at: wolf.at,
                    near: Math.min(...sheep.map(({ at }) => gap(at, wolf.at))),
                }))
                .filter(({ near }) => near < 6)
                .sort((a, b) => a.near - b.near)[0];
            if (threat) {
                const bark = { command: 'bark', target: dog.id };
                if (
                    threat.near < 2 &&
                    gap(threat.at, dog.at) < 9 &&
                    gap(threat.at, dog.at) > 3 &&
                    can(bark)
                )
                    order(bark);
                return threat.at;
            }
        }
        // The sheep nearest to the gate goes first, with whoever is near it.
        const [lead] = [...sheep].sort(
            (a, b) => gap(a.at, GATE) - gap(b.at, GATE),
        );
        const group = sheep.filter(({ at }) => gap(at, lead.at) < 3.5);
        const mid = {
            x: group.reduce((sum, { at }) => sum + at.x, 0) / group.length,
            y: group.reduce((sum, { at }) => sum + at.y, 0) / group.length,
        };
        const inside = mid.y < 7 && Math.abs(mid.x - 9) < 3;
        const goal = inside ? PEN : GATE;
        const [last] = [...group].sort(
            (a, b) => gap(b.at, goal) - gap(a.at, goal),
        );
        const from = gap(last.at, mid) > 2 ? last.at : mid;
        const far = Math.max(0.01, gap(from, goal));
        const behind = {
            x: from.x + ((from.x - goal.x) / far) * 2.6,
            y: from.y + ((from.y - goal.y) / far) * 2.6,
        };
        // Around them, not through them.
        const x = dog.at.x - from.x;
        const y = dog.at.y - from.y;
        const ahead = (x * (goal.x - from.x) + y * (goal.y - from.y)) / far;
        if (ahead > -1 && Math.hypot(x, y) < 7) {
            const side =
                x * (goal.y - from.y) - y * (goal.x - from.x) > 0 ? 1 : -1;
            return {
                x:
                    from.x +
                    (side * 4 * (goal.y - from.y)) / far -
                    ((goal.x - from.x) / far) * 2,
                y:
                    from.y -
                    (side * 4 * (goal.x - from.x)) / far -
                    ((goal.y - from.y) / far) * 2,
            };
        }
        return behind;
    };

export const players = {
    idle: (): Player => () => undefined,
    chaser,
    herder: () => herder(false),
    guard: () => herder(),
};
