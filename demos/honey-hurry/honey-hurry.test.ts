import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec } from '../../src/gamespec/spec';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players, specFor } from './bot';
import { game } from './game';
import { RAIN_EVERY, WARNING } from './spec';

const wins = (name: keyof typeof players) =>
    runTrials({ spec: specFor, player: players[name], seeds: 20 }).won;

/** The first day with only the bee, its hive and flowers in a row to its right. */
function row(flowers: number) {
    const spec = specFor(1);
    const only: GameSpec = {
        ...spec,
        spawns: [
            { kind: 'hive', tick: 0, at: { x: 4, y: 12 } },
            { kind: 'bee', tick: 0, at: { x: 8, y: 12 } },
            ...Array.from({ length: flowers }, (_, i) => ({
                kind: 'flower',
                tick: 0,
                at: { x: 10 + i * 1.5, y: 12 },
            })),
        ],
    };
    return createSimulation(only);
}

test('a load of flowers is worth its square, once it is home', () => {
    const sim = row(4);
    for (let i = 0; i < 40; i++) sim.step({ x: 16, y: 12 });
    expect(sim.snapshot().counters).toMatchObject({ nectar: 16, honey: 0 });
    for (let i = 0; i < 60; i++) sim.step({ x: 4, y: 12 });
    expect(sim.snapshot().counters).toMatchObject({ nectar: 0, honey: 16 });
});

test('rain washes off the load, and not the honey at home', () => {
    const sim = row(3);
    let now = sim.snapshot();
    while (now.tick < RAIN_EVERY) now = sim.step({ x: 16, y: 12 });
    expect(now.counters).toMatchObject({ nectar: 0, lost: 9, honey: 0 });
});

test('the clouds come well before the rain', () => {
    let seen = 0;
    playOut(specFor(1), (now) => {
        if (!seen && now.entities.some(({ kind }) => kind === 'cloud'))
            seen = now.tick;
        return undefined;
    });
    expect(RAIN_EVERY - seen).toBeGreaterThanOrEqual(WARNING - 1);
});

test('small loads never win, and watching the sky wins most often', () => {
    expect(wins('idle')).toBe(0);
    expect(wins('three')).toBe(0);
    expect(wins('keeper')).toBeGreaterThan(wins('greedy'));
    expect(wins('keeper')).toBeGreaterThanOrEqual(17);
});

test('there are ten days, and each can be won', () => {
    const days = Array.from({ length: 11 }, (_, i) => game.next?.(i + 1));
    expect(days[10]).toBeUndefined();
    for (const day of days.slice(1, 10)) {
        const won = Object.values(players).some(
            (player) => day && playOut(day, player()).end.status === 'won',
        );
        expect(won).toBe(true);
    }
});
