import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { driver, players } from './bot';
import { HULL, START_X, course, land, levels, pace, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level with only its ground, the office, the buggy and these. */
function field(extra: readonly Spawn[] = []): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) =>
                /ground|office|buggy/.test(kind),
            ),
            ...extra,
        ],
    };
}
const put = (kind: string, x: number, above: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y: land(start).at(x) - above },
});
/** Runs it, tapping at some ticks, and keeps every snapshot. */
function run(spec: GameSpec, ticks: number, taps: readonly number[] = []) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, (_, i) => {
        const buggy = sim
            .snapshot()
            .entities.find(({ kind }) => kind === 'buggy');
        if (taps.includes(i))
            sim.order({ command: 'jump', target: buggy?.id ?? 0 });
        return sim.step();
    });
}
type State = ReturnType<typeof run>[number];
const height = ({ entities }: State) => {
    const at = entities.find(({ kind }) => kind === 'buggy')?.at;
    return at ? land(start).at(at.x) - at.y : Number.NaN;
};

test('the buggy keeps to the ground until a tap, and lands again', () => {
    const calm = run(field(), 200);
    expect(Math.max(...calm.slice(5).map(height))).toBeLessThan(2);
    const jump = run(field(), 60, [10]);
    expect(Math.max(...jump.map(height))).toBeGreaterThan(4);
    expect(height(jump[59])).toBeLessThan(1.6);
});

test('a tap just before landing jumps again, but one in the air does not', () => {
    const states = run(field(), 60, [10]);
    const lands = states.findIndex((s, i) => i > 25 && height(s) < 1.1);
    const again = (tap: number) =>
        Math.max(
            ...run(field(), lands + 25, [10, tap])
                .slice(lands + 5)
                .map(height),
        );
    expect(again(lands - 3)).toBeGreaterThan(3);
    expect(again(lands - 20)).toBeLessThan(2);
});

test('a crash costs one hull, and a jump clears the pit', () => {
    const pit = [put('pit', START_X + 14, -0.3)];
    const hull = (taps: number[]) =>
        run(field(pit), 90, taps)[89].counters.hull;
    expect(hull([])).toBe(HULL - 1);
    expect(hull([Math.round(14 / pace(1)) - 20])).toBe(HULL);
});

test('a bomb that lands leaves a pit', () => {
    const drop = (x: number) => run(field([put('bomb', x, 6)]), 200);
    for (const x of [30, 41, 60, 90, 130]) {
        const pit = drop(x)[60].entities.find(({ kind }) => kind === 'pit');
        const deep = pit ? pit.at.y - land(start).at(pit.at.x) : Number.NaN;
        // The others are 0.3 deep.
        expect(Math.abs(deep - 0.3)).toBeLessThan(0.5);
    }
    // Driving over it hurts.
    expect(drop(30)[199].counters.hull).toBe(HULL - 1);
});

test('a moonlet holds the buggy up for longer', () => {
    const above = (extra: Spawn[]) =>
        run(field(extra), 80, [10]).filter((s) => height(s) > 1.6).length;
    expect(above([put('moonlet', START_X + 9, 9)])).toBeGreaterThan(
        above([]) + 4,
    );
});

test('every course leaves room to land between two jumps', () => {
    for (let level = 1; level <= 20; level++)
        for (let seed = 1; seed <= 20; seed++) {
            const xs = course({ level, seed }).map(({ x }) => x);
            for (let i = 1; i < xs.length; i++)
                // A jump lasts about 42 ticks on flat ground.
                expect((xs[i] - xs[i - 1]) / pace(level)).toBeGreaterThan(44);
        }
});

test('good timing gets much further, and has some room to be off', () => {
    const middle = (player: () => ReturnType<typeof players.keeper>) => {
        const games = playLevels(levels, player, 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle(players.idle)).toBe(1);
    expect(middle(players.masher)).toBeLessThan(3);
    expect(middle(driver(16))).toBeGreaterThan(2);
    expect(middle(players.keeper)).toBeGreaterThan(4);
});
