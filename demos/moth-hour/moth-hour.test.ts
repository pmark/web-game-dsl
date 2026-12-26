import { playLevels } from '../../src/gamespec/arcade';
import { describeMap } from '../../src/gamespec/map';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { CELL, LIVES, levels, mazeOf, rules } from './spec';

const start = { level: 1, seed: 2, carried: {} };
/** The middle of a cell. */
const cell = (x: number, y: number) => ({
    x: (x + 0.5) * CELL,
    y: (y + 0.5) * CELL,
});
/** The first maze's hedges with only these in it, and pollen far away. */
function garden(extra: readonly Spawn[], level = 1): GameSpec {
    const spec = rules({ ...start, level });
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) => kind === 'hedge'),
            { kind: 'pollen', tick: 0, at: cell(11, 15) },
            ...extra,
        ],
    };
}
const put = (kind: string, x: number, y: number): Spawn => ({
    kind,
    tick: 0,
    at: cell(x, y),
});
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
const count = (state: ReturnType<typeof run>[number], wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted).length;

test('every maze has four lamps, two webs and a way to all of them', () => {
    for (let seed = 0; seed < 6; seed++) {
        const { rows } = mazeOf(seed);
        const report = describeMap(mazeOf(seed), { from: 'P', blocks: ['#'] });
        expect(report).toContain('L lamp: 4');
        expect(report).toContain('D web: 2');
        expect(report).not.toContain('reach');
        // No dead ends: every open cell has at least two ways out.
        rows.forEach((row, y) =>
            [...row].forEach((letter, x) => {
                if (letter === '#') return;
                const ways = [
                    row[x - 1],
                    row[x + 1],
                    rows[y - 1][x],
                    rows[y + 1][x],
                ].filter((next) => next !== '#');
                expect(ways.length).toBeGreaterThan(1);
            }),
        );
    }
});

test('a spider finds its way, bites once and backs off', () => {
    const states = run(garden([put('moth', 1, 1), put('hunter', 1, 6)]), 260);
    const lives = states.map(({ counters }) => counters.lives);
    const bite = lives.indexOf(LIVES - 1);
    expect(bite).toBeGreaterThan(0);
    expect(lives[bite + 60]).toBe(LIVES - 1);
});

test('a lit lamp makes spiders harmless, but only in its glow', () => {
    const spec = garden([put('moth', 1, 1), put('lamp', 1, 1)]);
    const lit = run(spec, 5)[4];
    expect(count(lit, 'lit')).toBe(1);
    expect(count(lit, 'glow')).toBe(1);
    const eaten = run(
        {
            ...spec,
            spawns: [...spec.spawns, { ...put('hunter', 1, 2), tick: 6 }],
        },
        60,
    );
    // It runs about, so the moth has to go after it.
    expect(eaten[59].counters.lives).toBe(LIVES);
    expect(
        eaten[8].entities.find(({ kind }) => kind === 'hunter')?.statuses,
    ).toContain('dazzled');
    const far = run(
        garden([put('moth', 1, 1), put('lit', 11, 1), put('hunter', 1, 3)]),
        60,
    );
    expect(far[59].counters.lives).toBe(LIVES - 1);
});

test('an eaten spider goes home and wakes up in its web', () => {
    const states = run(
        garden([put('moth', 11, 13), put('web', 5, 7), put('lonerHusk', 1, 7)]),
        80,
    );
    expect(count(states[0], 'lonerHusk')).toBe(1);
    expect(count(states[79], 'loner')).toBe(1);
});

test('using the lamps gets further than only flying to pollen', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBe(1);
    expect(middle('keeper')).toBeGreaterThan(middle('greedy'));
});

test('at dusk they go to the corners, and then all turn back to hunt', () => {
    const spec = rules({ ...start, level: 3 });
    const states = run({ ...spec, outcomes: [] }, 216);
    const has = (i: number, status: string) =>
        states[i].entities.filter(({ statuses }) => statuses?.includes(status))
            .length;
    // The moth stands still, so hunger brings out the others: two so far.
    expect(has(100, 'straying')).toBe(2);
    expect(has(215, 'straying')).toBe(0);
    const at = (i: number) =>
        states[i].entities.find(({ kind }) => kind === 'hunter')?.at;
    const turned = [-1, 0, 1, 2, 3, 4].some((by) => {
        const [a, b, c] = [209 + by, 210 + by, 211 + by].map(at);
        return (
            a &&
            b &&
            c &&
            (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) < 0
        );
    });
    expect(states[212].tick).toBe(213);
    expect(turned || has(209, 'about') + has(210, 'about') > 0).toBe(true);
});

test('spiders come out one after another, sooner in later levels', () => {
    const seen = (level: number) => {
        const states = run(rules({ ...start, level }), 300);
        return states.findIndex((state) => count(state, 'loner') > 0);
    };
    // Nobody gathers anything, so each waits until the moth goes hungry.
    expect(seen(1)).toBeGreaterThan(230);
    expect(seen(5)).toBeLessThan(seen(1));
});
