import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { FLOOR, LIVES, TOYS, band, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
const put = (kind: string, x: number, y: number, tick = 0): Spawn => ({
    kind,
    tick,
    at: { x, y },
});
/** The shop with only the cannon in it, and what a test needs. */
function shop(...extra: Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            ...spec.spawns.filter(({ kind }) =>
                ['cannon', 'sight', 'line', 'shelf'].includes(kind),
            ),
            ...extra,
        ],
    };
}
function run(spec: GameSpec, ticks: number, pointer?: Point) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step(pointer));
}
type State = ReturnType<typeof run>[number];
const find = (state: State, wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted);

test('every band has drummers and players, and bands grow', () => {
    for (let level = 1; level <= 12; level++) {
        const all = band({ level, seed: level, carried: {} }).flat();
        expect(all).toContain('drummer');
        expect(all).toContain('trumpeter');
        for (const kind of all) expect(TOYS).toContain(kind);
    }
    const size = (level: number) => band({ ...start, level }).flat().length;
    expect(size(9)).toBeGreaterThan(size(1));
});

test('the cannon only shoots at what is above it', () => {
    const corks = (x: number) =>
        run(shop(put('tuba', x, 10)), 60).some(
            (state) => find(state, 'cork').length > 0,
        );
    expect(corks(10)).toBe(true);
    expect(corks(3)).toBe(false);
});

test('a toy that is hit flies up, and can be caught for points', () => {
    const states = run(shop(put('trumpeter', 10, 14), put('tuba', 2, 5)), 260, {
        x: 11.3,
        y: FLOOR,
    });
    const up = states.flatMap((state) => find(state, 'trumpeterLoose'));
    expect(up.length).toBeGreaterThan(0);
    expect(Math.min(...up.map(({ at }) => at.y))).toBeLessThan(12.5);
    const caught = run(
        shop(put('drummerLoose', 10, 20), put('tuba', 2, 5)),
        60,
    );
    expect(caught[59].counters.score).toBe(50);
});

test('loose toys knock others loose, but not always', () => {
    const wall = Array.from({ length: 8 }, (_, i) =>
        put('trumpeter', 2 + 2 * i, 12),
    );
    const hits = wall.map(({ at }) => put('drummerLoose', at.x, at.y - 1.6));
    const left = find(run(shop(...wall, ...hits), 6)[5], 'trumpeter').length;
    expect(left).toBeLessThan(8);
    expect(left).toBeGreaterThan(0);
});

test('a drummer makes the whole band quicker', () => {
    const pace = (...kinds: string[]) => {
        const states = run(
            shop(...kinds.map((kind, i) => put(kind, 4 + 2 * i, 6))),
            10,
        );
        return states[9].entities[4].at.x - states[8].entities[4].at.x;
    };
    expect(pace('trumpeter', 'drummer', 'trumpeter')).toBeGreaterThan(
        1.4 * pace('trumpeter', 'trumpeter', 'trumpeter'),
    );
});

test('a note costs one life, and the next seconds are safe', () => {
    const states = run(
        shop(
            put('tuba', 2, 5),
            ...[0, 10, 20].map((tick) => ({
                ...put('note', 10, 24, tick),
                velocity: { x: 0, y: 0.3 },
            })),
        ),
        50,
    );
    expect(states[49].counters.lives).toBe(LIVES - 1);
});

test('a key winds the cannon up for two more corks', () => {
    const [, , last] = [
        ...run(shop(put('key', 10, 26), put('tuba', 10, 8)), 3),
    ];
    expect(find(last, 'cannon')[0].statuses).toContain('wound');
    const states = run(shop(put('key', 10, 26), put('tuba', 10, 8)), 25);
    expect(find(states[24], 'cork').length).toBeGreaterThanOrEqual(3);
});

test('the band wins at the line', () => {
    const states = run(shop(put('tuba', 2, 24.5)), 3);
    expect(states[2].status).toBe('lost');
});

test('playing gets further than standing still, and catching and dodging further still', () => {
    const total = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 3);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.reduce((sum, { score }) => sum + score, 0);
    };
    expect(total('greedy')).toBeGreaterThan(total('idle'));
    expect(total('keeper')).toBeGreaterThan(total('greedy'));
});
