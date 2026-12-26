import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { FLOCK, HULL, land, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level with only its ground, a ship far away and these. */
function field(extra: readonly Spawn[], ship = 65): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) => /ground|sky/.test(kind)),
            { kind: 'ship', tick: 0, at: { x: ship, y: 10 } },
            ...extra,
        ],
    };
}
const put = (kind: string, x: number, above: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y: land(start).at(x) - above },
});
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    const seen = new Set<string>();
    for (let i = 0; i < ticks; i++)
        for (const { kind } of sim.step().entities) seen.add(kind);
    const now = sim.snapshot();
    return {
        now,
        seen,
        has: (kind: string) => now.entities.some((e) => e.kind === kind),
    };
}

test('a saucer lifts a lamb, gets away with it, and a ram comes back', () => {
    const spec = field([put('lamb', 110, 0.9), put('saucer', 110, 9)]);
    expect(run(spec, 100).has('laden')).toBe(true);
    const { now, seen } = run(spec, 330);
    expect(seen).toContain('ram');
    expect(now.counters.flock).toBe(FLOCK - 1);
});

test('a saucer that takes two lambs at once loses neither', () => {
    const spot = { kind: 'saucer', tick: 0, at: { x: 100, y: 20 } };
    const lamb = (x: number) => ({ kind: 'lamb', tick: 0, at: { x, y: 20 } });
    const { now } = run(field([spot, lamb(99), lamb(101)], 5), 3);
    const kinds = now.entities.map(({ kind }) => kind);
    expect(kinds.filter((kind) => /laden|lamb/.test(kind)).sort()).toEqual([
        'laden',
        'lamb',
    ]);
});

test('shooting a saucer frees the lamb inside', () => {
    const { has, now } = run(
        field([{ kind: 'laden', tick: 0, at: { x: 72, y: 10 } }]),
        25,
    );
    expect(has('lamb')).toBe(true);
    expect(now.counters).toMatchObject({ flock: FLOCK, score: 30 });
});

test('a lamb survives a short fall, but not a long one', () => {
    expect(run(field([put('lamb', 110, 5)]), 150).has('lamb')).toBe(true);
    const { has, now } = run(field([put('lamb', 110, 20)]), 150);
    expect(has('lamb')).toBe(false);
    expect(now.counters.flock).toBe(FLOCK - 1);
});

test('the ship catches a falling lamb and sets it down on the grass', () => {
    const fall = { kind: 'lamb', tick: 0, at: { x: 65, y: 5 } };
    expect(run(field([fall]), 60).has('towed')).toBe(true);
    const { has, now } = run(field([put('towed', 110, 0.5)]), 3);
    expect(has('lamb')).toBe(true);
    expect(now.counters.score).toBe(25);
});

test('the gun is quiet until a saucer or a ram is near', () => {
    const fired = (x: number) =>
        run(field([{ kind: 'laden', tick: 0, at: { x, y: 10 } }]), 12).seen.has(
            'bolt',
        );
    expect([fired(100), fired(78), fired(52)]).toEqual([false, true, true]);
});

test('a beam bends shots that pass by', () => {
    const height = (more: Spawn[]) => {
        const sim = createSimulation(field(more));
        for (let i = 0; i < 16; i++) sim.step();
        return Math.min(
            ...sim
                .snapshot()
                .entities.filter(({ kind }) => kind === 'bolt')
                .map(({ at }) => at.y),
        );
    };
    // One with a lamb inside has no beam.
    expect(height([{ kind: 'laden', tick: 0, at: { x: 73, y: 4 } }])).toBe(10);
    expect(
        height([{ kind: 'saucer', tick: 0, at: { x: 73, y: 4 } }]),
    ).toBeLessThan(9.9);
});

test('saucers come from both sides of the seam', () => {
    const { now } = run(field([put('ram', 120, 12)], 5), 120);
    expect(now.counters.hull).toBe(HULL - 1);
});

test('saving lambs gets much further than just hunting', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBeLessThan(4);
    expect(middle('keeper')).toBeGreaterThan(1.5 * middle('reckless'));
});
