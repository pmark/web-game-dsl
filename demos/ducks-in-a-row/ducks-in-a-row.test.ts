import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { ducks } from './game';

const SEEDS = [1, 2, 3, 4, 5, 6];
const POND = { x: 9, y: 13 };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const of = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted);

type Player = (now: GameSnapshot) => Point;

/** Collects a row of `size`, then heads home. A guard also chases foxes. */
function leader(size: number, guards: boolean): Player {
    let home = false;
    return (now) => {
        const [mother] = of(now, 'mother');
        const row = of(now, 'duckling');
        if (row.length >= size) home = true;
        if (row.length === 0) home = false;
        const thief = of(now, 'fox').find(
            (fox) =>
                gap(mother.at, fox.at) < 6 &&
                row.some(({ at }) => gap(at, fox.at) < 2.5),
        );
        if (guards && thief) return thief.at;
        const [nearest] = of(now, 'lost')
            .filter(({ at }) => gap(at, POND) > 1)
            .sort((a, b) => gap(a.at, mother.at) - gap(b.at, mother.at));
        return home || !nearest ? POND : nearest.at;
    };
}

function play(player: Player, seed: number) {
    const sim = createSimulation({ ...ducks, seed });
    const states = [sim.snapshot()];
    while (states[states.length - 1].status === 'running')
        states.push(sim.step(player(states[states.length - 1])));
    return states;
}
const wins = (size: number, guards: boolean) =>
    SEEDS.filter((seed) => {
        const states = play(leader(size, guards), seed);
        return states[states.length - 1].status === 'won';
    }).length;

test('long rows and chasing foxes win, and either one alone does not', () => {
    expect(wins(8, true)).toBe(SEEDS.length);
    expect(wins(8, false)).toBeLessThan(SEEDS.length / 2);
    expect(wins(1, true)).toBe(0);
});

test('the row walks in single file and closes up after a loss', () => {
    let longest = 0;
    let losses = 0;
    for (const seed of SEEDS) {
        const states = play(leader(8, false), seed);
        for (const [index, now] of states.entries()) {
            const row = of(now, 'duckling');
            longest = Math.max(longest, row.length);
            const before = states[index - 1];
            if (before && now.counters.eaten > before.counters.eaten) losses++;
            // Steady for a second: no one joined, was eaten or went home.
            const then = states[index - 12];
            if (!then || of(then, 'duckling').length !== row.length) continue;
            if (now.counters.eaten !== then.counters.eaten) continue;
            if (now.counters.score !== then.counters.score) continue;
            const [mother] = of(now, 'mother');
            row.forEach(({ at }, place) =>
                expect(
                    gap(at, (row[place - 1] ?? mother).at),
                ).toBeLessThanOrEqual(1.2 + 1e-9),
            );
        }
    }
    expect(longest).toBeGreaterThanOrEqual(6);
    expect(losses).toBeGreaterThan(10);
});

test('a run repeats exactly', () => {
    expect(play(leader(5, true), 3)).toEqual(play(leader(5, true), 3));
});
