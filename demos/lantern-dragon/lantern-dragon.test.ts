import { playLevels } from '../../src/gamespec/arcade';
import { createPilot } from '../../src/gamespec/pilot';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { HEARTS, levels, needed, pilot, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
const HEAD = { x: 12, y: 31 };
/** The first level's rules with only the dragon, and these. */
function night(extra: readonly Spawn[], counters = {}): GameSpec {
    const spec = rules({ ...start, carried: counters });
    return {
        ...spec,
        spawns: [
            { kind: 'head', tick: 0, at: HEAD },
            ...extra,
            ...spec.spawns.filter(({ kind }) => kind === 'gate'),
        ],
    };
}
const put = (kind: string, x: number, y: number): Spawn => ({
    kind,
    tick: 0,
    at: { x, y },
});
/** Plays with a stick that depends on the tick. */
function run(
    spec: GameSpec,
    ticks: number,
    stick: (tick: number) => Point | undefined = () => undefined,
) {
    const sim = createSimulation(spec);
    const dragon = createPilot(pilot);
    let now = sim.snapshot();
    return Array.from({ length: ticks }, (_, tick) => {
        dragon.steer(now, stick(tick), sim.order);
        now = sim.step();
        return now;
    });
}
const count = (state: ReturnType<typeof run>[number], wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted).length;
/** Lanterns straight ahead, one after another. */
const row = (kinds: readonly string[], from = 25) =>
    kinds.map((kind, i) => put(kind, HEAD.x, from - i * 1.5));

test('lanterns join the end of the line without a bite', () => {
    const states = run(night(row(['fire', 'wind', 'frost'])), 110);
    const end = states[109];
    const at = (kind: string) =>
        end.entities.find((entity) => entity.kind === kind)?.at.y ?? 0;
    expect(end.counters).toMatchObject({ hearts: HEARTS, score: 30 });
    expect(at('neck')).toBeLessThan(at('ember'));
    expect(at('ember')).toBeLessThan(at('gust'));
    expect(at('gust')).toBeLessThan(at('chill'));
});

test('a long dragon that turns in a circle bites itself, once', () => {
    const spec = night(row(['fire', 'wind', 'fire', 'wind', 'fire']));
    const states = run(spec, 170, (tick) => {
        const way = Math.max(0, tick - 100) * 0.13 - Math.PI / 2;
        return { x: Math.cos(way), y: Math.sin(way) };
    });
    const hearts = states.map(({ counters }) => counters.hearts);
    const bite = hearts.indexOf(HEARTS - 1);
    expect(bite).toBeGreaterThan(100);
    expect(hearts[bite + 25]).toBe(HEARTS - 1);
});

test('ink puts out a lantern, and frost turns it into a snack', () => {
    const plain = run(night([...row(['wind']), put('blot', 12, 38)]), 1);
    expect(count(plain[0], 'blot')).toBe(1);
    const lost = run(night([put('gust', 4, 10), put('blot', 5, 10)]), 3);
    expect(count(lost[2], 'gust') + count(lost[2], 'blot')).toBe(0);
    const cold = run(night([put('chill', 4, 10), put('blot', 6.9, 10)]), 8);
    expect(count(cold[7], 'icicle')).toBe(1);
    const eaten = run(night([put('icicle', HEAD.x, 28)]), 20);
    expect(eaten[19].counters).toMatchObject({ score: 50, hearts: HEARTS });
});

test('fire that goes through wind hits twice as hard', () => {
    const hits = (extra: readonly Spawn[]) => {
        const far = { kind: 'spark', tick: 0, at: { x: 4, y: 10 } };
        const states = run(
            night([
                { ...far, velocity: { x: 0.4, y: 0 } },
                put('blot', 9, 10),
                ...extra,
            ]),
            24,
        );
        return count(states[23], 'blot') === 0;
    };
    expect(hits([])).toBe(false);
    expect(hits([put('breeze', 4, 10)])).toBe(true);
});

test('the gate opens for a long line, and each lantern is worth more', () => {
    const enough = needed(1);
    const spec = night(row(Array.from({ length: enough }, () => 'wind')));
    const states = run(spec, 400);
    const opened = states.findIndex((s) => count(s, 'gate') === 1);
    expect(opened).toBeGreaterThan(0);
    const end = states[399];
    expect(end.status).toBe('won');
    // 10 for each lantern, and then 10, 20, 30 and so on.
    expect(end.counters.score).toBe(
        10 * enough + (10 * enough * (enough + 1)) / 2,
    );
});

test('looking ahead gets much further than going straight for it', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBe(1);
    expect(middle('greedy')).toBeLessThan(5);
    expect(middle('keeper')).toBeGreaterThan(5);
});
