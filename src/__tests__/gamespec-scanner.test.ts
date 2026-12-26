import { createScanner } from '../gamespec/scanner';
import type { GameSnapshot } from '../gamespec/simulation';
import type { Emitter, GameSpec } from '../gamespec/spec';

const spec = (emitter?: Partial<Emitter>): GameSpec => ({
    version: 1,
    arena: { width: 60, height: 60 },
    counters: {},
    kinds: [
        {
            id: 'ship',
            radius: 1,
            emitter: {
                kind: 'shot',
                cooldown: 5,
                aim: { target: 'ice', range: 13, speed: 1, within: 25 },
                ...emitter,
            },
        },
        { id: 'berg', radius: 1, tags: ['ice'] },
        { id: 'seal', radius: 1 },
        { id: 'shot', radius: 0.2 },
    ],
    spawns: [],
    contacts: [],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 9 } }],
});
/** The ship goes up from the middle, with something this far from it. */
const state = (tick: number, kind: string, x: number, y: number) => {
    const at = { x: 30, y: 30 - tick * 0.1 };
    return {
        tick,
        status: 'running',
        counters: {},
        entities: [
            { id: 1, kind: 'ship', radius: 1, at },
            { id: 2, kind, radius: 1, at: { x: at.x + x, y: at.y + y } },
        ],
    } satisfies GameSnapshot;
};
function setUp() {
    const scanner = createScanner(spec(), 'ship');
    const arcs: { alpha: number; from: number; to: number; far: number }[] = [];
    const g = {
        globalAlpha: 1,
        save() {},
        restore() {},
        beginPath() {},
        stroke() {},
        arc: (_x: number, _y: number, far: number, from: number, to: number) =>
            arcs.push({ alpha: g.globalAlpha, far, from, to }),
    };
    let tick = 1;
    /** Goes on for some seconds with this in the water, and gives the last frame's arcs. */
    const show = (seconds: number, kind: string, x: number, y: number) => {
        for (let left = seconds; left > 0.001; left -= 0.05) {
            const after = state(tick + 1, kind, x, y);
            scanner.ticked(state(tick, kind, x, y), after);
            tick++;
            arcs.length = 0;
            scanner.draw(
                g as unknown as CanvasRenderingContext2D,
                { tick, entities: after.entities, unit: 10, seconds: 0.05 },
                () => -Math.PI / 2,
            );
        }
        return [...arcs];
    };
    return show;
}

test('arcs pulse outward while something is in range but not ahead', () => {
    const show = setUp();
    const early = show(0.3, 'berg', 10, 0);
    expect(early).toHaveLength(1);
    const later = show(0.2, 'berg', 10, 0);
    expect(later[0].far).toBeGreaterThan(early[0].far);
    const many = show(2, 'berg', 10, 0);
    expect(many).toHaveLength(3);
    for (const { from, to, far } of many) {
        expect(((to - from) * 180) / Math.PI).toBeCloseTo(50);
        expect((from + to) / 2).toBeCloseTo(-Math.PI / 2);
        expect(far).toBeLessThanOrEqual(130);
    }
});

test('they fade away once it is ahead, and not at once', () => {
    const show = setUp();
    show(2, 'berg', 10, 0);
    expect(show(0.1, 'berg', 0, -10).length).toBeGreaterThan(0);
    expect(show(1, 'berg', 0, -10)).toHaveLength(0);
});

test('nothing shows for what is too far, or for what the gun leaves alone', () => {
    expect(setUp()(1, 'berg', 20, 0)).toHaveLength(0);
    expect(setUp()(1, 'seal', 5, 0)).toHaveLength(0);
});

test('it needs a gun that only shoots ahead', () => {
    const all = { target: 'ice', range: 13, speed: 1 };
    expect(() => createScanner(spec({ aim: all }), 'ship')).toThrow('within');
    expect(() => createScanner(spec(), 'berg')).toThrow('within');
});
