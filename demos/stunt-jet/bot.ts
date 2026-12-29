/** Players that test the game: `npm run trials -- stunt-jet`. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { SPEED } from './course';
import { AHEAD, GROUND, HEIGHT, HOME, specFor as rules } from './spec';

/** The seed picks the level, because a level is the same each time. */
export const specFor = (seed: number) => rules(1 + (seed % 3));

/** Takes off, and then goes as high as the next thing that will reach it. `wants` says what is worth it. */
function pilot(wants: RegExp): Player {
    const seen = new Map<number, number>();
    let over: number | undefined;
    return ({ entities, tick, state }) => {
        if (state === 'ready') return { x: HOME.x, y: 2 };
        if (state === 'landing') {
            // Slowly down, once the airstrip is there.
            if (entities.some(({ kind }) => kind === 'sink')) over ??= tick;
            return {
                x: HOME.x,
                y:
                    over === undefined
                        ? HOME.y
                        : Math.min(GROUND + 1, 16 + 0.13 * (tick - over)),
            };
        }
        const next = entities
            .filter(({ kind }) => wants.test(kind))
            .map(({ id, kind, at }) => {
                if (!seen.has(id)) seen.set(id, tick);
                const age = tick - (seen.get(id) ?? tick);
                const waits = kind.endsWith('Far') ? AHEAD - age : 0;
                return { at, due: waits + (at.x - HOME.x) / SPEED };
            })
            .filter(({ due }) => due > -3)
            .sort((a, b) => a.due - b.due)[0];
        return next ? { x: HOME.x, y: next.at.y } : HOME;
    };
}

/** The same, but seeing everything half a second late and only now and then, as a small child does. */
const small = (make: () => Player): Player => {
    const play = make();
    const seen: GameSnapshot[] = [];
    let to: Point | undefined = HOME;
    return (now, order, can) => {
        seen.push(now);
        const old = seen.length > 15 ? (seen.shift() as GameSnapshot) : now;
        const next = play(old, order, can);
        if (now.tick % 20 === 0 || now.state === 'landing') to = next;
        return to;
    };
};

/** Hoops first, then what else is on the way. */
export const ace = (): Player => pilot(/^(hoop|star)(Far)?$/);
export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: HOME.x + 4 * Math.cos(tick / 25),
            y: HEIGHT / 2 + 9 * Math.sin(tick / 25),
        }),
    slow: (): Player => small(() => pilot(/^hoop(Far)?$/)),
    /** As good as the best, but pushes the stick all the way down to land. */
    slam: (): Player => {
        const play = ace();
        return (now, order, can) =>
            now.state === 'landing'
                ? { x: HOME.x, y: HEIGHT }
                : play(now, order, can);
    },
    ace,
};
