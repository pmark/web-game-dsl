import { warned } from '../gamespec/edgeArrows';
import { fitScreen } from '../gamespec/screen';
import { bestWindow, windowsOf } from '../gamespec/shapes';
import { createView } from '../gamespec/view';

/** As `createScreen` fits a game, with a slim cabinet. */
const fits = (width: number, height: number) => (shape: number) =>
    fitScreen({ width: width - 16, height }, shape, {
        above: 78,
        under: 124,
        side: 130,
    });
const both = { middle: {}, wide: {} };
const screens = [
    [390, 750],
    [390, 612],
    [375, 553],
    [820, 1106],
    [1440, 780],
    [844, 390],
] as const;

describe('windowsOf', () => {
    test('a game without shapes has only its own', () => {
        const own = { width: 28, height: 42 };
        expect(windowsOf(own)).toEqual([own]);
    });
    test('the wider ones are as tall, and can look less far ahead', () => {
        const windows = windowsOf(
            { width: 28, height: 42, ahead: 0.95 },
            { middle: {}, wide: { ahead: 0 } },
        );
        expect(windows).toEqual([
            { width: 28, height: 42, ahead: 0.95 },
            { width: 38, height: 42, ahead: 0.95 },
            { width: 60, height: 42, ahead: 0 },
        ]);
    });
    test('one that is no wider than the game is left out', () => {
        const windows = windowsOf({ width: 22, height: 22 }, both);
        expect(windows.map(({ width }) => width)).toEqual([22, 31]);
    });
});

describe('bestWindow', () => {
    const chosen = (own: { width: number; height: number }, whole = false) =>
        screens.map(
            ([width, height]) =>
                bestWindow(windowsOf(own, both), fits(width, height), whole)
                    .width,
        );
    test('a world fills a phone, a short phone, a tablet and a laptop', () => {
        expect(chosen({ width: 28, height: 42 })).toEqual([
            28, 38, 38, 38, 60, 60,
        ]);
    });
    test('a whole arena is never shown more than a little smaller for its scenery', () => {
        const own = { width: 18, height: 26 };
        expect(chosen(own, true)).toEqual([18, 24, 24, 24, 37, 37]);
        for (const [width, height] of screens) {
            const fit = fits(width, height);
            const best = bestWindow(windowsOf(own, both), fit, true);
            expect(fit(best.width / best.height).height).toBeGreaterThan(
                fit(18 / 26).height * 0.94,
            );
        }
    });
});

test('a view that is wider than its arena keeps it in the middle', () => {
    const view = createView(
        { width: 18, height: 26, follows: 'hen' },
        { width: 18, height: 26 },
    );
    view.widen(38);
    view.move(0.1, { x: 2, y: 3 });
    expect(view.width).toBe(38);
    expect(view.sides()).toEqual({ left: -10, right: 28, top: 0, bottom: 26 });
    expect(view.place(0.5, 0.5)).toEqual({ x: 9, y: 13 });
});

describe('warned', () => {
    const sides = { left: 0, right: 20, top: 0, bottom: 40 };
    const from = { x: 10, y: 20 };
    const at = (x: number, y: number, kind = 'spitter') =>
        warned(
            { spitter: { color: 'red', within: 15 } },
            { entities: [{ id: 1, kind, at: { x, y }, radius: 1 }] as never },
            from,
            sides,
        );
    test('points at what can shoot from out of sight', () => {
        expect(at(23, 20)).toEqual([{ color: 'red', x: 1, y: 0.5, way: 0 }]);
    });
    test('not at what is in sight, too far away or harmless', () => {
        expect(at(18, 20)).toEqual([]);
        expect(at(27, 20)).toEqual([]);
        expect(at(23, 20, 'apple')).toEqual([]);
    });
});
