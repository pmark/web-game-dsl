import { createPilot } from '../../src/gamespec/pilot';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Player } from '../../src/gamespec/trials';
import { CELL, GLOW, SPIDERS, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

const idle = (): Player => () => undefined;

type Cell = Readonly<{ x: number; y: number }>;
type Entity = GameSnapshot['entities'][number];
const WAYS = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
];
const cellOf = ({ at }: Entity): Cell => ({
    x: Math.floor(at.x / CELL),
    y: Math.floor(at.y / CELL),
});
const name = ({ x, y }: Cell) => `${x},${y}`;
/** Cells that the moth flies while a spider walks one, and a little to spare. */
const PACE = 1.15;

/**
 * Flies the shortest way to pollen. A `careful` one only goes where it can be
 * before any spider, and to a lamp when one is close behind.
 */
const gatherer =
    ({ careful = false } = {}) =>
    (): Player => {
        const moth = createPilot(pilot);
        let hedges: Set<string> | undefined;
        let score = 0;
        let since = 0;
        return (now, order) => {
            const own = now.entities.find(({ kind }) => kind === 'moth');
            if (!own) return undefined;
            if (now.counters.score !== score || now.tick < since)
                since = now.tick;
            score = now.counters.score;
            // It dares more the longer it finds nothing.
            const dares = Math.min(20, Math.max(0, now.tick - since - 150) / 60);
            hedges ??= new Set(
                now.entities
                    .filter(({ kind }) => kind === 'hedge')
                    .map((hedge) => name(cellOf(hedge))),
            );
            const blocked = hedges;
            /** How many steps every cell is from the nearest of these, and the first step there. */
            const walk = (
                from: readonly Cell[],
                goes = (_cell: Cell, _far: number) => true,
            ) => {
                const seen = new Map<string, { far: number; way?: Cell }>(
                    from.map((cell) => [name(cell), { far: 0 }]),
                );
                const queue = [...from];
                for (const cell of queue) {
                    const { far = 0, way } = seen.get(name(cell)) ?? {};
                    for (const step of WAYS) {
                        const next = { x: cell.x + step.x, y: cell.y + step.y };
                        const key = name(next);
                        if (blocked.has(key) || seen.has(key)) continue;
                        if (!goes(next, far + 1)) continue;
                        seen.set(key, { far: far + 1, way: way ?? step });
                        queue.push(next);
                    }
                }
                return seen;
            };
            const spiders = now.entities.filter(({ kind }) =>
                SPIDERS.some((name) => name === kind),
            );
            const weak = spiders.filter(({ statuses }) =>
                statuses?.includes('dazzled'),
            );
            const danger = walk(
                spiders.filter((e) => !weak.includes(e)).map(cellOf),
            );
            const threat = (cell: Cell) => danger.get(name(cell))?.far ?? 99;
            const glows = now.entities.filter(({ kind }) => kind === 'glow');
            const inLight = ({ x, y }: Cell) =>
                glows.some(
                    ({ at }) =>
                        Math.hypot(
                            at.x - (x + 0.5) * CELL,
                            at.y - (y + 0.5) * CELL,
                        ) <
                        GLOW - 1,
                );
            // A bite is followed by two safe seconds, to slip past.
            const safe = own.statuses?.includes('bitten');
            const here = cellOf(own);
            const chased = threat(here) < 5;
            const reach = walk(
                [here],
                (cell, far) =>
                    !careful ||
                    safe ||
                    inLight(cell) ||
                    threat(cell) * PACE + dares > far + 1,
            );
            const wanted = now.entities.filter(
                (e) =>
                    e.kind === 'pollen' ||
                    e.kind === 'bloom' ||
                    (careful && chased && e.kind === 'lamp') ||
                    (careful && weak.includes(e)),
            );
            const [goal] = wanted
                .flatMap((e) => reach.get(name(cellOf(e))) ?? [])
                .filter(({ way }) => way)
                .sort((a, b) => a.far - b.far);
            // With nothing safe to reach, it goes where it has most time.
            const [refuge] = [...reach]
                .map(([key, { far, way }]) => {
                    const [x, y] = key.split(',').map(Number);
                    return { way, room: threat({ x, y }) * PACE - far };
                })
                .sort((a, b) => b.room - a.room);
            moth.steer(now, (goal ?? refuge)?.way, order);
            return undefined;
        };
    };

export const keeper = gatherer({ careful: true });
export const players = { idle, greedy: gatherer(), keeper };
