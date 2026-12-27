import { type ForesightOptions, createForesight } from '../gamespec/foresight';
import type { Point } from '../gamespec/spec';

const arena = { width: 26, height: 36 };
const options: ForesightOptions = { kind: 'hero', ahead: 24, reach: 6.5 };
type Mind = ReturnType<typeof createForesight>;

/** Shows it someone who walks this way, and returns how far off each guess was. */
function show(mind: Mind, walk: (tick: number) => Point, ticks: number) {
    const off: number[] = [];
    for (let tick = 0; tick < ticks; tick++) {
        const hero = { id: 1, kind: 'hero', at: walk(tick), radius: 1 };
        const seen = mind.watch({ tick, entities: [hero] }, arena);
        if (seen?.off !== undefined) off.push(seen.off);
    }
    return off;
}
const mean = (list: readonly number[]) =>
    list.reduce((sum, value) => sum + value, 0) / list.length;
const circle = (tick: number): Point => ({
    x: 13 + 8 * Math.cos(tick * 0.034),
    y: 18 + 8 * Math.sin(tick * 0.034),
});
/** To and fro along the bottom, turning at each wall. */
const pace = (tick: number): Point => {
    const along = (tick * 0.27) % 40;
    return { x: 3 + (along < 20 ? along : 40 - along), y: 30 };
};
/** How far off it would be to guess that someone just goes straight on. */
const straight = (walk: (tick: number) => Point, ticks: number) =>
    mean(
        Array.from({ length: ticks }, (_, i) => {
            const [before, from, to] = [i, i + 1, i + 25].map(walk);
            return (
                Math.hypot(
                    from.x + (from.x - before.x) * 24 - to.x,
                    from.y + (from.y - before.y) * 24 - to.y,
                ) / 6.5
            );
        }),
    );

test('it starts out expecting nobody to move', () => {
    const at = { x: 5, y: 9 };
    const entities = [{ id: 1, kind: 'hero', at, radius: 1 }];
    const mind = createForesight(options);
    expect(mind.watch({ tick: 0, entities }, arena)).toEqual({ at });
});

test.each([
    ['a circle', circle],
    ['pacing between two walls', pace],
])('it learns %s better than a straight line could', (_, walk) => {
    const off = show(createForesight(options), walk, 1200);
    expect(mean(off.slice(0, 60))).toBeGreaterThan(0.4);
    expect(mean(off.slice(-300))).toBeLessThan(0.2);
    expect(mean(off.slice(-300))).toBeLessThan(straight(walk, 600) / 2);
});

test('a broken habit fools it', () => {
    const mind = createForesight(options);
    // Round and round, and then straight back the way it came.
    const off = show(
        mind,
        (tick) => circle(tick < 600 ? tick : 1200 - tick),
        640,
    );
    expect(Math.max(...off.slice(500, 575))).toBeLessThan(0.2);
    expect(Math.max(...off.slice(576))).toBeGreaterThan(1);
});

test('it remembers from one run to the next, until it forgets', () => {
    const mind = createForesight(options);
    show(mind, circle, 600);
    // The ticks start again at 0, as in a new level.
    expect(mean(show(mind, circle, 80))).toBeLessThan(0.1);
    mind.forget();
    expect(mind.lessons()).toBe(0);
    expect(mean(show(mind, circle, 80))).toBeGreaterThan(0.4);
});

test('the same moves teach it the same', () => {
    const [one, two] = [1, 2].map(() =>
        show(createForesight(options), pace, 300),
    );
    expect(one).toEqual(two);
});

test('it waits for someone to watch, and keeps its guess in the arena', () => {
    const mind = createForesight(options);
    expect(mind.watch({ tick: 0, entities: [] }, arena)).toBeUndefined();
    for (let tick = 1; tick < 400; tick++) {
        const at = { x: Math.min(26, tick * 0.27), y: 36 };
        const entities = [{ id: 1, kind: 'hero', at, radius: 1 }];
        const seen = mind.watch({ tick, entities }, arena);
        expect(seen?.at.x).toBeLessThanOrEqual(26);
        expect(seen?.at.y).toBeLessThanOrEqual(36);
    }
});

test.each([{ ahead: 3 }, { ahead: 4.5 }, { reach: 0 }, { rate: 0 }])(
    'it refuses %o',
    (wrong) => {
        expect(() => createForesight({ ...options, ...wrong })).toThrow(
            TypeError,
        );
    },
);
