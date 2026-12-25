import { createSimulation } from '../gamespec/simulation';
import {
    type ContactEffect,
    type Drop,
    type GameSpec,
    parseGameSpec,
} from '../gamespec/spec';

const at = { x: 5, y: 5 };
const base = {
    version: 1,
    arena: { width: 10, height: 10 },
    contacts: [],
    outcomes: [],
} satisfies Partial<GameSpec>;

/** Counters after one tick in which a hero touches a coin. */
function touch(
    counters: Record<string, number>,
    effects: ContactEffect[],
    drops: Drop[] = [],
) {
    const sim = createSimulation({
        ...base,
        counters,
        kinds: [
            { id: 'hero', radius: 1 },
            { id: 'coin', radius: 1, drops },
        ],
        spawns: [
            { kind: 'hero', tick: 0, at },
            { kind: 'coin', tick: 0, at },
        ],
        contacts: [{ first: 'hero', second: 'coin', effects }],
    });
    return sim.step().counters;
}

const raise = { type: 'add', counter: 'combo', amount: 1 } as const;
const score = {
    type: 'add',
    counter: 'score',
    amount: 10,
    times: 'combo',
} as const;
const lose = { type: 'set', counter: 'combo', to: 0 } as const;

test('times reads the counter as it stands at that point in the list', () => {
    const start = { combo: 2, score: 5 };
    expect(touch(start, [raise, score])).toEqual({ combo: 3, score: 35 });
    expect(touch(start, [score, raise])).toEqual({ combo: 3, score: 25 });
    expect(touch(start, [lose, score])).toEqual({ combo: 0, score: 5 });
});

test('a counter can multiply itself, and a negative one subtracts', () => {
    const double = { ...score, amount: 1, times: 'score' };
    expect(touch({ combo: 0, score: 6 }, [double])).toMatchObject({
        score: 12,
    });
    expect(touch({ combo: -2, score: 5 }, [score])).toMatchObject({
        score: -15,
    });
});

test('set still works after a side is gone', () => {
    const remove = { type: 'remove', side: 'second' } as const;
    expect(touch({ combo: 4 }, [remove, lose])).toEqual({ combo: 0 });
});

test('drops run in order, so one can raise what the next multiplies by', () => {
    const on = 'remove';
    expect(
        touch(
            { combo: 1, score: 0 },
            [{ type: 'remove', side: 'second' }],
            [
                { on, counter: 'combo', amount: 1 },
                { on, counter: 'score', amount: 10, times: 'combo' },
            ],
        ),
    ).toEqual({ combo: 2, score: 20 });
});

test('a timer without a target can set and multiply', () => {
    const sim = createSimulation({
        ...base,
        counters: { combo: 3, score: 0 },
        kinds: [],
        spawns: [],
        timers: [
            { at: 1, effects: [score] },
            { at: 2, effects: [lose] },
        ],
    });
    expect(sim.step().counters).toEqual({ combo: 3, score: 30 });
    expect(sim.step().counters).toEqual({ combo: 0, score: 30 });
    expect(sim.reset().counters).toEqual({ combo: 3, score: 0 });
});

test('a counter that keeps multiplying itself stays a safe number', () => {
    const square = { ...score, amount: 1, times: 'score' };
    const sim = createSimulation({
        ...base,
        counters: { combo: 0, score: 3 },
        kinds: [],
        spawns: [],
        timers: [{ at: 1, every: 1, effects: Array(9).fill(square) }],
    });
    for (let tick = 0; tick < 200; tick++) sim.step();
    expect(sim.snapshot().counters.score).toBe(Number.MAX_SAFE_INTEGER);
});

test('the way around a drop that sets: a missed coin ends the combo', () => {
    const sim = createSimulation({
        ...base,
        counters: { combo: 4 },
        kinds: [
            { id: 'hero', radius: 1 },
            {
                id: 'coin',
                radius: 1,
                lifetime: 3,
                drops: [{ on: 'expire', kind: 'missed' }],
            },
            { id: 'missed', radius: 0.1, lifetime: 2 },
        ],
        spawns: [
            { kind: 'hero', tick: 0, at: { x: 1, y: 1 } },
            { kind: 'coin', tick: 0, at: { x: 9, y: 9 } },
        ],
        proximity: [
            { first: 'hero', second: 'missed', range: 15, enter: [lose] },
        ],
    });
    const combos = Array.from({ length: 6 }, () => sim.step().counters.combo);
    expect(combos[1]).toBe(4);
    expect(combos[5]).toBe(0);
});

test('names and numbers are checked', () => {
    const spec = (effect: object, drop: object = {}) => ({
        ...base,
        counters: { score: 0 },
        kinds: [
            {
                id: 'coin',
                radius: 1,
                drops: [{ on: 'remove', counter: 'score', amount: 1, ...drop }],
            },
        ],
        spawns: [],
        timers: [{ at: 1, effects: [effect] }],
    });
    const fine = { type: 'set', counter: 'score', to: 0 };
    expect(() => parseGameSpec(spec(fine, { times: 'score' }))).not.toThrow();
    for (const [effect, drop, path] of [
        [{ ...fine, to: undefined }, {}, 'effects[0].to'],
        [{ ...fine, amount: 1 }, {}, 'amount'],
        [{ ...fine, counter: 'combo' }, {}, 'effects[0].counter'],
        [{ ...score, counter: 'score' }, {}, 'effects[0].times'],
        [fine, { times: 'combo' }, 'drops[0].times'],
    ] as const)
        expect(() => parseGameSpec(spec(effect, drop))).toThrow(path);
});
