/** Players that test the game: `npm run trials -- stunt-jet`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { SPEED } from './course';
import { HEIGHT, WIDTH, flightOf, specFor as rules } from './spec';

/** The seed picks the level, because a level is the same each time. */
export const specFor = (seed: number) => rules(1 + (seed % 3));

const MIDDLE = { x: WIDTH / 2, y: HEIGHT / 2 };

/** Goes where the next thing will be. `wants` says what is worth it. */
function pilot(wants: RegExp): Player {
    const seen = new Map<number, number>();
    return ({ entities, tick }) => {
        const next = entities
            .filter(({ kind }) => wants.test(kind) && !/Gone|Won/.test(kind))
            .map(({ id, kind, at }) => {
                const thing = flightOf[kind];
                if (!seen.has(id)) seen.set(id, tick);
                const age = tick - (seen.get(id) ?? tick);
                const waits = Math.max(0, (thing.ahead ?? 0) - age);
                const crosses =
                    thing.view === 'side'
                        ? (at.x - MIDDLE.x) / SPEED
                        : thing.view === 'above'
                          ? (MIDDLE.y - at.y) / SPEED
                          : 0;
                return { at, view: thing.view, due: waits + crosses };
            })
            .filter(({ due }) => due > -3)
            .sort((a, b) => a.due - b.due)[0];
        if (!next) return MIDDLE;
        return {
            x: next.view === 'side' ? MIDDLE.x : next.at.x,
            y: next.view === 'above' ? MIDDLE.y : next.at.y,
        };
    };
}

/** The same, but seeing everything half a second late and only now and then, as a small child does. */
const small = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    let to: Point | undefined = MIDDLE;
    return (now, order, can) => {
        seen.push(now);
        const old = seen.length > 15 ? (seen.shift() as GameSnapshot) : now;
        const next = play(old, order, can);
        if (now.tick % 20 === 0) to = next;
        return to;
    };
};

export const ace = (): Player => pilot(/hoop|star|balloon/);
export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: MIDDLE.x + 7 * Math.cos(tick / 25),
            y: MIDDLE.y + 9 * Math.sin(tick / 25),
        }),
    slow: (): Player => small(() => pilot(/hoop/)),
    ace,
};
