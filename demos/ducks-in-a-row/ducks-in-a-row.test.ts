import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point, Spawn } from '../../src/gamespec/spec';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players } from './bot';
import { game } from './game';
import { BREATH, LEVELS, goalOf, specFor } from './spec';

const put = (kind: string, x: number, y: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y },
});
/** The first level with only these in it. */
const meadow = (...spawns: Spawn[]) =>
    createSimulation({ ...specFor(1), spawns });
type Sim = ReturnType<typeof meadow>;
const go = (sim: Sim, ticks: number, to?: Point) => {
    for (let i = 0; i < ticks; i++) sim.step(to);
    return sim.snapshot();
};
const of = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted);
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** Quacks if she has the breath, and says whether she had. */
const quack = (sim: Sim) => {
    const [voice] = of(sim.snapshot(), 'voice');
    if (!voice) return false;
    sim.order({ command: 'quack', target: voice.id });
    return true;
};
const row = [7, 6, 5, 4, 3].map((x) => put('lost', x, 20));

test('ducklings walk in single file, and a long row is worth more', () => {
    const sim = meadow(put('pond', 9, 6), put('mother', 9, 20), ...row);
    go(sim, 25, { x: 2, y: 20 });
    const now = go(sim, 40, { x: 14, y: 20 });
    const line = of(now, 'duckling');
    expect(line).toHaveLength(5);
    line.forEach(({ at }, i) =>
        expect(
            gap(at, (line[i - 1] ?? of(now, 'mother')[0]).at),
        ).toBeLessThanOrEqual(1.15 + 1e-9),
    );
    const home = go(sim, 90, { x: 9, y: 6 });
    expect(home.counters.score).toBe(10 + 20 + 30 + 40 + 50);
});

test('a quack scares a fox, and she needs breath for the next one', () => {
    const sim = meadow(
        put('den', 1.3, 4),
        put('mother', 9, 20),
        put('fox', 9, 16),
    );
    expect(quack(sim)).toBe(true);
    const now = go(sim, 4);
    expect(of(now, 'fox')).toHaveLength(0);
    expect(of(now, 'spooked')).toHaveLength(1);
    expect(of(now, 'mother')[0].statuses).toContain('quacking');
    expect(quack(sim)).toBe(false);
    expect(of(go(sim, 50), 'spooked')).toHaveLength(0);
    expect(BREATH).toBeLessThan(54);
    expect(quack(sim)).toBe(true);
});

test('the row answers in turn, and scares a fox that is too far away for her', () => {
    const answer = (...ducklings: Spawn[]) => {
        const sim = meadow(
            put('den', 1.3, 4),
            put('mother', 9, 20),
            ...ducklings,
            // Behind the end of the row, by the time that she stands still.
            { ...put('fox', 5.6, 20), tick: 57 },
        );
        go(sim, 25, { x: 2, y: 20 });
        go(sim, 32, { x: 14, y: 20 });
        expect(of(sim.snapshot(), 'fox')).toHaveLength(1);
        quack(sim);
        const heard = new Map<number, number>();
        let scared = false;
        for (let tick = 0; tick < 12; tick++) {
            const now = go(sim, 1);
            scared ||= of(now, 'spooked').length > 0;
            for (const { id, statuses } of of(now, 'duckling'))
                if (statuses?.includes('peeping') && !heard.has(id))
                    heard.set(id, tick);
        }
        return { scared, ticks: [...heard.values()] };
    };
    const { scared, ticks } = answer(...row);
    expect(scared).toBe(true);
    expect(ticks).toHaveLength(5);
    expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
    expect(ticks[4]).toBeGreaterThan(ticks[0]);
    expect(answer().scared).toBe(false);
});

test('a peep alone scares a fox', () => {
    const sim = meadow(
        put('den', 1.3, 4),
        put('peep', 9, 20),
        put('fox', 9, 18),
    );
    expect(of(go(sim, 2), 'spooked')).toHaveLength(1);
});

test('a fox carries a duckling off, and drops it when it is scared', () => {
    const caught = () => {
        const sim = meadow(
            put('den', 1.3, 4),
            put('mother', 9, 20),
            put('lost', 7.6, 20),
            put('fox', 4, 20),
        );
        for (let i = 0; i < 40 && !of(sim.snapshot(), 'thief').length; i++)
            sim.step();
        expect(of(sim.snapshot(), 'thief')).toHaveLength(1);
        expect(of(sim.snapshot(), 'duckling')).toHaveLength(0);
        return sim;
    };
    const saved = caught();
    quack(saved);
    const now = go(saved, 4);
    expect(of(now, 'thief')).toHaveLength(0);
    expect(of(now, 'lost')).toHaveLength(1);
    // It comes back to her by itself.
    expect(of(go(saved, 40), 'duckling')).toHaveLength(1);
    expect(saved.snapshot().counters.taken).toBe(0);
    expect(go(caught(), 140).counters.taken).toBe(1);
});

test('a thief drops one duckling, however many scare it at once', () => {
    const sim = meadow(
        put('den', 1.3, 4),
        ...[8, 9, 10].map((x) => put('peep', x, 20)),
        put('thief', 9, 18),
    );
    const now = go(sim, 4);
    expect(of(now, 'lost')).toHaveLength(1);
    expect(of(now, 'spooked')).toHaveLength(1);
});

test('a fox takes one duckling, even from two that it touches at once', () => {
    const sim = meadow(
        put('den', 1.3, 4),
        put('duckling', 9, 20),
        put('duckling', 9.2, 20),
        put('fox', 9, 18.7),
    );
    const now = go(sim, 2);
    expect(of(now, 'thief')).toHaveLength(1);
    expect(of(now, 'duckling')).toHaveLength(1);
});

test('a quack in the tick of a theft still saves the duckling', () => {
    for (let y = 16; y < 18; y += 0.1) {
        const sim = meadow(
            put('den', 1.3, 4),
            put('duckling', 9, 20),
            put('fox', 9, y),
            // Loud at just the time that the fox gets there.
            {
                ...put('quack', 9, 20),
                tick: Math.ceil((20 - 1.35 - y) / 0.2),
            },
        );
        const now = go(sim, 24);
        expect(of(now, 'duckling').length + of(now, 'lost').length).toBe(1);
        expect(of(now, 'spooked').length + of(now, 'thief').length).toBe(1);
    }
});

test('a duckling that was called walks in line like the others', () => {
    const sim = meadow(
        put('mother', 9, 20),
        put('bread', 9, 20),
        ...[5, 6, 7].map((x) => put('lost', x, 20)),
    );
    go(sim, 14);
    const now = go(sim, 16, { x: 17, y: 20 });
    const line = of(now, 'duckling');
    expect(line).toHaveLength(3);
    line.forEach(({ at }, i) =>
        expect(gap(at, (line[i - 1] ?? of(now, 'mother')[0]).at)).toBeCloseTo(
            1.15,
        ),
    );
});

test('stepping out of the pond and back goes on with the same row', () => {
    const sim = meadow(put('pond', 9, 6), put('mother', 9, 20), ...row);
    go(sim, 25, { x: 2, y: 20 });
    while (sim.snapshot().counters.score === 0) sim.step({ x: 9, y: 6 });
    go(sim, 14, { x: 9, y: 20 });
    expect(of(sim.snapshot(), 'duckling').length).toBeGreaterThan(0);
    const home = go(sim, 60, { x: 9, y: 6 });
    expect(home.counters.score).toBe(150);
});

test('bread calls every lost duckling', () => {
    const sim = meadow(
        put('mother', 9, 20),
        put('bread', 9, 20),
        put('lost', 2, 3),
        put('lost', 16, 3),
    );
    expect(of(go(sim, 75), 'duckling')).toHaveLength(2);
});

test('a golden egg makes her a goose that scares foxes without quacking', () => {
    const sim = meadow(
        put('den', 1.3, 4),
        put('mother', 9, 20),
        put('egg', 9, 20),
        put('fox', 9, 16.2),
    );
    const now = go(sim, 4);
    expect(of(now, 'mother')[0].statuses).toContain('goose');
    expect(of(now, 'spooked')).toHaveLength(1);
    expect(of(go(sim, 150), 'mother')[0].statuses ?? []).not.toContain('goose');
});

test('careful play wins, and later levels hardly forgive silence', () => {
    const wins = (name: keyof typeof players, level: number) =>
        runTrials({
            spec: (seed) => specFor(seed, level),
            player: players[name],
            seeds: 8,
        }).won;
    for (const level of [1, 4, LEVELS])
        expect(wins('keeper', level)).toBeGreaterThanOrEqual(7);
    expect(wins('slow', 1)).toBe(8);
    expect(wins('idle', 1)).toBe(0);
    expect(wins('camper', 1)).toBe(0);
    expect(wins('circler', 4)).toBe(0);
    expect(wins('one', 6)).toBe(0);
    expect(wins('silent', LEVELS)).toBeLessThanOrEqual(2);
});

test('each level that the page offers can be won, and asks for more', () => {
    for (let level = 2; level <= LEVELS; level++) {
        const spec = game.next?.(level);
        if (!spec) throw new Error(`No level ${level}`);
        expect(goalOf(level)).toBeGreaterThan(goalOf(level - 1));
        expect(playOut(spec, players.keeper()).result).toBe('won');
    }
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
});

test('a run repeats exactly', () => {
    const run = () => playOut(specFor(3, 4), players.keeper());
    expect(run()).toEqual(run());
});
