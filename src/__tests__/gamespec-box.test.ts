import { randomFrom } from '../gamespec/random';
import { castTo, gapTo } from '../gamespec/shape';
import { createSimulation } from '../gamespec/simulation';
import { type GameSpec, type Spawn, parseGameSpec } from '../gamespec/spec';

const SOLID = [{ type: 'push', side: 'second' }] as const;
/** A brick in the middle of a 20 by 20 arena, and things that meet it. */
function game(
    spawns: readonly Spawn[],
    rules: Partial<GameSpec> = {},
): GameSpec {
    return {
        version: 1,
        arena: { width: 20, height: 20 },
        counters: { hits: 0 },
        kinds: [
            { id: 'brick', radius: 0.2, box: { width: 6, height: 2 } },
            { id: 'ball', radius: 0.5, edge: 'bounce' },
            {
                id: 'walker',
                radius: 0.5,
                movement: [
                    { type: 'seek', target: 'goal', range: 99, speed: 0.4 },
                ],
            },
            {
                id: 'finder',
                radius: 0.5,
                movement: [
                    {
                        type: 'seek',
                        target: 'goal',
                        range: 99,
                        speed: 0.4,
                        route: true,
                    },
                ],
            },
            { id: 'goal', radius: 0.3 },
            {
                id: 'paddle',
                radius: 0.4,
                box: { width: 5, height: 1 },
                movement: [{ type: 'pointer', speed: 3, axis: 'x' }],
            },
        ],
        spawns: [{ kind: 'brick', tick: 0, at: { x: 10, y: 10 } }, ...spawns],
        contacts: [
            {
                first: 'brick',
                second: 'ball',
                effects: [
                    { type: 'bounce', side: 'second' },
                    { type: 'add', counter: 'hits', amount: 1 },
                ],
            },
            { first: 'brick', second: 'walker', effects: SOLID },
            { first: 'brick', second: 'finder', effects: SOLID },
        ],
        outcomes: [],
        ...rules,
    };
}
const put = (
    kind: string,
    x: number,
    y: number,
    velocity?: Spawn['velocity'],
): Spawn => ({ kind, tick: 0, at: { x, y }, ...(velocity && { velocity }) });

/** Where the second thing is in every tick. */
function follow(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => {
        const { entities, counters } = sim.step();
        return { ...entities[1].at, hits: counters.hits };
    });
}

function numbers(name: string) {
    const random = randomFrom(7, name);
    return (low: number, high: number) => low + random.next() * (high - low);
}

test('the gap to a box and the way to it match a search over its core', () => {
    const between = numbers('gaps');
    for (let i = 0; i < 300; i++) {
        const to = { x: between(-6, 6), y: between(-6, 6) };
        const core = { x: between(0, 3), y: between(0, 3) };
        const near = {
            x: Math.max(to.x - core.x, Math.min(to.x + core.x, 0)),
            y: Math.max(to.y - core.y, Math.min(to.y + core.y, 0)),
        };
        const { gap, x, y } = gapTo(to, core);
        expect(Math.hypot(x, y)).toBeCloseTo(1);
        if (gap > 0) {
            expect(gap).toBeCloseTo(Math.hypot(near.x, near.y));
            expect(x * gap).toBeCloseTo(near.x);
            expect(y * gap).toBeCloseTo(near.y);
        } else expect(near).toEqual({ x: 0, y: 0 });
    }
});

test('a cast stops where small steps would', () => {
    const between = numbers('casts');
    let met = 0;
    for (let i = 0; i < 400; i++) {
        const to = { x: between(-8, 8), y: between(-8, 8) };
        const core = { x: between(0, 3), y: between(0, 3) };
        const reach = between(0.2, 2);
        if (gapTo(to, core).gap <= reach) continue;
        const angle = between(0, 7);
        const way = { x: Math.cos(angle), y: Math.sin(angle) };
        const far = castTo(to, way, core, reach);
        const left = (step: number) =>
            gapTo({ x: to.x - way.x * step, y: to.y - way.y * step }, core)
                .gap - reach;
        let first: number | undefined;
        for (let step = 0; step < 25 && first === undefined; step += 0.01)
            if (left(step) < -0.001) first = step;
        if (first === undefined) continue;
        met++;
        expect(far).toBeDefined();
        expect(left(far ?? 0)).toBeCloseTo(0);
        expect(far).toBeLessThanOrEqual(first);
    }
    expect(met).toBeGreaterThan(50);
});

test('a ball comes straight back from a flat side, wherever it hits', () => {
    for (const x of [7.5, 9, 12.3]) {
        const path = follow(game([put('ball', x, 4, { x: 0, y: 0.3 })]), 30);
        expect(path[29].x).toBeCloseTo(x);
        expect(path[29].y).toBeLessThan(6);
        expect(Math.max(...path.map(({ y }) => y))).toBeLessThan(8.9);
        expect(path[29].hits).toBe(1);
    }
});

test('a slanted ball keeps its speed along the side', () => {
    const path = follow(game([put('ball', 8, 5, { x: 0.1, y: 0.4 })]), 14);
    expect(path[13].x).toBeCloseTo(8 + 14 * 0.1);
    expect(path[13].y).toBeLessThan(path[9].y);
});

test('a ball that moves farther than the brick is tall still hits it', () => {
    const path = follow(game([put('ball', 9, 2, { x: 0, y: 5 })]), 3);
    expect(path[2].hits).toBe(1);
    expect(path[2].y).toBeLessThan(9);
});

test('a miss beside a corner is a miss', () => {
    // The circle around this box would have been hit.
    const path = follow(game([put('ball', 13.6, 2, { x: 0, y: 0.3 })]), 40);
    expect(path[39].hits).toBe(0);
});

test('a walker is held by a box, and slides along it to its end', () => {
    const spec = game([put('walker', 9, 4), put('goal', 15, 16)]);
    const path = follow(spec, 90);
    for (const { x, y } of path) {
        const { gap } = gapTo({ x: 10 - x, y: 10 - y }, { x: 2.8, y: 0.8 });
        expect(gap).toBeGreaterThan(0.69);
    }
    expect(path[89].x).toBeCloseTo(15);
    expect(path[89].y).toBeCloseTo(16);
});

test('route finds the way around a box', () => {
    const at = [put('finder', 10, 4), put('goal', 10, 16)];
    const path = follow(game(at), 70);
    expect(path[69].x).toBeCloseTo(10);
    expect(path[69].y).toBeCloseTo(16);
});

test('a paddle stays inside by its own width, and says how large it is', () => {
    const sim = createSimulation(game([put('paddle', 10, 18)]));
    for (let i = 0; i < 10; i++) sim.step({ x: 20, y: 0 });
    const paddle = sim.snapshot().entities[1];
    expect(paddle.at).toEqual({ x: 17.5, y: 18 });
    expect(paddle.box).toEqual({ width: 5, height: 1 });
});

test('a status makes a box larger on all sides', () => {
    const spec = game([put('paddle', 10, 18)], {
        statuses: [{ id: 'long', size: 1.5 }],
        timers: [
            {
                at: 1,
                target: 'paddle',
                effects: [{ type: 'apply', side: 'first', status: 'long' }],
            },
        ],
    });
    const sim = createSimulation(spec);
    for (let i = 0; i < 4; i++) sim.step();
    const { box } = sim.snapshot().entities[1];
    expect(box?.width).toBeCloseTo(7.5);
    expect(box?.height).toBeCloseTo(1.5);
});

test('a box as round as it is wide is a circle', () => {
    const round = game([put('ball', 8.6, 4, { x: 0.05, y: 0.3 })]);
    const [brick, ...rest] = round.kinds;
    const end = (kind: (typeof round.kinds)[number]) =>
        follow({ ...round, kinds: [kind, ...rest] }, 40)[39];
    const circle = end({ id: brick.id, radius: 1.5 });
    const box = end({
        id: brick.id,
        radius: 1.5,
        box: { width: 3, height: 3 },
    });
    expect(box.x).toBeCloseTo(circle.x);
    expect(box.y).toBeCloseTo(circle.y);
});

test('a box that is too small for its corners or too large is refused', () => {
    const spec = game([]);
    const sized = (width: number) => ({
        ...spec,
        kinds: [
            { id: 'brick', radius: 1, box: { width, height: 2 } },
            ...spec.kinds.slice(1),
        ],
    });
    expect(() => parseGameSpec(sized(1))).toThrow('kinds[0].box.width');
    expect(() => parseGameSpec(sized(20))).toThrow('kinds[0].box.width');
    expect(() => parseGameSpec(game([put('brick', 2, 10)]))).toThrow(
        'a whole box inside the arena',
    );
});
