import { glowPicture, ridge, ripples, weather } from '../gamespec/scenery';

type Call = readonly [string, ...number[]];
function draw(
    layer: ReturnType<typeof ridge>,
    left: number,
    right: number,
): Call[] {
    const calls: Call[] = [];
    const g = new Proxy(
        {},
        {
            get:
                (_, key) =>
                (...given: number[]) =>
                    calls.push([String(key), ...given]),
            set: () => true,
        },
    ) as CanvasRenderingContext2D;
    layer.draw(g, left, right, 40);
    return calls;
}

test.each([undefined, true] as const)(
    'a ridge covers the view and stays put as it moves (sharp: %s)',
    (sharp) => {
        const layer = ridge({
            depth: 0.3,
            color: '#fff',
            top: 20,
            high: 2,
            wide: 25,
            sharp,
        });
        const heights = (left: number) =>
            new Map(
                draw(layer, left, left + 30)
                    .filter(([name, , y]) => name === 'lineTo' && y !== 40)
                    .map(([, x, y]) => [x, y]),
            );
        const one = heights(0.1);
        const two = heights(4.6);
        expect(Math.min(...one.keys())).toBeLessThanOrEqual(0.1);
        expect(Math.max(...one.keys())).toBeGreaterThanOrEqual(30.1);
        for (const [x, y] of one) {
            expect(Math.abs(y - 20)).toBeLessThan(4);
            if (two.has(x)) expect(two.get(x)).toBe(y);
        }
    },
);

test('a deep ridge stops where nearer ones cover it', () => {
    const bottoms = (deep?: number) => {
        const ys: number[] = [];
        const g = {
            beginPath() {},
            fill() {},
            moveTo: (_x: number, y: number) => ys.push(y),
            lineTo: (_x: number, y: number) => ys.push(y),
        } as unknown as CanvasRenderingContext2D;
        ridge({
            depth: 0.1,
            color: '#fff',
            top: 20,
            high: 2,
            wide: 9,
            deep,
        }).draw(g, 0, 20, 42);
        return Math.max(...ys);
    };
    expect(bottoms()).toBe(42);
    expect(bottoms(6)).toBe(26);
});

test('weather keeps every fleck in the view, wherever that is', () => {
    const snow = weather({
        depth: 0.5,
        color: '#fff',
        count: 40,
        size: 0.2,
        speed: { x: -3, y: 5 },
    });
    for (const left of [-7, 0, 500]) {
        const flecks = draw(snow, left, left + 28);
        expect(flecks).toHaveLength(40);
        for (const [, x, y] of flecks) {
            expect(x).toBeGreaterThanOrEqual(left - 0.2);
            expect(x).toBeLessThanOrEqual(left + 28);
            expect(y).toBeLessThanOrEqual(40);
        }
    }
});

test('a glow is a picture that needs no file', () => {
    expect(glowPicture('#ff0000', 0.5).file).toContain('data:image/svg+xml');
});

/** A canvas for the one picture of a wave. */
beforeAll(() => {
    Object.assign(globalThis, {
        document: { createElement: () => ({ getContext: () => null }) },
    });
});
afterAll(() => {
    Reflect.deleteProperty(globalThis, 'document');
});

test('ripples fill what the view shows', () => {
    const layer = ripples({ depth: 1, color: '#fff', width: 0.1, every: 4 });
    const seen: number[][] = [];
    const g = {
        getTransform: () => ({ a: 20 }),
        drawImage: (_: unknown, x: number, y: number) => seen.push([x, y]),
    } as unknown as CanvasRenderingContext2D;
    layer.draw(g, -20, 20, 40, 0);
    expect(seen.length).toBeGreaterThan(50);
    for (const [axis, low, high] of [
        [0, -20, 20],
        [1, 0, 40],
    ]) {
        const places = seen.map((place) => place[axis]);
        expect(Math.min(...places)).toBeLessThan(low + 4);
        expect(Math.max(...places)).toBeGreaterThan(high - 4);
    }
});

/** Every wave that `layer` draws now, and how strong it is. */
function waves(layer: ReturnType<typeof ripples>, left = 0, top = 0) {
    const seen: { x: number; y: number; alpha: number; start: number }[] = [];
    const g = {
        globalAlpha: 1,
        getTransform: () => ({ a: 20 }),
        drawImage(_: unknown, start: number, y: number, long: number) {
            seen.push({
                x: start + long / 2,
                y,
                alpha: this.globalAlpha,
                start,
            });
        },
    };
    layer.draw(
        g as unknown as CanvasRenderingContext2D,
        left,
        left + 20,
        top + 20,
        top,
    );
    expect(g.globalAlpha).toBe(1);
    return seen;
}

describe('ripples over time', () => {
    let now = 0;
    beforeEach(() => {
        now = 0;
        jest.spyOn(performance, 'now').mockImplementation(() => now);
    });
    afterEach(() => jest.restoreAllMocks());
    const water = { depth: 1, color: '#fff', width: 0.1, every: 4 };

    test('come and go without a jump', () => {
        const layer = ripples(water);
        let before = waves(layer);
        const first = before;
        for (let frame = 0; frame < 1200; frame++) {
            now += 1000 / 60;
            const after = waves(layer);
            // A new wave starts, and an old one ends, too faint to see.
            for (const [some, others] of [
                [after, before],
                [before, after],
            ])
                for (const { x, y, alpha } of some) {
                    const same = others.find(
                        (other) =>
                            other.y === y && Math.abs(other.x - x) < 0.02,
                    );
                    expect(Math.abs(alpha - (same?.alpha ?? 0))).toBeLessThan(
                        0.05,
                    );
                }
            before = after;
        }
        const places = new Set(first.map(({ y }) => y));
        expect(before.some(({ y }) => places.has(y))).toBe(false);
    });

    test('never appear inside a view that moves', () => {
        const layer = ripples(water);
        let before = new Set(waves(layer).map(({ y }) => y));
        for (let frame = 1; frame < 1200; frame++) {
            now += 1000 / 60;
            const at = frame * 0.2;
            const after = waves(layer, at, at);
            for (const { y, alpha, start } of after)
                if (!before.has(y) && alpha > 0.05 && y < at + 20)
                    expect(start).toBeGreaterThan(at + 20 - 0.25);
            before = new Set(after.map(({ y }) => y));
        }
    });

    test('go on from where they were after a pause', () => {
        const layer = ripples(water);
        const before = waves(layer);
        now += 60_000;
        const after = waves(layer);
        expect(after.length).toBeGreaterThan(before.length - 3);
        for (const { y, alpha } of after)
            expect(
                Math.abs(
                    alpha - (before.find((old) => old.y === y)?.alpha ?? 0),
                ),
            ).toBeLessThan(0.1);
    });

    test('stay off the land', () => {
        const layer = ripples({
            ...water,
            strength: ({ x }) => (x < 10 ? 0 : 0.5),
        });
        const seen = waves(layer);
        expect(seen.length).toBeGreaterThan(5);
        for (const { x, alpha } of seen) {
            expect(x).toBeGreaterThan(9);
            expect(alpha).toBeLessThanOrEqual(0.5);
        }
    });
});
