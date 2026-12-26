import { glowPicture, ridge, weather } from '../gamespec/scenery';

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
