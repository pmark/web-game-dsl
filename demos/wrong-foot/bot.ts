import { createPilot } from '../../src/gamespec/pilot';
import type { Point } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { createMind } from './mind';
import { HEIGHT, WIDTH, levels, pilot } from './spec';

export const specFor = (seed: number) =>
    levels.spec({ level: 1, seed, carried: {} });

/** How much room each kind should have, from its middle. */
const ROOM: Readonly<Record<string, number>> = {
    waltzer: 4.2,
    puppet: 4.8,
    winder: 4,
    musicbox: 4,
    doorman: 4.5,
    note: 2.8,
    candle: 2.2,
    flame: 3,
};
const WAYS = Array.from({ length: 16 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 8),
    y: Math.sin((i * Math.PI) / 8),
}));

/** Walks round and round, and never looks. */
const circler = (): Player => {
    const steps = createPilot(pilot);
    return (now, order) => {
        const turn = now.tick / 25;
        const stick = { x: Math.cos(turn), y: Math.sin(turn) };
        steps.steer(now, stick, order);
        return undefined;
    };
};

/**
 * Keeps away from machines and fetches guests, and turns so often that it fools the
 * mind without trying to. One that `aims` uses its second thumb too.
 */
const dancer =
    ({ aims = false } = {}) =>
    (): Player => {
        const steps = createPilot(pilot);
        let going: Point = { x: 0, y: 0 };
        return (now, order) => {
            const { entities } = now;
            const hero = entities.find(({ kind }) => kind === 'hero');
            if (!hero) return undefined;
            const seen = entities.map(({ kind, at }) => {
                const x = at.x - hero.at.x;
                const y = at.y - hero.at.y;
                return { kind, x, y, far: Math.hypot(x, y) || 0.01 };
            });
            const nearest = (...kinds: string[]) =>
                seen
                    .filter(({ kind }) => kinds.includes(kind))
                    .sort((a, b) => a.far - b.far)[0];
            const guest = nearest('guest');
            const target = nearest('waltzer', 'puppet', 'winder', 'musicbox');
            /** How good it is to go some way for a third of a second. */
            const worth = (way: Point) => {
                const x = way.x * 2.7;
                const y = way.y * 2.7;
                let sum = 0.3 * (way.x * going.x + way.y * going.y);
                for (const { kind, ...it } of seen) {
                    const room = ROOM[kind];
                    if (!room || it.far > 9) continue;
                    const far = Math.hypot(it.x - x, it.y - y);
                    const half = Math.hypot(it.x - x / 2, it.y - y / 2);
                    const near = Math.min(far, half);
                    if (near < room) sum -= 6 * (1 - near / room) ** 2 + 0.6;
                }
                // Away from the walls, where there is no way out.
                const at = { x: hero.at.x + x, y: hero.at.y + y };
                const edge = Math.min(at.x, at.y, WIDTH - at.x, HEIGHT - at.y);
                if (edge < 3.5) sum -= (3.5 - edge) * 0.8;
                const goal = guest ?? target;
                if (goal && (guest || goal.far > 6))
                    sum += ((goal.x * way.x + goal.y * way.y) / goal.far) * 1.2;
                return sum;
            };
            let best = -99;
            for (const way of WAYS) {
                const value = worth(way);
                if (value > best) [best, going] = [value, way];
            }
            steps.steer(now, going, order);
            const bottle = entities.find(({ kind }) => kind === 'bottle');
            if (aims && bottle && target && target.far < 14)
                order({
                    command: 'pop',
                    target: bottle.id,
                    aim: { x: target.x / target.far, y: target.y / target.far },
                });
            return undefined;
        };
    };

/** The machine plays beside whoever plays, as on the page. */
const against = (player: () => Player, mind = createMind()) => {
    const one = player();
    return ((now, order, can) => {
        one(now, order, can);
        return mind(now, order, can);
    }) satisfies Player;
};
/** A player for each level of one game, against a machine that remembers. */
export function wholeGame(player: () => Player) {
    let mind = createMind();
    return (level: number) => {
        if (level === 1) mind = createMind();
        return against(player, mind);
    };
}

export const dancers = {
    idle: (): Player => () => undefined,
    circler,
    runner: dancer(),
    aimer: dancer({ aims: true }),
};
export const showOff = dancers.aimer;
export const players = Object.fromEntries(
    Object.entries(dancers).map(([name, player]) => [
        name,
        () => against(player),
    ]),
);
