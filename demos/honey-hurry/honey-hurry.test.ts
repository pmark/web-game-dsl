import { burstsFor } from '../../src/gamespec/bursts';
import { createSimulation } from '../../src/gamespec/simulation';
import { soundsFor } from '../../src/gamespec/sound';
import type { Point, Spawn } from '../../src/gamespec/spec';
import { playOut, runTrials } from '../../src/gamespec/trials';
import { players, specFor } from './bot';
import { game } from './game';
import { FIRST, GOLD, LEVELS, WARNING, meadowFor, rules } from './spec';

const RAIN_EVERY = FIRST.rainEvery;

const put = (kind: string, x: number, y: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y },
});
/** The first level with only these in it. */
const meadow = (...spawns: Spawn[]) =>
    createSimulation({ ...specFor(1), spawns });
const fly = (sim: ReturnType<typeof meadow>, to: Point, ticks: number) => {
    for (let i = 0; i < ticks; i++) sim.step(to);
    return sim.snapshot();
};
const count = (now: ReturnType<typeof fly>, wanted: string) =>
    now.entities.filter(({ kind }) => kind === wanted).length;

const row = [10, 11.5, 13, 14.5].map((x) => put('flower', x, 12));

test('every flower turns out a bee, and a load is worth its square', () => {
    const sim = meadow(put('hive', 3, 12), put('bee', 8, 12), ...row);
    const full = fly(sim, { x: 16, y: 12 }, 40);
    expect(count(full, 'worker')).toBe(4);
    expect(full.counters).toMatchObject({ nectar: 16, honey: 0 });
    // Workers may pass the hive with it. Only the queen delivers.
    const home = fly(sim, { x: 3, y: 12 }, 70);
    expect(home.counters).toMatchObject({ nectar: 0, honey: 16 });
});

test('a worker at the hive brings nothing home', () => {
    const sim = meadow(
        put('hive', 3, 12),
        put('bee', 14, 20),
        put('worker', 8, 12),
        put('flower', 6.5, 12),
    );
    for (let i = 0; i < 25; i++) sim.step({ way: { x: -1, y: 0 } });
    const now = sim.snapshot();
    expect(now.counters).toMatchObject({ nectar: 1, honey: 0 });
    expect(
        now.entities.some(
            ({ kind, at }) => kind === 'worker' && Math.abs(at.x - 3) < 2,
        ),
    ).toBe(true);
});

test('the hive opens for the queen, and asks for her when workers come alone', () => {
    const sim = meadow(
        put('hive', 3, 12),
        put('bee', 14, 12),
        put('worker', 7, 12),
    );
    const hive = () =>
        sim.snapshot().entities.find(({ kind }) => /hive/i.test(kind));
    fly(sim, { x: 3, y: 12 }, 10);
    expect(hive()?.kind).toBe('hive');
    expect(hive()?.statuses).toContain('asking');
    fly(sim, { x: 3, y: 12 }, 30);
    expect(hive()?.kind).toBe('openHive');
    fly(sim, { x: 14, y: 12 }, 40);
    expect(hive()?.kind).toBe('hive');
});

test('the swarm leaves the queen some room', () => {
    const sim = meadow(
        put('bee', 12, 12),
        ...Array.from({ length: 30 }, (_, i) =>
            put('worker', 6 + (i % 6) * 2, 6 + Math.floor(i / 6) * 2.5),
        ),
    );
    const { entities } = fly(sim, { x: 12, y: 12 }, 80);
    const nearest = Math.min(
        ...entities
            .filter(({ kind }) => kind === 'worker')
            .map(({ at }) => Math.hypot(at.x - 12, at.y - 12)),
    );
    expect(nearest).toBeGreaterThan(2);
});

test('a golden flower counts as several', () => {
    const now = fly(
        meadow(put('bee', 8, 12), put('gold', 10, 12)),
        { x: 12, y: 12 },
        20,
    );
    expect(now.counters.nectar).toBe(GOLD ** 2);
});

test('the swarm parts around a stone', () => {
    const bees = [10.5, 11.7, 12.9, 14.1].map((y) => put('worker', 4, y));
    const sim = meadow(...bees, put('stone', 10, 12.2));
    let nearest = 9;
    for (let i = 0; i < 80; i++) {
        const { entities } = sim.step({ way: { x: 1, y: 0 } });
        for (const { kind, at } of entities)
            if (kind === 'worker')
                nearest = Math.min(nearest, Math.hypot(at.x - 10, at.y - 12.2));
    }
    expect(nearest).toBeGreaterThan(1.7);
    const beyond = sim
        .snapshot()
        .entities.filter(({ kind, at }) => kind === 'worker' && at.x > 13);
    expect(beyond).toHaveLength(4);
});

test('brambles daze only bees in a rush, and for a while', () => {
    const into = (...more: Spawn[]) =>
        meadow(put('bee', 5, 12), put('bramble', 12, 12.3), ...more);
    const slow = fly(into(), { x: 12, y: 12 }, 60);
    expect(count(slow, 'dazedBee')).toBe(0);
    const sim = into(put('jelly', 6.5, 12));
    expect(count(fly(sim, { x: 12, y: 12 }, 30), 'dazedBee')).toBe(1);
    const later = fly(sim, { x: 5, y: 12 }, 60);
    expect(count(later, 'dazedBee')).toBe(0);
    expect(count(later, 'bee')).toBe(1);
});

test.each(['bee', 'worker'])('a dazed %s is seen and heard', (kind) => {
    const spec = {
        ...specFor(1),
        spawns: [
            put(kind, 5, 12),
            put('jelly', 6.5, 12),
            put('bramble', 12, 12.3),
        ],
    };
    const sim = createSimulation(spec);
    let bursts = 0;
    let sounds = 0;
    for (let i = 0; i < 30; i++) {
        const before = sim.snapshot();
        const after = sim.step({ x: 12, y: 12 });
        bursts += burstsFor(
            spec,
            game.bursts ?? { bursts: {}, cues: [] },
            before,
            after,
        ).filter(({ burst }) => burst === 'dazed').length;
        sounds += soundsFor(spec, game.sound?.cues ?? [], before, after).filter(
            (sound) => sound === 'daze',
        ).length;
    }
    expect([bursts, sounds]).toEqual([1, 1]);
});

test('a bell rings when the load is enough, and again if rain took it', () => {
    // Four flowers are worth 16, and 484 are home already.
    const base = specFor(1);
    const spec = {
        ...base,
        counters: { ...base.counters, honey: 484, total: 484 },
        spawns: [
            put('hive', 3, 12),
            put('bee', 8, 12),
            ...row,
            ...row.map((flower) => ({ ...flower, tick: RAIN_EVERY + 5 })),
        ],
    };
    const sim = createSimulation(spec);
    const rung: { tick: number; nectar: number; honey: number }[] = [];
    let calls = 0;
    let now = sim.snapshot();
    const go = (x: number, ticks: number) => {
        for (let i = 0; i < ticks && now.status === 'running'; i++) {
            const before = now;
            now = sim.step({ x, y: 12 });
            const { nectar, honey } = now.counters;
            if (
                soundsFor(spec, game.sound?.cues ?? [], before, now).includes(
                    'bell',
                )
            )
                rung.push({ tick: now.tick, nectar, honey });
            calls += burstsFor(
                spec,
                game.bursts ?? { bursts: {}, cues: [] },
                before,
                now,
            ).filter(({ burst }) => burst === 'call').length;
        }
    };
    go(16, 100);
    expect(rung).toMatchObject([{ nectar: 16, honey: 484 }]);
    expect(calls).toBeGreaterThan(1);
    go(16, RAIN_EVERY + 1 - now.tick);
    expect(now).toMatchObject({ state: 'gather', counters: { total: 484 } });
    go(8, 40);
    go(16, 60);
    expect(rung).toHaveLength(2);
    go(3, 100);
    expect(now.status).toBe('won');
    expect(rung).toHaveLength(2);
});

test('rain washes off the load, after clouds that come well before it', () => {
    const washed = fly(
        meadow(put('bee', 8, 12), ...row),
        { x: 16, y: 12 },
        RAIN_EVERY,
    );
    expect(washed.counters).toMatchObject({ nectar: 0, lost: 16 });
    const clouds = specFor(1).spawns.filter(({ kind }) => kind === 'cloud');
    expect(RAIN_EVERY - clouds[0].tick).toBe(WARNING);
});

test('watching the sky wins more often than any habit', () => {
    const wins = (name: keyof typeof players) =>
        runTrials({
            spec: (seed) => rules({ ...FIRST, seed }),
            player: players[name],
            seeds: 10,
        }).won;
    expect(wins('idle')).toBe(0);
    expect(wins('one')).toBe(0);
    const keeper = wins('keeper');
    expect(keeper).toBeGreaterThanOrEqual(8);
    expect(keeper).toBeGreaterThan(wins('circler'));
}, 180_000);

test('every level asks for more honey, and a watchful player can win it', () => {
    let goal = 0;
    for (let level = 1; level <= LEVELS; level++) {
        const spec = rules(meadowFor(level));
        expect(spec.counters.goal).toBeGreaterThan(goal);
        goal = spec.counters.goal;
        const { result } = playOut(spec, players.keeper());
        expect([level, result]).toEqual([level, 'won']);
    }
    expect(game.next?.(LEVELS + 1)).toBeUndefined();
}, 180_000);
