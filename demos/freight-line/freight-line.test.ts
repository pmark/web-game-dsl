import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { LIVES, ROW, TOP, levels, rules, speedIn, train } from './spec';

const start = { level: 1, seed: 1, carried: {} };
const put = (kind: string, x: number, y: number, tick = 0): Spawn => ({
    kind,
    tick,
    at: { x, y },
});
/** The garden with only the squirrel in it, a far engine, and what a test needs. */
function garden(...extra: Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            put('squirrel', 10, 29),
            put('fence', 10, 21),
            put('ground', 10, 31.8),
            put('engine', 1, TOP),
            ...extra,
        ],
    };
}
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
type State = ReturnType<typeof run>[number];
const find = (state: State, wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted);
const row = (i: number) => TOP + ROW * i;

test('trains start with an engine and get longer', () => {
    for (let level = 1; level <= 9; level++) {
        const wagons = train({ level, seed: level, carried: {} });
        expect(wagons[0]).toBe('engine');
        expect(new Set(wagons).size).toBeGreaterThan(2);
    }
    expect(train({ ...start, level: 6 }).length).toBeGreaterThan(
        train(start).length,
    );
});

test('the whole train comes out of the tunnel evenly and follows one track', () => {
    const spec = rules(start);
    // Nobody throws at it.
    const spawns = spec.spawns.filter(({ kind }) => kind !== 'sight');
    const last = run({ ...spec, spawns }, 330)[329];
    const wagons = last.entities.filter(({ kind }) =>
        ['engine', 'hay', 'rockets', 'honey'].includes(kind),
    );
    expect(wagons).toHaveLength(train(start).length);
    for (const [i, { at }] of wagons.slice(1).entries()) {
        const gap = Math.hypot(at.x - wagons[i].at.x, at.y - wagons[i].at.y);
        expect(gap).toBeLessThan(1.6 + 2 * speedIn(1));
    }
});

test('a hay wagon that is hit leaves a bale, and those behind it turn there', () => {
    const line = ['engine', 'hay', 'honey', 'honey'].map((kind, i) =>
        put(kind, 11 - 1.6 * i, row(4)),
    );
    const states = run(garden(...line, put('acorn', 9.4, row(4) + 0.4)), 40);
    const last = states[39];
    expect(find(last, 'bale')).toHaveLength(1);
    // The engine goes on, and the others are on their way down.
    expect(find(last, 'engine')[1].at.y).toBeCloseTo(row(4));
    expect(find(last, 'honey')[0].at.y).toBeGreaterThan(row(4) + 0.5);
});

test('fireworks take their neighbors with them and set hay alight', () => {
    const states = run(
        garden(
            put('rockets', 10, row(5)),
            put('honey', 8.4, row(5)),
            put('honey', 4, row(5)),
            put('bale', 10, row(6)),
            put('acorn', 10, row(5)),
        ),
        6,
    );
    expect(find(states[5], 'honey')).toHaveLength(1);
    expect(find(states[5], 'burning')).toHaveLength(1);
});

test('a burning bale takes one wagon', () => {
    const states = run(
        garden(put('burning', 10, row(5)), put('honey', 8.4, row(5))),
        20,
    );
    expect(find(states[19], 'honey')).toHaveLength(0);
    expect(find(states[19], 'burning')).toHaveLength(0);
});

test('honey slows wagons down', () => {
    const went = (...extra: Spawn[]) => {
        const states = run(garden(put('hay', 8, row(5)), ...extra), 12);
        return find(states[11], 'hay')[0].at.x - 8;
    };
    expect(went(put('puddle', 8, row(5)))).toBeLessThan(0.6 * went());
});

test('the squirrel only throws at what is above it, and stays below the fence', () => {
    const acorns = (x: number) =>
        run(garden(put('sight', 10, 16), put('honey', x, row(11))), 20).some(
            (state) => find(state, 'acorn').length > 0,
        );
    expect(acorns(9.5)).toBe(true);
    expect(acorns(16)).toBe(false);
    const sim = createSimulation(garden());
    let state = sim.snapshot();
    for (let i = 0; i < 90; i++) {
        sim.order({
            command: 'run',
            target: state.entities[0].id,
            aim: { x: 0, y: -0.6 },
        });
        state = sim.step();
    }
    expect(state.entities[0].at.y).toBeGreaterThan(21.5);
});

test('the first acorn flies as soon as the train comes, and reaches the top row', () => {
    const states = run(rules(start), 90);
    expect(states.some((state) => find(state, 'acorn').length > 0)).toBe(true);
    // Long enough that one comes over the squirrel just as an acorn does.
    const line = Array.from({ length: 6 }, (_, i) =>
        put('hay', 1 + 1.6 * i, TOP),
    );
    const last = run(garden(put('sight', 10, 16), ...line), 60)[59];
    expect(find(last, 'hay').length).toBeLessThan(6);
});

test('a wasp costs one life, and the next seconds are safe', () => {
    const states = run(garden(put('wasp', 10, 28.5)), 40);
    expect(states[39].counters.lives).toBe(LIVES - 1);
});

test('playing gets further than standing still, and care further than haste', () => {
    const total = (name: keyof typeof players) => {
        const games = playLevels(
            {
                ...levels,
                spec: (s) => levels.spec({ ...s, level: s.level + 7 }),
            },
            players[name],
            3,
        );
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.reduce((sum, { score }) => sum + score, 0);
    };
    expect(total('greedy')).toBeGreaterThan(total('idle'));
    expect(total('keeper')).toBeGreaterThan(total('greedy'));
});
