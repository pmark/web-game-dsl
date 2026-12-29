/** Hoops one after another, stars that lead from each to the next, and balloons off the way. */
import { randomFrom } from '../../../src/gamespec/random';
import type { Point, Spawn } from '../../../src/gamespec/spec';
import type { Leg } from './plan';
import { HOME, type Thing, WIDTH, rail } from './rules';

/** Ticks from one hoop to the next. */
const APART = 60;

export function trail({
    level,
    legs,
    range,
    least,
    most,
    suits = () => true,
    free = () => false,
}: Readonly<{
    level: number;
    legs: readonly Leg[];
    /** How far up and down the jet can go. */
    range: number;
    /** The next hoop is at least and at most this far across the window. */
    least: number;
    most: number;
    /** Whether hoop number `n`, counted from 1, may be there. */
    suits?: (at: Point, n: number) => boolean;
    /** Whether something else is on at this tick of a leg, so that no hoop comes. */
    free?: (state: string, tick: number) => boolean;
}>): Spawn[] {
    const random = randomFrom(level, 'flight');
    const spawns: Spawn[] = [];
    const between = (a: Point, b: Point, part: number): Point => ({
        x: a.x + (b.x - a.x) * part,
        y: a.y + (b.y - a.y) * part,
    });
    /** Anywhere that a hoop fits, this far from another place. */
    const away = (
        from: Point,
        least: number,
        most: number,
        fits: (at: Point) => boolean = () => true,
    ): Point => {
        for (let tries = 0; tries < 10_000; tries++) {
            const at = {
                x: 5 + random.next() * (WIDTH - 10),
                y: HOME.y + (random.next() * 2 - 1) * (range - 2),
            };
            const far = Math.hypot(at.x - from.x, at.y - from.y);
            if (far >= least && far <= most && fits(at)) return at;
        }
        throw new RangeError('There is no room for the next hoop');
    };
    let hoop: Point = HOME;
    let count = 0;
    for (const { state, from, to } of legs) {
        /** Puts one where the jet meets it at this tick. */
        const put = (thing: Thing, tick: number, at: Point) =>
            spawns.push(rail.put(thing, tick, at, state));
        let before: number | undefined;
        for (let tick = from; tick < to; tick += APART) {
            if (free(state, tick)) {
                before = undefined;
                continue;
            }
            const last = hoop;
            // The very first one is straight ahead.
            if (count > 0) {
                const n = count;
                hoop = away(last, least, most, (at) => suits(at, n));
            }
            count++;
            if (before !== undefined) {
                const middle = between(last, hoop, 0.5);
                // Stars lead from one hoop to the next. Later they are off the way, for whoever is quick enough to get both.
                const over = level === 1 ? middle : away(middle, 6, 9);
                for (const part of [0.35, 0.5, 0.65])
                    put(
                        'star',
                        before + (tick - before) * part,
                        level === 1
                            ? between(last, hoop, part)
                            : between(over, middle, Math.abs(part - 0.5) * 1.5),
                    );
            }
            put('hoop', tick, hoop);
            // A balloon is off the way, for whoever wants one.
            if (random.next() < 0.5)
                put('balloon', tick + 12, away(hoop, 7, 10));
            before = tick;
        }
    }
    return spawns.sort((a, b) => a.tick - b.tick);
}
