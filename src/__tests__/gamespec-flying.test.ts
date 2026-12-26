import { createPilot } from '../gamespec/pilot';
import { drawRadar } from '../gamespec/radar';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';
import { createTerrain, hills } from '../gamespec/terrain';
import { createView } from '../gamespec/view';

const slope = createTerrain([
    { x: 0, y: 10 },
    { x: 10, y: 20 },
    { x: 20, y: 20 },
]);

test('terrain gives its height and slope, also past its ends', () => {
    expect([-5, 0, 5, 10, 15, 99].map(slope.at)).toEqual([
        10, 10, 15, 20, 20, 20,
    ]);
    expect(slope.slope(3)).toBe(1);
    expect(slope.slope(12)).toBe(0);
});

test('terrain refuses points that go back', () => {
    const at = (x: number) => ({ x, y: 0 });
    expect(() => createTerrain([at(0)])).toThrow('at least two');
    expect(() => createTerrain([at(0), at(3), at(3)])).toThrow('point 2');
});

test('a crust touches the line from below and leaves no gap', () => {
    const crust = slope.crust(1, 0.8);
    for (const { x, y } of crust) if (x > 11) expect(y).toBeCloseTo(21);
    for (let i = 1; i < crust.length; i++) {
        const { x, y } = crust[i - 1];
        expect(Math.hypot(crust[i].x - x, crust[i].y - y)).toBeLessThan(2);
    }
});

test('hills repeat for a seed, stay within bounds and are level where asked', () => {
    for (let seed = 1; seed <= 50; seed++) {
        const options = {
            seed,
            width: 100,
            high: 20,
            low: 35,
            flats: [
                { x: 10, half: 4 },
                { x: 97, half: 3 },
            ],
        };
        const line = createTerrain(hills(options));
        expect(hills(options)).toEqual(line.points);
        // No bend right beside a flat, which would be a cliff.

        for (const { x, half } of options.flats)
            for (const point of line.points.slice(1, -1)) {
                const away = Math.abs(point.x - x) - half;
                expect(away < 0.001 || away > 2).toBe(true);
            }
        expect(line.points[0].x).toBe(0);
        expect(line.points[line.points.length - 1].x).toBe(100);
        for (const { y } of line.points) {
            expect(y).toBeGreaterThanOrEqual(20);
            expect(y).toBeLessThanOrEqual(35);
        }
        expect(line.at(6)).toBeCloseTo(line.at(14));
        expect(line.at(94)).toBeCloseTo(line.at(100));
    }
});

const options = {
    width: 20,
    height: 20,
    follows: 'ship',
    closest: 2,
    within: 10,
};
const arena = { width: 100, height: 40 };
const settle = (view: ReturnType<typeof createView>, at = { x: 50, y: 5 }) => {
    for (let i = 0; i < 300; i++) view.move(1 / 60, at, 30);
    return view.now();
};

test('a view is close near the ground and far away up high', () => {
    const view = createView(options, arena);
    expect(settle(view, { x: 50, y: 30 }).zoom).toBeCloseTo(2);
    expect(settle(view, { x: 50, y: 12 }).zoom).toBeCloseTo(1, 1);
});

test('a view never shows anything beyond the arena', () => {
    const view = createView(options, arena);
    settle(view, { x: 0, y: 0 });
    expect(view.sides().left).toBeCloseTo(0);
    expect(view.place(0, 0).y).toBeCloseTo(0);
    settle(view, { x: 100, y: 40 });
    expect(view.sides().right).toBeCloseTo(100);
    expect(view.place(1, 1).y).toBeCloseTo(40);
});

test('a view glides to its target, but starts a new level there', () => {
    const view = createView(options, arena);
    settle(view);
    view.move(1 / 60, { x: 60, y: 5 }, 30);
    expect(view.now().x).toBeLessThan(55);
    view.reset();
    view.move(1 / 60, { x: 60, y: 5 }, 30);
    expect(view.now().x).toBe(60);
});

test('a view stays where it was when its target is gone', () => {
    const view = createView(options, arena);
    const before = settle(view);
    view.move(1 / 60);
    expect(view.now()).toEqual(before);
});

const flown: GameSpec = {
    version: 1,
    arena: { width: 100, height: 100 },
    counters: {},
    kinds: [{ id: 'ship', radius: 1, gravity: { x: 0, y: 0.01 } }],
    spawns: [{ kind: 'ship', tick: 0, at: { x: 20, y: 50 } }],
    contacts: [],
    commands: [
        {
            id: 'fly',
            target: 'ship',
            effects: [
                { type: 'launch', side: 'first', speed: 0.04, adds: true },
            ],
        },
    ],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 1000 } }],
};
function fly(stick: { x: number; y: number } | undefined, ticks = 100) {
    const sim = createSimulation(flown);
    const pilot = createPilot({
        kind: 'ship',
        command: 'fly',
        top: 0.5,
        thrust: 0.04,
        gravity: 0.01,
    });
    sim.step();
    for (let i = 0; i < ticks; i++) {
        pilot.steer(sim.snapshot(), stick, sim.order);
        sim.step();
    }
    const { at } = sim.snapshot().entities[0];
    return { at, push: pilot.push() };
}

test('a pilot hovers with the stick in the middle and falls without one', () => {
    expect(fly({ x: 0, y: 0 }).at.y).toBeCloseTo(50, 0);
    expect(fly(undefined).at.y).toBeGreaterThan(80);
    expect(fly(undefined).push).toEqual({ x: 0, y: 0 });
});

test('a pilot gets to its top speed and keeps to it', () => {
    const far = fly({ x: 1, y: 0 }, 101).at.x - fly({ x: 1, y: 0 }, 100).at.x;
    expect(far).toBeCloseTo(0.5, 2);
    expect(Math.abs(fly({ x: 1, y: 0 }).at.y - 50)).toBeLessThan(1);
});

test('a radar puts each kind at its place on the small map', () => {
    const boxes: number[][] = [];
    const g = new Proxy(
        { canvas: { width: 220, height: 400 } },
        {
            get: (target, key) =>
                key === 'canvas'
                    ? target.canvas
                    : (...given: number[]) => {
                          if (key === 'fillRect') boxes.push(given);
                      },
            set: () => true,
        },
    ) as unknown as CanvasRenderingContext2D;
    const { entities } = createSimulation(flown).step();
    const show = (dots: Record<string, string>) =>
        drawRadar(
            g,
            { height: 10, line: '#fff', dots },
            { width: 100, height: 100 },
            { entities },
            10,
            { left: 0, right: 20 },
            slope,
        );
    show({ rock: '#f00' });
    expect(boxes).toHaveLength(0);
    show({ ship: '#fff' });
    const [[x, y, wide]] = boxes;
    // The canvas has a margin of 6 on both sides, so 100 units are 208 wide.
    expect(x + wide / 2).toBeCloseTo(20 * 2.08);
    expect(y + wide / 2).toBeCloseTo(50, 0);
});
