import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { HOME_X, HULL, SEATS, land, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level with only its ground, the lodge and these. */
function field(extra: readonly Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) => /ground|lodge/.test(kind)),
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
    const count = (wanted: string) =>
        now.entities.filter(({ kind }) => kind === wanted).length;
    return { now, seen, count };
}

test('a hiker walks to a copter that lands nearby and climbs in', () => {
    const { count, now } = run(
        field([
            put('copter', HOME_X + 8, 1.2),
            put('waiting', HOME_X + 4, 0.8),
        ]),
        150,
    );
    expect(count('rider')).toBe(1);
    expect(now.counters).toMatchObject({ aboard: 1, hull: HULL });
});

test('only four fit, and the lodge empties the seats', () => {
    const crowd = Array.from({ length: SEATS + 2 }, (_, i) =>
        put('walker', 40 + i / 10, 0.8),
    );
    const full = run(field([put('copter', 40, 1.2), ...crowd]), 40);
    // Those who touch it in the same tick squeeze in together.
    expect(full.count('rider')).toBeGreaterThanOrEqual(SEATS);
    const late = run(
        field([
            put('copter', 40, 1.2),
            ...crowd.slice(0, SEATS),
            put('walker', 45, 0.8),
        ]),
        200,
    );
    expect(late.count('rider')).toBe(SEATS);
    expect(late.count('walker')).toBe(1);
    const home = run(
        field([put('copter', HOME_X, 1.2), put('walker', HOME_X, 0.8)]),
        10,
    );
    expect(home.now.counters).toMatchObject({ home: 1, aboard: 0, score: 10 });
});

test('a yeti below the rotor is buried by its own snowball, then digs itself out', () => {
    // The copter stands on air, so that only the wind and the yeti act.
    const spec = field([put('copter', 60, 9), put('yeti', 60, 1.3)]);
    const hover: GameSpec = {
        ...spec,
        kinds: spec.kinds.map((kind) =>
            kind.id === 'copter' ? { ...kind, gravity: undefined } : kind,
        ),
    };
    const { count, now } = run(hover, 200);
    expect(count('buried')).toBe(1);
    expect(now.counters).toMatchObject({ hull: HULL, score: 15 });
    expect(run(hover, 400).seen).toContain('yeti');
});

test('from the side, a snowball hurts', () => {
    const { now } = run(
        field([put('copter', 60, 4), put('snowball', 60, 4)]),
        3,
    );
    expect(now.counters.hull).toBe(HULL - 1);
});

test('a hiker who waits too long freezes, and the wind frees them', () => {
    const { count } = run(field([put('waiting', 70, 0.8)]), 30 * 45);
    expect(count('snowman')).toBe(1);
    const freed = run(
        field([put('copter', 70, 8), put('snowman', 70, 0.9)]),
        60,
    );
    expect(freed.seen).toContain('walker');
});

test('careful flying gets much further than reckless flying', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBe(1);
    expect(middle('reckless')).toBeLessThan(3);
    expect(middle('keeper')).toBeGreaterThan(4);
});

test('one crash costs one hull, however long it scrapes along', () => {
    const sim = createSimulation(field([put('copter', 60, 14)]));
    // From the crash to just before the safe second is over.
    let since = 0;
    for (let i = 0; i < 200 && since < 25; i++) {
        const { entities, counters } = sim.step();
        if (counters.hull < HULL) since++;
        const target = entities.find(({ kind }) => kind === 'copter')?.id ?? 0;
        // Full power down and to the right, into the hill.
        sim.order({ command: 'fly', target, aim: { x: 0.7, y: 0.7 } });
    }
    expect(since).toBe(25);
    expect(sim.snapshot().counters.hull).toBe(HULL - 1);
});
