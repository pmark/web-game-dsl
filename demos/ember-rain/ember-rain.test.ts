import { playLevels } from '../../src/gamespec/arcade';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { HOUSES, houseX, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level's rules with only the town and these. */
function sky(extra: readonly Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [...spec.spawns.filter(({ tick }) => tick === 0), ...extra],
    };
}
const count = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted).length;
const still = (kind: string, x: number, y = 10): Spawn => ({
    kind,
    tick: 1,
    at: { x, y },
});

test('a tap bursts there after a moment', () => {
    const sim = createSimulation(sky([still('ember', 9)]));
    sim.step();
    const finger = sim
        .snapshot()
        .entities.find(({ kind }) => kind === 'finger');
    const shots = sim.snapshot().counters.shots;
    sim.order({ command: 'fire', target: finger?.id ?? 0 });
    sim.step({ x: 9, y: 10 });
    expect(sim.snapshot().counters).toMatchObject({
        shots: shots - 1,
        score: 0,
    });
    for (let i = 0; i < 24; i++) sim.step();
    expect(sim.snapshot().counters.score).toBeGreaterThan(0);
});

test('the farther the tap, the longer its rocket takes', () => {
    const ticksTo = (y: number) => {
        const sim = createSimulation(sky([still('ember', 1)]));
        const finger = sim
            .step()
            .entities.find(({ kind }) => kind === 'finger');
        sim.order({ command: 'fire', target: finger?.id ?? 0 });
        let now = sim.step({ x: 14, y });
        while (
            !now.entities.some(({ kind }) => kind === 'burst') &&
            now.tick < 60
        )
            now = sim.step();
        const burst = now.entities.find(({ kind }) => kind === 'burst');
        expect(burst?.at).toEqual({ x: 14, y });
        return now.tick;
    };
    expect(ticksTo(18)).toBeLessThan(12);
    expect(ticksTo(3) - ticksTo(18)).toBeGreaterThan(8);
});

test('two quick taps send two rockets, each to its own place', () => {
    const sim = createSimulation(sky([still('ember', 1)]));
    const finger = sim.step().entities.find(({ kind }) => kind === 'finger');
    const seen = new Set<string>();
    for (const x of [4, 14]) {
        sim.order({ command: 'fire', target: finger?.id ?? 0 });
        sim.step({ x, y: 8 });
    }
    for (let i = 0; i < 30; i++)
        for (const { kind, at } of sim.step().entities)
            if (kind === 'burst') seen.add(`${at.x},${at.y}`);
    expect([...seen].sort()).toEqual(['14,8', '4,8']);
});

test('a tap beside the launcher, or at an edge, bursts too', () => {
    for (const [x, y] of [
        [9, 25.2],
        [9, 24.9],
        [9.4, 24.6],
        [8, 24.2],
        [10.3, 25.5],
        [0.1, 10],
        [17.95, 14],
        [4, 0],
        [3, 28],
    ]) {
        const sim = createSimulation(sky([still('ember', 1)]));
        const finger = sim
            .step()
            .entities.find(({ kind }) => kind === 'finger');
        sim.order({ command: 'fire', target: finger?.id ?? 0 });
        const seen = new Set<string>();
        for (let i = 0; i < 30; i++)
            for (const { kind } of sim.step({ x, y }).entities) seen.add(kind);
        expect(seen).toContain('burst');
        expect(count(sim.snapshot(), 'cross')).toBe(0);
    }
});

test('no cross waits for a rocket that burst at another one', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
        const spec = rules({ ...start, seed, level: 4 });
        const sim = createSimulation(spec);
        const player = players.keeper();
        let now = sim.snapshot();
        while (now.status === 'running') {
            expect(count(now, 'cross')).toBeLessThanOrEqual(
                count(now, 'rocket') +
                    count(now, 'icicle') +
                    count(now, 'mark'),
            );
            now = sim.step(player(now, sim.order, sim.can));
        }
    }
});

test('a popped ember pops the next one', () => {
    const sim = createSimulation(
        sky([still('burst', 5), still('ember', 6), still('ember', 7.8)]),
    );
    for (let i = 0; i < 30; i++) sim.step();
    expect(sim.snapshot().entities.some(({ kind }) => kind === 'ember')).toBe(
        false,
    );
});

test('fire that meets frost turns to steam', () => {
    const sim = createSimulation(sky([still('flame', 8), still('frost', 9)]));
    const seen = new Set<string>();
    for (let i = 0; i < 6; i++)
        for (const { kind } of sim.step().entities) seen.add(kind);
    expect(seen).toContain('steam');
});

test('any blast collects a lantern, and more rockets come', () => {
    const { shots } = createSimulation(sky([])).snapshot().counters;
    for (const blast of ['burst', 'flame']) {
        const sim = createSimulation(
            sky([still(blast, 9), still('crate', 9.5), still('ember', 1, 1)]),
        );
        for (let i = 0; i < 4; i++) sim.step();
        expect(sim.snapshot().counters).toMatchObject({
            score: 50,
            shots: shots + 6,
        });
    }
});

test('a chill lantern gives ten seconds of frost, and a second one more', () => {
    /** Taps at a tick, and says what is seen from then on. */
    const tapAt = (tick: number, second: readonly Spawn[] = []) => {
        const sim = createSimulation(
            sky([
                still('burst', 5),
                still('chill', 5.5),
                still('ember', 1, 1),
                ...second,
            ]),
        );
        const seen = new Set<string>();
        while (sim.snapshot().tick < tick + 30) {
            const now = sim.snapshot();
            const finger = now.entities.find(({ kind }) => kind === 'finger');
            if (now.tick === tick)
                sim.order({ command: 'fire', target: finger?.id ?? 0 });
            for (const { kind } of sim.step({ x: 14, y: 12 }).entities)
                if (now.tick >= tick) seen.add(kind);
        }
        return seen;
    };
    expect(tapAt(10)).toContain('frost');
    // No tap is lost around the moment that it ends.
    for (let tick = 110; tick < 135; tick++)
        expect(tapAt(tick)).toContain('burst');
    expect(tapAt(140)).not.toContain('frost');
    const again = [still('burst', 5), still('chill', 5.5)];
    const later = again.map((spawn) => ({ ...spawn, tick: 80 }));
    expect(tapAt(140, later)).toContain('frost');
});

test('parasols each take one hit, and another lantern mends them', () => {
    const x = houseX(0);
    const sim = createSimulation(
        sky([
            still('burst', 9),
            still('parasol', 9.5),
            still('ember', 17, 1),
            { ...still('ember', x, 21), tick: 10, velocity: { x: 0, y: 0.5 } },
            { ...still('burst', 9), tick: 40 },
            { ...still('parasol', 9.5), tick: 40 },
        ]),
    );
    const shades: number[] = [];
    for (let i = 0; i < 50; i++) {
        shades.push(count(sim.step(), 'shade'));
    }
    expect([shades[8], shades[30], shades[49]]).toEqual([6, 5, 6]);
    expect(count(sim.snapshot(), 'h0')).toBe(1);
});

test('a lost house stays lost, until a third level rebuilds it', () => {
    const houses = (level: number) =>
        rules({ ...start, level, carried: { h1: 0 } }).spawns.filter(
            ({ kind }) => (HOUSES as readonly string[]).includes(kind),
        ).length;
    expect([houses(2), houses(3)]).toEqual([5, 6]);
});

test('aiming ahead gets much further than aiming at them', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBeLessThan(4);
    expect(middle('late')).toBeGreaterThan(middle('masher'));
    expect(middle('keeper')).toBeGreaterThan(2 * middle('late'));
});
