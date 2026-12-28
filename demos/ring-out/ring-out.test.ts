import { type Order, createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { runTrials } from '../../src/gamespec/trials';
import { players, specFor as testedFor } from './bot';
import { game } from './game';
import { createRivals } from './rival';
import { LEVELS, MIDDLE, SEA, specFor } from './spec';

/** The real rules with only these things on the ice. */
function ice(...things: [kind: string, x: number, y: number][]): GameSpec {
    const spec = specFor(1);
    const put = (kind: string, at: Point): Spawn => ({ kind, tick: 0, at });
    return {
        ...spec,
        spawns: [
            ...SEA.map((at) => put('sea', at)),
            ...things.map(([kind, x, y]) =>
                put(kind, { x: MIDDLE.x + x, y: MIDDLE.y + y }),
            ),
        ],
    };
}
/** Skates the hero one way for some ticks, and then lets go. */
function skate(spec: GameSpec, aim: Point, push: number, ticks: number) {
    const sim = createSimulation(spec);
    const hero = sim.snapshot().entities.find(({ kind }) => kind === 'hero');
    for (let tick = 0; tick < ticks; tick++) {
        if (tick < push)
            sim.order({ command: 'skate', target: hero?.id ?? 0, aim });
        sim.step();
    }
    return sim.snapshot();
}
const right = { x: 1, y: 0 };
const far = ['pup', -7, 0] as const;

test('one shove travels through a row of seals, and the last one falls in', () => {
    const row = ice(
        ['hero', 0, 0],
        ['seal', 3, 0],
        ['seal', 5.2, 0],
        ['seal', 7.4, 0],
        [...far],
    );
    const end = skate(row, right, 6, 90);
    expect(end.counters.score).toBeGreaterThanOrEqual(10);
    expect(end.counters.lives).toBe(3);
    expect(
        end.entities.filter(({ kind }) => kind === 'seal').length,
    ).toBeLessThan(3);
    // It left a fish, back on the ice.
    const fish = end.entities.find(({ kind }) => kind === 'fish');
    expect(
        fish && Math.hypot(fish.at.x - MIDDLE.x, fish.at.y - MIDDLE.y),
    ).toBeLessThan(9.6);
});

test('several in a row score more than the same ones apart', () => {
    const two = ice(
        ['hero', 0, 0],
        ['seal', 5, 1.1],
        ['seal', 5, -1.1],
        [...far],
    );
    // 10 for the first and 20 for the second.
    expect(skate(two, right, 14, 90).counters.score).toBe(30);
});

test('every fish makes whoever eats it larger, up to a limit', () => {
    const sizes = [0, 1, 4, 5].map((count) => {
        const meal = Array.from(
            { length: count },
            (_, i) => ['fish', -3 + i * 1.4, 0] as [string, number, number],
        );
        const end = skate(
            ice(['hero', -5, 0], ...meal, ['pup', 0, -7]),
            right,
            13,
            29,
        );
        return end.entities.find(({ kind }) => kind === 'hero')?.radius ?? 0;
    });
    expect(sizes[1]).toBeGreaterThan(sizes[0]);
    expect(sizes[2]).toBeGreaterThan(sizes[1] * 1.3);
    expect(sizes[3]).toBe(sizes[2]);
});

test('a horn blows the rivals away and spares the player', () => {
    const end = skate(
        ice(['hero', 0, 0], ['horn', 0.5, 0], ['bull', 5.5, 0]),
        right,
        0,
        60,
    );
    expect(end.status).toBe('won');
    expect(end.counters.lives).toBe(3);
});

test('growing never keeps anyone from falling in, whichever way they go', () => {
    for (const [x, y] of [
        [0, 6],
        [-6, 0],
        [4.3, 4.3],
    ]) {
        const aim = { x: x / 6.1, y: y / 6.1 };
        const feast = Array.from(
            { length: 5 },
            () => ['fish', x, y] as [string, number, number],
        );
        const end = skate(
            ice(['hero', x, y], ...feast, ['star', x, y], ['pup', -x, -y]),
            aim,
            60,
            60,
        );
        expect(end.counters.lives).toBe(2);
    }
});

test('a rival glares for a moment before it charges', () => {
    const sim = createSimulation(ice(['hero', 5, 0], ['bull', 0, 0]));
    const rivals = createRivals();
    let glared = 0;
    let charged = false;
    for (let tick = 0; tick < 120 && !charged; tick++) {
        const now = sim.snapshot();
        const orders: Order[] = [];
        rivals(now, (order) => orders.push(order), sim.can);
        for (const order of orders) sim.order(order);
        const bull = now.entities.find(({ kind }) => kind === 'bull');
        const next = sim.step().entities.find(({ kind }) => kind === 'bull');
        if (!bull || !next) break;
        const speed = Math.hypot(next.at.x - bull.at.x, next.at.y - bull.at.y);
        charged = speed > 0.38;
        if (bull.statuses?.includes('angry') && !charged) glared++;
    }
    expect(charged).toBe(true);
    // At 20 ticks a second, longer than people need to react.
    expect(glared).toBeGreaterThanOrEqual(12);
});

test('the same level and the same moves play the same', () => {
    const ends = [1, 2].map(() =>
        runTrials({
            spec: () => specFor(7),
            player: players.champion,
            seeds: 1,
        }),
    );
    expect(ends[0]).toEqual(ends[1]);
});

test('the first level is kind, and doing nothing never wins one', () => {
    const first = { spec: (seed: number) => specFor(1, seed), seeds: 8 };
    expect(runTrials({ ...first, player: players.slow }).won).toBe(8);
    for (let level = 1; level <= LEVELS; level++)
        expect(
            runTrials({
                spec: () => specFor(level),
                player: players.idle,
                seeds: 1,
            }),
        ).toMatchObject({ lost: 1, stuck: 0 });
});

test('thinking pays on the later levels, and every round ends', () => {
    const of = (player: keyof typeof players) =>
        runTrials({ spec: testedFor, player: players[player], seeds: 20 });
    const [champion, rusher] = [of('champion'), of('rusher')];
    expect(champion.won).toBeGreaterThanOrEqual(15);
    expect(rusher.won).toBeLessThanOrEqual(champion.won - 4);
    expect(champion.stuck + rusher.stuck).toBe(0);
});

test('every level has its rules, and there is one after each but the last', () => {
    for (let level = 2; level <= LEVELS; level++)
        expect(() =>
            createSimulation(game.next?.(level) as GameSpec),
        ).not.toThrow();
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
});
