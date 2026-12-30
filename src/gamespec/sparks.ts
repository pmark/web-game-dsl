import type { GameSnapshot } from './simulation.js';
import { type GameSpec, LAUNCHED, type Point } from './spec.js';

/**
 * How one sort of spark looks and moves, such as exhaust, dust or debris.
 *
 * @ideas engine exhaust; explosion; dust; smoke; embers; debris; splash; snow
 * @example { colors: ['#fff4dc', '#f79f6c', '#8a5194'], size: 0.2, weight: 0.6, becomes: 'dust' }
 */
export type SparkStyle = Readonly<{
    /** From a new spark to an old one. A few that belong together look better than a rainbow. */
    colors: readonly string[];
    /** How wide a new one is, in arena units. It shrinks as it ages. */
    size: number;
    /** How much of the `gravity` it feels. Smoke is near 0, or below it to rise. Defaults to 0. */
    weight?: number;
    /** The part of its speed that it loses in a second, from 0 to 1. Defaults to 0.5. */
    drag?: number;
    /** The style it turns into when it hits the floor hard, so exhaust can kick up dust. */
    becomes?: string;
}>;

/**
 * Some sparks to throw at once. For a steady jet, throw some in every frame, with
 * a `count` of how many it makes in a second, times the frame's seconds.
 *
 * @ideas rocket flame; explosion on a defeat; puff on landing; geyser; muzzle flash
 * @example { style: 'fire', at: { x: 8, y: 5 }, way: 1.57, spread: 0.2, speed: 10, count: 6, seconds: 2 }
 */
export type Spray = Readonly<{
    /** A name from the styles. */
    style: string;
    /** Where they start, in arena units. */
    at: Point;
    /** Which way they go, in radians. 0 is right and a quarter turn, 1.57, is down. */
    way: number;
    /** How far to either side of `way`, in radians. 3.15 is every way. */
    spread: number;
    /** The fastest they go, in arena units per second. Some are slower. */
    speed: number;
    /** How many. A part of one is a chance of one more, so 0.2 throws one in five times. */
    count: number;
    /** The longest they last, in seconds. Some go sooner. */
    seconds: number;
    /** Multiplies the size. Defaults to 1. */
    size?: number;
}>;

/**
 * A push that adds up as each force adds its own, in arena units per second,
 * gained each second.
 *
 * @plain
 */
export type Push = {
    /** Across. */
    x: number;
    /** Down. */
    y: number;
};

/**
 * What moves sparks after they are thrown. [`forcesOn`](#forceson) makes one
 * from a game's own rules.
 *
 * @plain
 */
export type Forces = Readonly<{
    /** Arena units per second, gained each second, and multiplied by each style's `weight`. */
    gravity?: Point;
    /** Adds to `push` whatever else acts at a place, in the same units. */
    add?: (x: number, y: number, push: Push) => void;
}>;

/** How sparks move when they hit the floor: how much speed they keep, along it and off it. */
const ALONG = 0.7;
const OFF = 0.3;
/** Arena units per second that count as a hard hit. */
const HARD = 3;

/**
 * Exhaust, dust and debris for a page. They change nothing in the rules. Each is
 * a square on whole pixels, because hundreds of lines or pictures are too slow
 * on a slow phone. When there are more than `most`, the oldest go first.
 *
 * Call `spray` to throw some, `move` once in each frame, then `draw`. `bodies`
 * holds the places and speeds as plain lists, for forces of your own.
 */
export function createSparks(
    styles: Readonly<Record<string, SparkStyle>>,
    most = 1000,
) {
    const names = Object.keys(styles);
    const looks = Object.values(styles);
    const indexOf = (name: string) => {
        const index = names.indexOf(name);
        if (index < 0)
            throw new TypeError(
                `No spark style is named "${name}". There is ${names.join(
                    ', ',
                )}.`,
            );
        return index;
    };
    const turns = looks.map(({ becomes }) =>
        becomes === undefined ? -1 : indexOf(becomes),
    );
    const list = () => new Float32Array(most);
    const [x, y, vx, vy, age, life, size] = Array.from({ length: 7 }, list);
    const style = new Uint8Array(most);
    const push = { x: 0, y: 0 };
    let next = 0;

    return {
        /** Every place in the lists is a spark, though it may have gone out. */
        bodies: { count: most, x, y, vx, vy },
        /** Throws some. */
        spray(from: Spray) {
            const index = indexOf(from.style);
            const count = Math.floor(from.count + Math.random());
            for (let i = 0; i < count; i++) {
                next = (next + 1) % most;
                const way = from.way + (Math.random() * 2 - 1) * from.spread;
                const speed = from.speed * (0.55 + Math.random() * 0.45);
                // Not all from one point, or slow frames would show clumps.
                const ahead = (Math.random() * speed) / 60;
                vx[next] = Math.cos(way) * speed;
                vy[next] = Math.sin(way) * speed;
                x[next] = from.at.x + Math.cos(way) * ahead;
                y[next] = from.at.y + Math.sin(way) * ahead;
                age[next] = 0;
                life[next] = from.seconds * (0.5 + Math.random() * 0.5);
                size[next] = (from.size ?? 1) * (0.6 + Math.random() * 0.7);
                style[next] = index;
            }
        },
        /**
         * Moves them by a real length of time, and returns whether any still
         * glow. `floor` gives the height of the ground at `x`, which they
         * splash off.
         */
        move(
            seconds: number,
            forces: Forces = {},
            floor?: (x: number) => number,
        ): boolean {
            // After a pause, they go on from where they were.
            const time = Math.min(seconds, 0.05);
            const { gravity, add } = forces;
            const slows = looks.map(({ drag = 0.5 }) => (1 - drag) ** time);
            let alive = false;
            for (let i = 0; i < most; i++) {
                if (!(age[i] < life[i])) continue;
                alive = true;
                age[i] += time;
                const { weight = 0 } = looks[style[i]];
                push.x = gravity ? gravity.x * weight : 0;
                push.y = gravity ? gravity.y * weight : 0;
                add?.(x[i], y[i], push);
                const slow = slows[style[i]];
                vx[i] = (vx[i] + push.x * time) * slow;
                vy[i] = (vy[i] + push.y * time) * slow;
                x[i] += vx[i] * time;
                y[i] += vy[i] * time;
                if (!floor) continue;
                const ground = floor(x[i]);
                if (y[i] < ground) continue;
                const slope = floor(x[i] + 0.3) - floor(x[i] - 0.3);
                const hit = Math.abs(vy[i]);
                y[i] = ground - 0.02;
                vx[i] =
                    vx[i] * ALONG +
                    ((Math.random() - 0.5) * 1.3 + slope * 0.3) * hit;
                vy[i] = -hit * Math.random() * OFF;
                const turn = turns[style[i]];
                if (turn < 0 || hit < HARD || Math.random() < 0.4) continue;
                style[i] = turn;
                age[i] = 0;
                life[i] = 0.5 + Math.random() * 0.9;
            }
            return alive;
        },
        /**
         * Draws them, the first style lowest and the newest sparks on top.
         * `from` is the canvas pixel where the arena begins, and `scale` how
         * many pixels an arena unit takes. It resets the canvas's transform.
         */
        draw(g: CanvasRenderingContext2D, from: Point, scale: number) {
            g.setTransform(1, 0, 0, 1, 0, 0);
            looks.forEach(({ colors, size: width }, index) => {
                for (let step = colors.length - 1; step >= 0; step--) {
                    g.globalAlpha = 1 - (step / colors.length) * 0.5;
                    g.fillStyle = colors[step];
                    for (let i = 0; i < most; i++) {
                        const part = age[i] / life[i];
                        // Written this way, a spark that never was is skipped too.
                        if (style[i] !== index || !(part < 1)) continue;
                        if (Math.floor(part * colors.length) !== step) continue;
                        const wide = Math.max(
                            1,
                            Math.round(
                                width * size[i] * (1 - part * 0.6) * scale,
                            ),
                        );
                        g.fillRect(
                            Math.round(from.x + x[i] * scale - wide / 2),
                            Math.round(from.y + y[i] * scale - wide / 2),
                            wide,
                            wide,
                        );
                    }
                }
            });
            g.globalAlpha = 1;
        },
        /** Puts them all out, for a new level. */
        clear() {
            age.fill(0);
            life.fill(0);
        },
    };
}

/**
 * Reads from the rules what moves a kind, so sparks feel what it feels: its
 * `gravity`, and every contact that gives it a `launch` with `adds`, such as a
 * well, a fan or a wind. A new one in the spec then moves the sparks too, with
 * nothing more to write.
 *
 * Call what it returns in each frame with [`play`](#play)'s frame or a
 * snapshot, and pass the result to [`createSparks`](#createsparks)'s `move`. `boost` makes wells and
 * winds stronger for sparks than in the rules, so that short lives still show
 * them. A `chance` makes a push that much weaker.
 *
 * A spark is a point, so it feels a well only inside the well's own circle,
 * though a wide `kind` touches it a little sooner. This leaves out orders,
 * `friction`, a contact's limit on `speed`, contacts with a `when`, contacts
 * that `kind` has only through a status, and wells that are named by the tag `launched`.
 */
export function forcesOn(
    spec: GameSpec,
    kind: string,
    ticksPerSecond: number,
    boost = 1,
): (now: Pick<GameSnapshot, 'entities' | 'state'>) => Forces {
    const target = spec.kinds.find(({ id }) => id === kind);
    if (!target) throw new TypeError(`No kind is named "${kind}".`);
    // From speed gained in a tick to speed gained in a second, in seconds.
    const rate = ticksPerSecond * ticksPerSecond;
    const tagged = (
        list: readonly Readonly<{ id: string; tags?: readonly string[] }>[],
        tag: string,
    ) =>
        new Set(
            list.filter(({ tags }) => tags?.includes(tag)).map(({ id }) => id),
        );
    // Whatever flies on these forces counts as launched.
    const isTarget = (who: string) =>
        who === kind || who === LAUNCHED || target.tags?.includes(who);
    const pushes = (spec.contacts ?? []).flatMap((contact) =>
        contact.effects.flatMap((effect) => {
            if (effect.type !== 'launch' || !effect.adds || contact.when)
                return [];
            const other = effect.side === 'first' ? 'second' : 'first';
            if (!isTarget(contact[effect.side])) return [];
            // One long, as the rules make it.
            const long = effect.way && Math.hypot(effect.way.x, effect.way.y);
            const way = effect.way &&
                long && { x: effect.way.x / long, y: effect.way.y / long };
            return [
                {
                    kinds: tagged(spec.kinds, contact[other]).add(
                        contact[other],
                    ),
                    statuses: tagged(spec.statuses ?? [], contact[other]),
                    state: contact.state,
                    speed: effect.speed * (effect.chance ?? 1) * rate * boost,
                    around: effect.around,
                    way,
                },
            ];
        }),
    );
    const gravity = target.gravity && {
        x: target.gravity.x * rate,
        y: target.gravity.y * rate,
    };
    const needsState = pushes.some(({ state }) => state !== undefined);
    return ({ entities, state }) => {
        if (needsState && state === undefined)
            throw new TypeError(
                'Pass the `state` too, because some of these forces need one.',
            );
        const near = pushes.flatMap((push) =>
            push.state !== undefined && push.state !== state
                ? []
                : entities
                      .filter(
                          ({ kind, statuses }) =>
                              push.kinds.has(kind) ||
                              statuses?.some((id) => push.statuses.has(id)),
                      )
                      .map(({ at, radius }) => ({
                          at,
                          radius,
                          speed: push.speed,
                          around: push.around,
                          way: push.way,
                      })),
        );
        return {
            gravity,
            add(x, y, push) {
                for (const { at, radius, speed, around, way } of near) {
                    const dx = x - at.x;
                    const dy = y - at.y;
                    const gap = Math.sqrt(dx * dx + dy * dy);
                    if (gap > radius) continue;
                    if (way) {
                        push.x += way.x * speed;
                        push.y += way.y * speed;
                        continue;
                    }
                    if (gap === 0) continue;
                    push.x += ((around ? -dy : dx) / gap) * speed;
                    push.y += ((around ? dx : dy) / gap) * speed;
                }
            },
        };
    };
}
