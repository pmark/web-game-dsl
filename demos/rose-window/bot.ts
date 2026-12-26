import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Player } from '../../src/gamespec/trials';
import { BALL, LAMP, PLAIN, WIDTH, levels } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

type Entity = GameSnapshot['entities'][number];
const GLASS: ReadonlySet<string> = new Set([
    ...PLAIN,
    'ruby',
    'frost',
    'gold',
    'lens',
]);
const PRIZES = ['fallingLens', 'shard'];

const idle = (): Player => () => undefined;

/**
 * Stands where the light comes down. One that `aims` stands a little beside it,
 * so that the light leaves toward the glass. `misses` is how far off it is at
 * worst, as a person is.
 */
const watcher =
    ({ aims = false, misses = 0 } = {}) =>
    (): Player => {
        let before = new Map<number, Entity>();
        return (now) => {
            const lamp = now.entities.find(({ kind }) => kind === 'lamp');
            if (!lamp) return undefined;
            const { radius } = lamp;
            const falling = now.entities
                .filter(({ kind }) => kind === 'ball' || PRIZES.includes(kind))
                .flatMap(({ id, kind, at }) => {
                    const was = before.get(id)?.at ?? at;
                    const down = at.y - was.y;
                    if (down <= 0) return [];
                    const ticks = (LAMP.y - radius - at.y) / down;
                    const x = at.x + (at.x - was.x) * ticks;
                    // It comes back off the sides.
                    const most = WIDTH - BALL;
                    const inside =
                        x < BALL ? 2 * BALL - x : x > most ? 2 * most - x : x;
                    return [{ ball: kind === 'ball', ticks, x: inside }];
                })
                .filter(({ ticks }) => ticks > -3)
                .sort((a, b) => a.ticks - b.ticks);
            before = new Map(now.entities.map((one) => [one.id, one]));
            // A prize can wait, a light can't.
            const next =
                falling.find(({ ball, ticks }) => ball && ticks < 25) ??
                falling[0];
            if (!next) return { x: WIDTH / 2, y: LAMP.y };
            const off = misses * Math.sin(Math.floor(now.tick / 40) * 12.9898);
            if (!next.ball || !aims) return { x: next.x + off, y: LAMP.y };
            const glass = now.entities.filter(({ kind }) => GLASS.has(kind));
            if (glass.length === 0) return { x: next.x, y: LAMP.y };
            const low = glass.reduce((best, one) =>
                one.at.y > best.at.y ? one : best,
            );
            const turn = Math.atan2(
                low.at.x - next.x,
                LAMP.y - radius - low.at.y,
            );
            return {
                x: next.x - (radius + BALL) * Math.sin(turn),
                y: LAMP.y,
            };
        };
    };

/** Players of different skill, to test whether the levels are fair. */
export const players = {
    idle,
    greedy: watcher(),
    casual: watcher({ misses: 3.2 }),
    keeper: watcher({ aims: true }),
};
export const keeper = players.keeper;
