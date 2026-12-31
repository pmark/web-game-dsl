import {
    type Levels,
    createBest,
    createLevels,
    readLevelStart,
    playLevels,
} from '../gamespec/arcade';
import {
    type BurstCue,
    type BurstTable,
    burstsFor,
    checkBursts,
    createBursts,
} from '../gamespec/bursts';
import { createSimulation } from '../gamespec/simulation';
import type { GameSpec } from '../gamespec/spec';
import { svgPicture } from '../gamespec/sprites';
import { createTrails } from '../gamespec/trails';

/** Scores 1 on tick 2 and 2 more on tick 3, then wins. Lost from level 3 on. */
const levels: Levels = {
    carries: ['score'],
    score: 'score',
    spec: ({ level, seed, carried }): GameSpec => ({
        version: 1,
        seed,
        arena: { width: 10, height: 10 },
        counters: { score: 0, spare: 5, ...carried },
        kinds: [
            { id: 'hero', radius: 1, tags: ['team'] },
            { id: 'pet', radius: 1, tags: ['team'] },
            { id: 'spark', radius: 1, lifetime: 1 },
        ],
        statuses: [{ id: 'glad', duration: 3 }],
        spawns: [
            { kind: 'hero', tick: 0, at: { x: 2, y: 2 } },
            { kind: 'pet', tick: 0, at: { x: 8, y: 8 } },
            { kind: 'spark', tick: 1, at: { x: 5, y: 5 } },
        ],
        contacts: [],
        timers: [
            {
                at: 2,
                target: 'hero',
                effects: [
                    { type: 'add', counter: 'score', amount: 1 },
                    { type: 'add', counter: 'spare', amount: 1 },
                    { type: 'apply', side: 'first', status: 'glad' },
                ],
            },
            { at: 3, effects: [{ type: 'add', counter: 'score', amount: 2 }] },
        ],
        outcomes: [
            {
                result: level < 3 ? 'won' : 'lost',
                when: { type: 'tick', atLeast: 4 },
            },
        ],
    }),
};
const spec = levels.spec({ level: 1, seed: 1, carried: {} });

describe('levels', () => {
    test('carry the named counters on, and only those', () => {
        const game = createLevels(levels, 7);
        const sim = createSimulation(game.spec());
        while (sim.step().status === 'running');
        expect(game.finish(sim.snapshot())).toBe(true);
        expect(game.level()).toBe(2);
        expect(game.spec()).toMatchObject({
            seed: 8,
            counters: { score: 3, spare: 5 },
        });
    });

    test('go on from a saved game as if it was never left', () => {
        const game = createLevels(levels, 7);
        const sim = createSimulation(game.spec());
        while (sim.step().status === 'running');
        game.finish(sim.snapshot());

        const kept = JSON.parse(JSON.stringify(game.start()));
        const start = readLevelStart(levels, kept);
        if (!start) throw new Error('It was not read');
        const { level, seed, carried } = start;
        const again = createLevels(levels, seed - level + 1, level, carried);
        expect(again.start()).toEqual(game.start());
        expect(again.spec()).toEqual(game.spec());
    });

    test('ignore a saved game that they cannot go on from', () => {
        const good = { level: 2, seed: 8, carried: { score: 3 } };
        expect(readLevelStart(levels, { ...good, more: 1 })).toEqual(good);
        for (const bad of [
            undefined,
            null,
            'x',
            {},
            { ...good, level: 0 },
            { ...good, level: 1.5 },
            { ...good, seed: '8' },
            { ...good, carried: undefined },
            { ...good, carried: { spare: 5 } },
            { ...good, carried: { score: null } },
        ])
            expect(readLevelStart(levels, bad)).toBeUndefined();
    });

    test('stop at a loss', () => {
        const idle = () => () => undefined;
        expect(playLevels(levels, idle, 2)).toEqual([
            { level: 3, score: 9, stuck: false },
            { level: 3, score: 9, stuck: false },
        ]);
        expect(playLevels(levels, idle, 1, 2)[0].level).toBe(2);
    });

    test('the best score only goes up, and needs no storage', () => {
        const best = createBest('test');
        expect([best.offer(5), best.offer(3), best.offer(5)]).toEqual([
            true,
            false,
            false,
        ]);
        expect(best.read()).toBe(5);
    });
});

describe('bursts', () => {
    const table = (...cues: BurstCue[]): BurstTable => ({
        bursts: {
            pop: { colors: ['#fff'] },
            points: { colors: ['#fff'], says: '+{score}' },
        },
        cues,
    });
    const at = (cue: BurstCue, tick: number) => {
        const sim = createSimulation(spec);
        for (let i = 1; i < tick; i++) sim.step();
        return burstsFor(spec, table(cue), sim.snapshot(), sim.step());
    };

    test('go off where the thing is, at the tick it happens', () => {
        const cue: BurstCue = { on: 'spawn', who: 'spark', burst: 'pop' };
        expect(at(cue, 1)).toEqual([{ burst: 'pop', at: { x: 5, y: 5 } }]);
        expect(at(cue, 2)).toEqual([]);
        expect(at({ on: 'status', status: 'glad', burst: 'pop' }, 2)).toEqual([
            { burst: 'pop', at: { x: 2, y: 2 } },
        ]);
    });

    test('say how much a counter changed, at everyone that `at` names', () => {
        const cue: BurstCue = {
            on: 'counter',
            counter: 'score',
            at: 'team',
            burst: 'points',
        };
        expect(at(cue, 3)).toEqual([
            { burst: 'points', at: { x: 2, y: 2 }, says: '+2' },
            { burst: 'points', at: { x: 8, y: 8 }, says: '+2' },
        ]);
    });

    test('say a change once when it comes from many at the same time', () => {
        const cue: BurstCue = { on: 'spawn', who: 'team', burst: 'points' };
        const sim = createSimulation({
            ...spec,
            timers: [
                {
                    at: 1,
                    effects: [{ type: 'add', counter: 'score', amount: 2 }],
                },
            ],
            spawns: spec.spawns.map((spawn) => ({ ...spawn, tick: 1 })),
        });
        expect(burstsFor(spec, table(cue), sim.snapshot(), sim.step())).toEqual(
            [
                { burst: 'points', at: { x: 2, y: 2 }, says: '+2' },
                { burst: 'points', at: { x: 8, y: 8 } },
            ],
        );
        const { g, words } = canvas();
        const bursts = createBursts(spec, table(cue));
        const before = sim.reset();
        bursts.ticked(before, sim.step());
        bursts.draw(g, { unit: 10, seconds: 0.1 } as Parameters<
            typeof bursts.draw
        >[1]);
        expect(words).toHaveLength(1);
    });

    test('refuse mistakes and say where', () => {
        const wrong = (cue: object, bursts = {}) =>
            expect(() => {
                const good = table(cue as BurstCue);
                checkBursts(spec, {
                    ...good,
                    bursts: { ...good.bursts, ...bursts },
                });
            });
        wrong({ on: 'won', burst: 'pop' }).toThrow('cues[0].at');
        wrong({ on: 'spawn', who: 'cat', burst: 'pop' }).toThrow('cues[0].who');
        wrong({ on: 'spawn', who: 'hero', burst: 'bang' }).toThrow('"bang"');
        const fine = { on: 'spawn', who: 'hero', burst: 'pop' };
        wrong(fine).not.toThrow();
        wrong(fine, { a: { colors: [] } }).toThrow('bursts.a.colors');
        wrong(fine, { a: { colors: ['red'], count: 900 } }).toThrow('0 to 200');
        wrong(fine, { a: { colors: ['red'], says: '{gold}' } }).toThrow('gold');
        wrong(fine, { a: { colors: ['red'], says: 5 } }).toThrow('text');
        wrong(fine, { a: { colors: ['red'], glow: 1 } }).toThrow('a.glow');
    });

    /** Lists where words are drawn. `e` is how far the view is moved. */
    function canvas(e = 0) {
        const words: number[] = [];
        const known: Record<string, unknown> = {
            canvas: { width: 100 },
            getTransform: () => ({ a: 1, e }),
            measureText: () => ({ width: 40 }),
            fillText: (_: string, x: number) => words.push(x),
        };
        const g = new Proxy({} as CanvasRenderingContext2D, {
            get: (_, name: string) => known[name] ?? (() => undefined),
            set: () => true,
        });
        return { g, words };
    }

    test('fade away when their time is over', () => {
        const { g, words } = canvas();
        const bursts = createBursts(spec, table());
        const frame = (seconds: number) =>
            bursts.draw(g, { unit: 10, seconds } as Parameters<
                typeof bursts.draw
            >[1]);
        expect(frame(0.1)).toBe(false);
        bursts.set('pop', { x: 1, y: 1 });
        bursts.set('points', { x: 1, y: 1 }, '+5');
        expect(frame(0.1)).toBe(true);
        expect(frame(0.6)).toBe(false);
        bursts.set('pop', { x: 1, y: 1 });
        bursts.clear();
        expect(frame(0.1)).toBe(false);
        // The word is 40 wide, on a canvas of 100, and keeps off its edges.
        for (const x of [0, 5, 10]) bursts.set('points', { x, y: 1 }, '+5');
        words.length = 0;
        frame(0.1);
        expect(words).toEqual([23, 50, 77]);
        words.length = 0;
        // With the view moved 20 to the right.
        const moved = canvas(-20);
        bursts.draw(moved.g, { unit: 10, seconds: 0.1 } as Parameters<
            typeof bursts.draw
        >[1]);
        expect(moved.words).toEqual([43, 50, 97]);
    });
});

describe('trails', () => {
    /** Draws a trail and lists the lines it is made of. */
    function drawn(ticks: number) {
        const moving: GameSpec = {
            ...spec,
            timers: [],
            spawns: [
                {
                    kind: 'hero',
                    tick: 0,
                    at: { x: 2, y: 2 },
                    velocity: { x: 1, y: 0 },
                },
            ],
            outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 99 } }],
        };
        const trails = createTrails(moving, { hero: { color: '#fff' } }, 5);
        const sim = createSimulation(moving);
        for (let i = 0; i < ticks; i++)
            trails.ticked(sim.snapshot(), sim.step());
        const lines: number[][] = [];
        const nothing = () => undefined;
        const calls: Record<string, unknown> = {
            moveTo: (x: number) => lines.push([x]),
            lineTo: (x: number) => lines.at(-1)?.push(x),
        };
        const g = new Proxy({} as CanvasRenderingContext2D, {
            get: (_, name: string) => calls[name] ?? nothing,
            set: () => true,
        });
        const { entities, tick } = sim.snapshot();
        // Half a tick behind, as `play` draws between two ticks.
        const shown = entities.map((e) => ({
            ...e,
            at: { ...e.at, x: e.at.x - 0.5 },
        }));
        trails.draw(g, {
            entities: shown,
            tick: tick - 0.5,
            unit: 1,
            seconds: 0,
        });
        return lines.sort((a, b) => a[0] - b[0]);
    }

    test('go from where a thing was to where it is drawn', () => {
        expect(drawn(3)).toEqual([
            [2, 3],
            [3, 4],
            [4, 4.5],
        ]);
    });

    test('are gone at the far end after their time', () => {
        // A second is five ticks here.
        expect(drawn(7)[0][0]).toBeGreaterThan(3);
        expect(drawn(7).at(-1)?.[1]).toBe(8.5);
    });

    test('refuse a kind that the game lacks', () => {
        expect(() => createTrails(spec, { cat: { color: 'red' } }, 5)).toThrow(
            '"cat"',
        );
    });
});

test('an SVG picture packs its shapes into an address', () => {
    const { file, smooth } = svgPicture(10, 20, '<path fill="#fff"/>');
    expect(smooth).toBe(true);
    expect(file).not.toContain('#');
    expect(decodeURIComponent(file)).toContain('viewBox="0 0 10 20"');
});
