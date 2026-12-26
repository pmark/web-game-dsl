import { createSimulation } from '../gamespec/simulation';
import {
    type EntityKind,
    type GameSpec,
    type Movement,
    type Spawn,
    parseGameSpec,
} from '../gamespec/spec';

const march = (more: Partial<Extract<Movement, { type: 'march' }>> = {}) =>
    ({ type: 'march', speed: 1, drops: 2, ...more }) as const;
const put = (kind: string, x: number, y: number, tick = 0): Spawn => ({
    kind,
    tick,
    at: { x, y },
});
function world(
    rule: Movement,
    spawns: readonly Spawn[],
    more: Partial<EntityKind> = {},
): GameSpec {
    return {
        version: 1,
        arena: { width: 20, height: 12 },
        counters: {},
        statuses: [{ id: 'slow', speed: 0.5 }],
        kinds: [
            { id: 'one', radius: 1, tags: ['rank'], movement: [rule], ...more },
            { id: 'two', radius: 1, tags: ['rank'], movement: [rule] },
            { id: 'rock', radius: 1 },
            { id: 'shot', radius: 0.5, lifetime: 2 },
            { id: 'mud', radius: 1 },
        ],
        spawns,
        contacts: [
            {
                first: 'shot',
                second: 'rank',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'mud',
                second: 'rank',
                effects: [{ type: 'apply', side: 'second', status: 'slow' }],
            },
        ],
        outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 9999 } }],
    };
}
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => {
        const { entities } = sim.step();
        return entities.map(({ kind, at }) => ({ kind, ...at }));
    });
}
const near = (at: { x: number; y: number }, x: number, y: number) => {
    expect(at.x).toBeCloseTo(x);
    expect(at.y).toBeCloseTo(y);
};

describe('march', () => {
    test('one goes along a row, down at its end and back along the next', () => {
        const states = run(world(march(), [put('one', 17, 1)]), 22);
        near(states[1][0], 19, 1);
        near(states[3][0], 19, 3);
        near(states[21][0], 1, 3);
    });

    test('with no row left below it goes up again', () => {
        const ys = run(world(march(), [put('one', 18, 11)]), 60).map(
            ([one]) => one.y,
        );
        expect(Math.min(...ys)).toBeLessThan(7);
        expect(Math.max(...ys)).toBeCloseTo(11);
    });

    test('it turns exactly where it touches what turns it, box or circle', () => {
        const spec = world(march({ turns: 'rock' }), [
            put('one', 3, 5),
            put('rock', 9.5, 5),
        ]);
        const states = run(spec, 12);
        expect(Math.max(...states.map(([one]) => one.x))).toBeCloseTo(7.5);
        // 4.5 along, 2 down and the rest of 12 back.
        near(states[11][0], 2, 7);
        const boxed = run(
            {
                ...spec,
                kinds: spec.kinds.map((kind) =>
                    kind.id === 'rock'
                        ? { ...kind, box: { width: 5, height: 2 } }
                        : kind,
                ),
            },
            12,
        );
        expect(Math.max(...boxed.map(([one]) => one.x))).toBeCloseTo(6);
    });

    test('a line keeps its spacing round every corner', () => {
        const line = [9, 6.7, 4.4, 2.1].map((x) => put('one', x, 1));
        const states = run(world(march({ speed: 0.37 }), line), 200);
        // Each is where the one ahead of it was, 2.3 of path ago.
        const length = 2.3 / 0.37;
        const [early, late] = [Math.floor(length), Math.ceil(length)];
        for (let tick = 20; tick < 200; tick++) {
            const { x, y } = states[tick][1];
            const [a, b] = [states[tick - early][0], states[tick - late][0]];
            const off = Math.min(
                Math.hypot(x - a.x, y - a.y),
                Math.hypot(x - b.x, y - b.y),
            );
            expect(off).toBeLessThan(0.38);
        }
    });

    test('one that is gone from the middle leaves two lines when something turns the second', () => {
        const line = [10, 8, 6, 4].map((x) => put('one', x, 1));
        const spec = world(march({ turns: 'rock', speed: 0.5 }), [
            ...line,
            put('rock', 12, 1, 6),
        ]);
        const states = run(spec, 14);
        const ys = states[13].filter(({ kind }) => kind === 'one');
        // The first had passed, and the rest go down.
        expect(ys[0].y).toBeCloseTo(1);
        expect(ys[1].y).toBeGreaterThan(1);
    });

    test('together they turn as soon as the first meets the edge, and keep their places', () => {
        const spec = world(march({ together: 'rank' }), [
            put('one', 5, 1),
            put('two', 9, 3),
            put('one', 17, 1),
        ]);
        for (const [a, b, c] of run(spec, 40)) {
            near({ x: b.x - a.x, y: b.y - a.y }, 4, 2);
            near({ x: c.x - a.x, y: c.y - a.y }, 12, 0);
        }
        near(run(spec, 4)[3][0], 7, 3);
    });

    test('the fewer are left, the faster they go', () => {
        const spec = world(march({ together: 'rank', hurry: 3, speed: 0.1 }), [
            put('one', 3, 1),
            put('one', 6, 1),
            put('one', 9, 1),
            put('shot', 3, 1, 5),
            put('shot', 6.5, 1, 9),
        ]);
        const xs = run(spec, 20).map(
            (all) => all.filter(({ kind }) => kind === 'one').at(-1)?.x ?? 0,
        );
        expect(xs[1] - xs[0]).toBeCloseTo(0.1);
        expect(xs[19] - xs[18]).toBeCloseTo(0.3);
    });

    test('a slowed one slows its whole rank a little, and one alone by itself', () => {
        const spawns = [put('one', 5, 1), put('one', 9, 1), put('mud', 9, 1)];
        const step = (rule: Movement) => {
            const states = run(world(rule, spawns), 3);
            return [0, 1].map((i) => states[2][i].x - states[1][i].x);
        };
        const [a, b] = step(march({ together: 'rank', speed: 0.1 }));
        expect(a).toBeCloseTo(0.075);
        expect(b).toBeCloseTo(0.075);
        expect(step(march({ speed: 0.1 }))[0]).toBeCloseTo(0.1);
        expect(step(march({ speed: 0.1 }))[1]).toBeCloseTo(0.05);
    });

    test('a new game starts the march again', () => {
        const sim = createSimulation(
            world(march({ together: 'rank' }), [put('one', 17, 1)]),
        );
        const play = () =>
            Array.from({ length: 9 }, () => sim.step().entities[0].at);
        const first = play();
        sim.reset();
        expect(play()).toEqual(first);
    });

    test.each<[string, object, string]>([
        ['speed', { speed: 0 }, 'a nonzero speed'],
        ['drops', { drops: 0 }, 'positive'],
        ['together', { hurry: 2 }, 'hurry needs it'],
        ['hurry', { hurry: 0.5, together: 'rank' }, 'at least 1'],
        ['turns', { turns: 'nobody' }, 'declared'],
    ])('refuses a wrong %s', (field, more, why) => {
        const spec = world(march(more), [put('one', 5, 1)]);
        expect(() => parseGameSpec(spec)).toThrow(field);
        expect(() => parseGameSpec(spec)).toThrow(why);
    });
});
