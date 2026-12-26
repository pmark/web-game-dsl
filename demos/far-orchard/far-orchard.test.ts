import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { HOME_X, HULL, land, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level with only its ground, home and these. */
function field(extra: readonly Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) => /ground|home/.test(kind)),
            ...extra,
        ],
    };
}
const put = (kind: string, x: number, above: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y: land(start).at(x) - above },
});
const run = (spec: GameSpec, ticks: number) => {
    const sim = createSimulation(spec);
    for (let i = 0; i < ticks; i++) sim.step();
    return sim.snapshot();
};
const kinds = (spec: GameSpec, ticks: number) =>
    run(spec, ticks).entities.map(({ kind }) => kind);

test('a soft landing is free, and a long fall costs one hull', () => {
    expect(run(field([put('ship', HOME_X, 2)]), 90).counters.hull).toBe(HULL);
    expect(run(field([put('ship', HOME_X, 14)]), 90).counters.hull).toBe(
        HULL - 1,
    );
});

test('nothing falls through the ground', () => {
    const { entities } = run(
        field([put('ship', 50, 12), put('windfall', 70, 12)]),
        400,
    );
    for (const { kind, at } of entities)
        if (/ship|windfall/.test(kind))
            expect(at.y).toBeLessThan(land(start).at(at.x) + 0.5);
});

test('touching fruit takes it along, and home counts each one for more', () => {
    expect(
        kinds(field([put('ship', 40, 3), put('fruit', 40, 3)]), 2),
    ).toContain('cargo');
    const { counters } = run(
        field([put('cargo', HOME_X, 2), put('cargo', HOME_X, 1)]),
        2,
    );
    expect(counters).toMatchObject({ home: 2, score: 30 });
});

test('spit knocks fruit off the line without destroying it', () => {
    const after = kinds(field([put('cargo', 60, 8), put('spit', 60, 8)]), 2);
    expect(after).toContain('windfall');
    expect(after).not.toContain('cargo');
});

test('a moon pulls loose fruit up from below it', () => {
    const y = (spawns: Spawn[]) =>
        run(field(spawns), 30).entities.find(({ kind }) => kind === 'windfall')
            ?.at.y ?? Number.NaN;
    const fruit = put('windfall', 60, 12);
    expect(y([fruit, put('moonlet', 60, 18)])).toBeLessThan(y([fruit]) - 1);
});

test('careful flying gets much further than reckless flying', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBe(1);
    expect(middle('reckless')).toBeLessThan(3);
    expect(middle('keeper')).toBeGreaterThan(3);
});

test('one crash costs one hull, however long it scrapes along', () => {
    const sim = createSimulation(field([put('ship', 60, 14)]));
    // From the crash to just before the safe second is over.
    let since = 0;
    for (let i = 0; i < 200 && since < 25; i++) {
        const { entities, counters } = sim.step();
        if (counters.hull < HULL) since++;
        const target = entities.find(({ kind }) => kind === 'ship')?.id ?? 0;
        // Full power down and to the right, into the hill.
        sim.order({ command: 'fly', target, aim: { x: 0.7, y: 0.7 } });
    }
    expect(since).toBe(25);
    expect(sim.snapshot().counters.hull).toBe(HULL - 1);
});
