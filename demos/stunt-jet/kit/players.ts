/** Players that test a flight. */
import type { GameSnapshot } from '../../../src/gamespec/simulation';
import type { Point } from '../../../src/gamespec/spec';
import type { Player } from '../../../src/gamespec/trials';
import { AHEAD } from './plan';
import { GROUND, HEIGHT, HOME } from './rules';

/** Only a Big Leap gets higher than this. */
const SKY = 8;

/** Takes off, and then goes to where the next thing will be. `wants` says what is worth it. */
export function pilot(wants: RegExp, saves = true, leaps = false): Player {
    const seen = new Map<number, number>();
    let over: number | undefined;
    return ({ entities, tick, state, counters }) => {
        if (state === 'ready') return { x: HOME.x, y: 2 };
        if (state === 'landing') {
            // Slowly down, once the airstrip is there.
            if (entities.some(({ kind }) => kind === 'sink')) over ??= tick;
            return {
                x: HOME.x,
                y:
                    over === undefined
                        ? HOME.y
                        : Math.min(
                              GROUND + 1,
                              HOME.y + 2 + 0.13 * (tick - over),
                          ),
            };
        }
        // Over the nearest one who waits, until they are up.
        const jet =
            state?.startsWith('rescue') &&
            entities.find(({ kind }) => kind.startsWith('jet'))?.at;
        if (jet && saves) {
            const far = ({ at }: { at: Point }) =>
                Math.hypot(at.x - jet.x, at.y - jet.y);
            const [one] = entities
                .filter(({ kind }) => /^(person|knot)$/.test(kind))
                .sort((a, b) => far(a) - far(b));
            return one?.at ?? jet;
        }
        // Dives under a prize in the sky, and comes up from there at full speed.
        const high = entities.find(
            ({ id, kind, at }) =>
                leaps &&
                counters.whaleTail > 0 &&
                kind === 'chickFar' &&
                at.y < SKY &&
                AHEAD - (tick - (seen.get(id) ?? tick)) < 75,
        );
        for (const { id, kind } of entities)
            if (kind.endsWith('Far') && !seen.has(id)) seen.set(id, tick);
        if (high) {
            const due = AHEAD - (tick - (seen.get(high.id) ?? tick));
            return { x: high.at.x, y: due > 38 ? HOME.y + 9 : 2 };
        }
        const next = entities
            .filter(({ kind, at }) => wants.test(kind) && at.y >= SKY)
            .map(({ id, kind, at }) => {
                if (!seen.has(id)) seen.set(id, tick);
                const age = tick - (seen.get(id) ?? tick);
                return { at, due: kind.endsWith('Far') ? AHEAD - age : 0 };
            })
            .filter(({ due }) => due > -3)
            .sort((a, b) => a.due - b.due)[0];
        return next?.at ?? HOME;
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
export const ace = (): Player =>
    pilot(/^(hoop|star|turtle|stray)(Far)?$/, true, true);
/** Players that every flight is tested with. Only `slow` and `ace` should win. */
export const players = {
    idle: (): Player => () => undefined,
    circler:
        (): Player =>
        ({ tick }) => ({
            x: HOME.x + 4 * Math.cos(tick / 25),
            y: HEIGHT / 2 + 9 * Math.sin(tick / 25),
        }),
    slow: (): Player => small(() => pilot(/^(hoop|turtle)(Far)?$/)),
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
