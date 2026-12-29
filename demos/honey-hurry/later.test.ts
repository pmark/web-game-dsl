import { createSimulation } from '../../src/gamespec/simulation';
import type { Point, Spawn } from '../../src/gamespec/spec';
import { game } from './game';
import { type LaterMeadow, grow } from './later';
import { FIRST } from './spec';

/** Only what a later meadow brings, with whoever is needed to meet it. */
function meadow(
    later: Partial<LaterMeadow>,
    ...others: readonly [kind: string, x: number, y: number, tick?: number][]
) {
    const none = { ...FIRST, things: [] };
    const known = grow(none).spawns.length;
    const spec = grow({ ...none, ...later });
    // `rules` puts its own first, and what is later comes after them.
    const brought = spec.spawns.slice(known);
    const placed = others.map(
        ([kind, x, y, tick = 0]): Spawn => ({ kind, tick, at: { x, y } }),
    );
    return createSimulation({ ...spec, spawns: [...brought, ...placed] });
}
type Sim = ReturnType<typeof meadow>;
const fly = (sim: Sim, to: Point, ticks: number) => {
    for (let i = 0; i < ticks; i++) sim.step(to);
    return sim.snapshot();
};
const count = (now: ReturnType<typeof fly>, wanted: string) =>
    now.entities.filter(({ kind }) => kind === wanted).length;
const swarm = (x: number, y: number, size = 10) =>
    Array.from(
        { length: size },
        (_, i) =>
            ['worker', x + (i % 3), y + Math.floor(i / 3)] as [
                string,
                number,
                number,
            ],
    );

test('a toadstool keeps the load dry, and only while she is under it', () => {
    const wait = (x: number) =>
        fly(
            meadow(
                { toadstools: [{ x: 16, y: 12 }] },
                ['bee', 8, 12],
                ['flower', 10, 12],
                ['flower', 11, 12],
            ),
            { x, y: 12 },
            FIRST.rainEvery + 1,
        ).counters;
    expect(wait(16)).toMatchObject({
        pollen: 2,
        nectar: 4,
        total: 4,
        lost: 0,
        saved: 4,
    });
    expect(wait(12)).toMatchObject({ pollen: 0, nectar: 0, total: 0, lost: 4 });
});

test('a web holds bees back, and a rush tears it for the gold in it', () => {
    const later = { webs: [{ x: 12, y: 12 }] };
    const slow = fly(meadow(later, ['bee', 5, 12]), { x: 20, y: 12 }, 45);
    const free = fly(meadow({}, ['bee', 5, 12]), { x: 20, y: 12 }, 45);
    expect(count(slow, 'web')).toBe(1);
    expect(slow.entities[1].at.x).toBeLessThan(free.entities[0].at.x - 2);
    const torn = fly(
        meadow(later, ['bee', 5, 12], ['jelly', 6, 12]),
        { x: 20, y: 12 },
        30,
    );
    expect(count(torn, 'web')).toBe(0);
    expect(torn.counters.gold).toBe(1);
});

test('wind carries bees its way, after a breeze that shows it', () => {
    const sim = meadow({ wind: { way: 'left', every: 60 } }, ['bee', 16, 12]);
    const shown = fly(sim, { x: 16, y: 12 }, 62);
    expect(count(shown, 'breeze_left')).toBe(1);
    let now = shown;
    for (let i = 0; i < 40; i++) now = sim.step({ way: { x: 0, y: 0 } });
    const bee = now.entities.find(({ kind }) => kind === 'bee');
    expect(bee?.at.x).toBeLessThan(15);
    expect(bee?.at.y).toBeCloseTo(12);
});

test('a hedgehog walks, and does what a bramble does', () => {
    const later = {
        hedgehogs: [{ at: { x: 12, y: 12 }, axis: 'y', speed: 0.02 } as const],
    };
    const to = { x: 20, y: 12 };
    const slow = fly(meadow(later, ['bee', 5, 12.3]), to, 40);
    expect(count(slow, 'dazedBee')).toBe(0);
    expect(slow.entities[0].at.y).toBeGreaterThan(12.5);
    const fast = meadow(later, ['bee', 5, 12], ['jelly', 6, 12]);
    expect(count(fly(fast, to, 20), 'dazedBee')).toBe(1);
});

test('a big bud opens sooner for a bigger swarm', () => {
    const opens = (size: number) => {
        const sim = meadow(
            { buds: [{ x: 12, y: 12 }] },
            ['bee', 5, 12],
            ...swarm(5, 10, size),
        );
        for (let tick = 1; tick < 400; tick++)
            if (!count(fly(sim, { x: 12, y: 12 }, 1), 'bud')) return tick;
        return 400;
    };
    expect(opens(12)).toBeLessThan(opens(5) * 0.75);
    expect(opens(0)).toBe(400);
});

test('a bear keeps the hive shut until workers sting it away', () => {
    const later = { bears: [{ tick: 0, at: { x: 7, y: 12 } }], tough: 4 };
    const alone = meadow(
        later,
        ['hive', 12, 12],
        ['bee', 18, 12],
        ['flower', 17, 12],
    );
    let shut = 0;
    for (let i = 0; i < 100; i++)
        shut += count(fly(alone, { x: 18, y: 18 }, 1), 'raided');
    expect(shut).toBeGreaterThan(50);
    const guarded = meadow(
        later,
        ['hive', 12, 12],
        ['bee', 18, 12],
        ...swarm(16, 11),
    );
    for (let i = 0; i < 160; i++)
        fly(guarded, { x: 11 + 3 * Math.cos(i / 9), y: 12 }, 1);
    const now = guarded.snapshot();
    expect(count(now, 'bear')).toBe(0);
    expect(now.entities.some(({ kind }) => /hive/i.test(kind))).toBe(true);
});

test('a wasp dazes a queen alone, and her workers stop it', () => {
    const later = { wasps: [{ tick: 0, at: { x: 4, y: 12 } }] };
    const stay = { x: 14, y: 12 };
    expect(
        count(fly(meadow(later, ['bee', 14, 12]), stay, 75), 'dazedBee'),
    ).toBe(1);
    const guarded = fly(
        meadow(later, ['bee', 14, 12], ...swarm(9, 10, 14)),
        stay,
        75,
    );
    expect(count(guarded, 'dazedBee')).toBe(0);
    expect(count(guarded, 'wasp')).toBe(0);
});

/** Two swarms side by side, with your queen flying into the other. */
function clash(workers: number, drones: number, ticks: number) {
    const later = {
        rival: { tick: 0, at: { x: 5, y: 12 }, drones, tough: 100, bold: 40 },
    };
    const sim = meadow(later, ['bee', 16, 12], ...swarm(13, 9, workers));
    for (let i = 0; i < ticks; i++) {
        const rival = sim
            .snapshot()
            .entities.find(({ kind }) => kind === 'rival');
        sim.step(rival?.at ?? { x: 16, y: 12 });
    }
    return sim.snapshot();
}

test('the bigger swarm steals bees from the smaller, whoever has it', () => {
    const more = clash(16, 6, 100);
    expect(count(more, 'worker')).toBeGreaterThan(16);
    expect(count(more, 'drone')).toBeLessThan(6);
    const fewer = clash(5, 16, 60);
    expect(count(fewer, 'worker')).toBeLessThan(5);
    expect(count(fewer, 'drone')).toBeGreaterThan(16);
});

test('a beaten rival leaves gold, and all of her bees join yours', () => {
    const now = clash(20, 6, 260);
    expect(count(now, 'rival')).toBe(0);
    expect(count(now, 'drone')).toBe(0);
    expect(count(now, 'worker')).toBeGreaterThanOrEqual(26);
    expect(count(now, 'gold') + now.counters.gold).toBeGreaterThanOrEqual(1);
});

test('her bees daze a queen who meets them alone', () => {
    const seen = [10, 20, 30, 40, 50, 60].map((ticks) =>
        count(clash(0, 8, ticks), 'dazedBee'),
    );
    expect(Math.max(...seen)).toBe(1);
});

test('a drifting hive goes on when it opens, and turns back at the edge', () => {
    const spec = grow({ ...FIRST, things: [], drift: { x: 0.1, y: 0 } });
    const sim = createSimulation(spec);
    const hive = () =>
        sim.snapshot().entities.find(({ kind }) => /hive/i.test(kind));
    const seen = new Set<string>();
    const places: number[] = [];
    for (let i = 0; i < 200; i++) {
        fly(sim, { x: 14, y: 14 }, 1);
        const { kind = '', at = { x: 0 }, statuses } = hive() ?? {};
        seen.add(kind);
        places.push(at.x);
        if (i > 2) expect(statuses).toContain('aloft');
    }
    expect([...seen].sort()).toEqual(['hive', 'openHive']);
    expect(Math.max(...places)).toBeGreaterThan(21);
    expect(places[199]).toBeLessThan(Math.max(...places) - 3);
});

test('everything that a level can bring has a picture', () => {
    const table = game.sprites?.kinds ?? {};
    for (const { id } of game.spec.kinds) expect(table).toHaveProperty([id]);
});
