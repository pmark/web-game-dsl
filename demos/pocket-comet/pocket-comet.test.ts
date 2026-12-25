import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { FLICKS, tables } from './game';

const [first] = tables;

/** Plays these flicks, then stops when it is time for one more. */
function play(aims: readonly Point[], { spec } = first) {
    const sim = createSimulation(spec);
    const frames: GameSnapshot[] = [sim.snapshot()];
    const left = [...aims];
    for (;;) {
        const now = frames[frames.length - 1];
        if (now.status !== 'running') return frames;
        // Friction stops everything, so a turn always ends.
        if (now.tick > 3000) throw new Error('It never came to rest');
        const comet = now.entities.find(({ kind }) => kind === 'comet');
        if (now.state === 'aim' && comet && now.counters.flicks > 0) {
            const aim = left.shift();
            if (!aim) return frames;
            sim.order({ command: 'flick', target: comet.id, aim });
        }
        frames.push(sim.step());
    }
}
const end = (aims: readonly Point[], table = first) => {
    const frames = play(aims, table);
    return frames[frames.length - 1];
};
const towards = (turn: number): Point => ({
    x: Math.cos(turn * Math.PI * 2),
    y: Math.sin(turn * Math.PI * 2),
});
const around = Array.from({ length: 48 }, (_, index) => towards(index / 48));

test.each(tables)('$name: picking the best flick each time wins', (table) => {
    const aims: Point[] = [];
    while (end(aims, table).status === 'running') {
        const worth = around.map((aim) => {
            const { counters } = end([...aims, aim], table);
            return counters.moons * 3 + counters.flicks;
        });
        aims.push(around[worth.indexOf(Math.max(...worth))]);
    }
    expect(end(aims, table)).toMatchObject({
        status: 'won',
        counters: { moons: 5 },
    });
    expect(aims.length).toBeGreaterThan(1);
    expect(aims.length).toBeLessThanOrEqual(FLICKS);
    expect(end(aims, table)).toEqual(end(aims, table));
});

test('weak flicks lose, once they are all used', () => {
    const weak = Array.from({ length: 20 }, () => ({ x: 0.2, y: 0 }));
    expect(end(weak)).toMatchObject({
        status: 'lost',
        counters: { flicks: 0, moons: 0 },
    });
});

test('a comet that falls in costs its flick and comes back', () => {
    // Down and to the left, straight at a hole.
    const [start, ...rest] = play([{ x: -0.9, y: 0.4135 }]);
    const id = (now: GameSnapshot) =>
        now.entities.find(({ kind }) => kind === 'comet')?.id;
    const last = rest[rest.length - 1];
    expect(last.state).toBe('aim');
    expect(last.counters.flicks).toBe(FLICKS - 1);
    expect(id(last)).toBeGreaterThan(id(start) ?? 0);
});

test('moons sunk by one flick score more each, and the next starts over', () => {
    for (const aim of around)
        for (const next of around.slice(0, 6)) {
            let before = 0;
            let score = 0;
            for (const flicks of [[aim], [aim, next]]) {
                const { counters } = end(flicks);
                const sunk = counters.moons - before;
                score += 50 * sunk * (sunk + 1);
                before = counters.moons;
                expect(counters.score).toBe(score);
            }
        }
});

test('one flick can sink two moons, by way of the star', () => {
    const lucky = around
        .map((aim) => play([aim]))
        .filter((frames) => {
            const last = frames[frames.length - 1];
            const gone = last.entities.every(({ kind }) => kind !== 'nova');
            return gone && last.counters.moons >= 2;
        });
    expect(lucky.length).toBeGreaterThan(0);
});
