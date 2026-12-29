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
/** Skates the hero, or someone else, one way for some ticks, and then lets go. */
function skate(
    spec: GameSpec,
    aim: Point,
    push: number,
    ticks: number,
    who = 'hero',
) {
    const sim = createSimulation(spec);
    const hero = sim.snapshot().entities.find(({ kind }) => kind === who);
    for (let tick = 0; tick < ticks; tick++) {
        if (tick < push)
            sim.order({ command: 'skate', target: hero?.id ?? 0, aim });
        sim.step();
    }
    return sim.snapshot();
}
const right = { x: 1, y: 0 };
const far = ['pup', -7, 0] as const;

test('one shove travels through a row of seals, and all of them fall in', () => {
    const row = ice(
        ['hero', 0, 0],
        ['seal', 3, 0],
        ['seal', 5.2, 0],
        ['seal', 7.4, 0],
        [...far],
    );
    const end = skate(row, right, 14, 90);
    // 10, 20 and 30, because the player's mark went along the row.
    expect(end.counters.score).toBe(60);
    expect(end.counters.lives).toBe(3);
    expect(end.entities.some(({ kind }) => kind === 'seal')).toBe(false);
    // They left fish, back on the ice.
    const fish = end.entities.find(({ kind }) => kind === 'fish');
    expect(
        fish && Math.hypot(fish.at.x - MIDDLE.x, fish.at.y - MIDDLE.y),
    ).toBeLessThan(9.6);
});

test('a seal that is hit hands its speed on to the next one', () => {
    const pair = ice(['hero', -3, 0], ['seal', 0, 0], ['seal', 3, 0], [...far]);
    const seals = skate(pair, right, 4, 30)
        .entities.filter(({ kind }) => kind === 'seal')
        .map(({ at }) => at.x - MIDDLE.x);
    // The second flies off, and the first stays behind. Without `bounce` they go side by side.
    expect(Math.max(...seals)).toBeGreaterThan(6.5);
    expect(Math.min(...seals)).toBeLessThan(2);
});

test('a rival counts only when the player had a part in it', () => {
    const alone = ice(['hero', 0, 0], ['pup', 7, 0], ['pup', -7, 0]);
    const walked = skate(alone, right, 60, 60, 'pup');
    expect(walked.entities.filter(({ kind }) => kind === 'pup').length).toBe(1);
    expect(walked.counters.score).toBe(0);
    const pushed = ice(['hero', 3, 0], ['pup', 6.5, 0], ['pup', -7, 0]);
    expect(skate(pushed, right, 14, 60).counters.score).toBe(60);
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

test('a star makes a giant, who shoves much farther', () => {
    const after = (...more: [string, number, number][]) => {
        const end = skate(
            ice(['hero', -6, 0], ['seal', 0, 0], ['pup', 0, -7], ...more),
            right,
            9,
            20,
        );
        const of = (kind: string) =>
            end.entities.find((one) => one.kind === kind);
        return {
            size: of('hero')?.radius ?? 0,
            far: (of('seal')?.at.x ?? 99) - MIDDLE.x,
        };
    };
    const [plain, giant] = [after(), after(['star', -6, 0])];
    expect(giant.size).toBeGreaterThan(plain.size * 1.5);
    expect(giant.far).toBeGreaterThan(plain.far + 2);
});

test('snowballs knock away who comes near, for the player', () => {
    const around = (...more: [string, number, number][]) =>
        skate(
            ice(['hero', 0, 0], ['seal', 4, 0], ['pup', 0, -8], ...more),
            right,
            0,
            90,
        ).counters.score;
    expect(around()).toBe(0);
    expect(around(['snow', 0, 0])).toBeGreaterThanOrEqual(10);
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
            // On the way there, so that it eats one after the other.
            (_, i) =>
                ['fish', x - aim.x * i * 1.4, y - aim.y * i * 1.4] as [
                    string,
                    number,
                    number,
                ],
        );
        const spec = ice(
            ['hero', x - aim.x * 7, y - aim.y * 7],
            ...feast,
            ['star', x, y],
            ['pup', 7 * aim.y, -7 * aim.x],
        );
        const sim = createSimulation(spec);
        let largest = 0;
        for (let tick = 0; tick < 100; tick++) {
            const hero = sim
                .snapshot()
                .entities.find(({ kind }) => kind === 'hero');
            if (sim.snapshot().counters.lives < 3) break;
            largest = Math.max(largest, hero?.radius ?? 0);
            sim.order({ command: 'skate', target: hero?.id ?? 0, aim });
            sim.step();
        }
        // All four sizes and the star.
        expect(largest).toBeGreaterThan(3.4);
        expect(sim.snapshot().counters.lives).toBe(2);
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

test('rivals start each run with nothing on their mind', () => {
    const run = (rivals: ReturnType<typeof createRivals>, ticks: number) => {
        const sim = createSimulation(specFor(7));
        const given: Order[] = [];
        for (let tick = 0; tick < ticks; tick++) {
            rivals(
                sim.snapshot(),
                (order) => {
                    given.push(order);
                    sim.order(order);
                },
                sim.can,
            );
            sim.step();
        }
        return given;
    };
    const used = createRivals();
    run(used, 95);
    expect(run(used, 60)).toEqual(run(createRivals(), 60));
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
