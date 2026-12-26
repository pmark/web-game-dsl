import { createSimulation } from '../gamespec/simulation';
import { type GameSpec, type Movement, parseGameSpec } from '../gamespec/spec';
import { createTerrain, hills, smooth } from '../gamespec/terrain';

const bends = [
    { x: 0, y: 20 },
    { x: 10, y: 20 },
    { x: 30, y: 10 },
    { x: 45, y: 22 },
    { x: 60, y: 28 },
];

test('smooth goes through every bend, never past it, and has no corners', () => {
    const land = createTerrain(smooth(bends));
    for (const { x, y } of bends) expect(land.at(x)).toBeCloseTo(y);
    for (let i = 1; i < bends.length; i++) {
        const [a, b] = [bends[i - 1], bends[i]];
        for (let x = a.x; x <= b.x; x += 0.5) {
            expect(land.at(x)).toBeGreaterThanOrEqual(
                Math.min(a.y, b.y) - 1e-9,
            );
            expect(land.at(x)).toBeLessThanOrEqual(Math.max(a.y, b.y) + 1e-9);
        }
    }
    const steps = (of: typeof land) =>
        Math.max(
            ...Array.from({ length: 118 }, (_, i) =>
                Math.abs(of.slope(i / 2 + 0.75) - of.slope(i / 2 + 0.25)),
            ),
        );
    expect(steps(land)).toBeLessThan(0.15);
    expect(steps(createTerrain(bends))).toBeGreaterThan(0.9);
});

test('smooth keeps flats level and land that loops closed', () => {
    const line = hills({
        seed: 3,
        width: 80,
        high: 10,
        low: 24,
        step: 12,
        flats: [{ x: 30, half: 5 }],
        loops: true,
    });
    const land = createTerrain(smooth(line), { loops: true });
    for (let x = 25.5; x < 35; x += 0.5)
        expect(land.at(x)).toBeCloseTo(land.at(30));
});

/** A cart that drives right over some land. */
function drive(
    line: { x: number; y: number }[],
    rolls: number | undefined,
    more: Partial<GameSpec> = {},
) {
    const seek = {
        type: 'seek',
        target: 'end',
        range: 99,
        speed: 0.3,
        axis: 'x',
        ...(rolls && { rolls }),
    } as Movement;
    const land = createTerrain(line);
    const sim = createSimulation({
        version: 1,
        arena: { width: 60, height: 40 },
        counters: {},
        kinds: [
            {
                id: 'cart',
                radius: 1,
                gravity: { x: 0, y: 0.03 },
                movement: [seek],
            },
            { id: 'ground', radius: 1 },
            { id: 'end', radius: 1 },
        ],
        spawns: [
            { kind: 'cart', tick: 0, at: { x: 3, y: land.at(3) - 1.2 } },
            { kind: 'end', tick: 0, at: { x: 58, y: 2 } },
            ...land
                .crust(1, 0.6)
                .map((at) => ({ kind: 'ground', tick: 0, at })),
        ],
        contacts: [
            {
                first: 'ground',
                second: 'cart',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0 },
                ],
            },
        ],
        outcomes: [],
        ...more,
    });
    let was = 3;
    return Array.from({ length: 90 }, () => {
        const x = sim.step().entities[0].at.x;
        const went = x - was;
        was = x;
        return went;
    });
}
const line = (y: number) => [
    { x: 0, y: 20 },
    { x: 60, y },
];

test('one that rolls gains speed downhill and loses it uphill, little by little', () => {
    const down = drive(line(32), 2);
    expect(down[10]).toBeLessThan(down[40]);
    expect(down[80]).toBeCloseTo(0.3 * (1 + 2 * 0.2), 1);
    const up = drive(line(8), 2);
    expect(up[80]).toBeLessThan(0.23);
    expect(up[80]).toBeGreaterThan(0.14);
    // A cliff doesn't stop it or send it flying.
    expect(drive(line(2), 9)[80]).toBeCloseTo(0.15, 1);
    for (const went of drive(line(32), undefined).slice(3))
        expect(Math.abs(went - 0.3)).toBeLessThan(0.03);
});

test('it keeps its speed in the air', () => {
    // No ground, so it only falls.
    const went = drive(line(32), 2, { contacts: [] });
    for (const step of went.slice(0, 20)) expect(step).toBeCloseTo(0.3);
});

test('rolls needs the x axis', () => {
    const spec = (rule: object) => ({
        version: 1,
        arena: { width: 9, height: 9 },
        counters: {},
        kinds: [
            {
                id: 'one',
                radius: 1,
                movement: [
                    {
                        type: 'seek',
                        target: 'one',
                        range: 9,
                        speed: 1,
                        ...rule,
                    },
                ],
            },
        ],
        spawns: [],
        contacts: [],
        outcomes: [],
    });
    expect(() => parseGameSpec(spec({ rolls: 1, axis: 'x' }))).not.toThrow();
    expect(() => parseGameSpec(spec({ rolls: 1, axis: 'y' }))).toThrow('axis');
    expect(() => parseGameSpec(spec({ rolls: 1 }))).toThrow('axis');
    expect(() => parseGameSpec(spec({ rolls: -1, axis: 'x' }))).toThrow(
        'rolls',
    );
});
