import { createSimulation } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { game, rows } from './game.js';

test('nothing gets through a wall', () => {
    const sealed = [
        '...........',
        '.#########.',
        '.#bP....b#.',
        '.#..#....#.',
        '.#b....b.#.',
        '.#########.',
        '..........g',
    ];
    const endless = { type: 'tick', atLeast: 1e6 } as const;
    const sim = createSimulation({
        ...game(sealed),
        outcomes: [{ result: 'lost', when: endless }],
    });
    for (let tick = 0; tick < 3000; tick++) {
        const leg = Math.floor(tick / 30);
        const { entities } = sim.step({ x: (leg * 7) % 11, y: (leg * 3) % 7 });
        for (const { kind, at } of entities) {
            if (kind !== 'hero' && kind !== 'beetle') continue;
            // The centers of the walls around the room.
            expect(at.x).toBeGreaterThan(1.5);
            expect(at.x).toBeLessThan(9.5);
            expect(at.y).toBeGreaterThan(1.5);
            expect(at.y).toBeLessThan(5.5);
        }
    }
});

test('a beetle lured through fire and bog burns away', () => {
    const drawing = ['........', 'P..~~^b.', '........', '.......g'];
    const sim = createSimulation(game(drawing));
    const waiting: Point = { x: 0.5, y: 1.5 };
    const alive = () =>
        sim.snapshot().entities.some(({ kind }) => kind === 'beetle');
    for (let tick = 0; tick < 120 && alive(); tick++) sim.step(waiting);
    expect(alive()).toBe(false);
    expect(sim.snapshot().counters.hearts).toBe(3);
});

/** Walks the shortest way to the nearest gem, around walls, fire and beetles. */
function walk(state: ReturnType<ReturnType<typeof createSimulation>['step']>) {
    const cell = ({ x, y }: Point) => `${Math.floor(x)},${Math.floor(y)}`;
    const from = state.entities.find(({ kind }) => kind === 'hero')?.at;
    if (!from) return undefined;
    const gems = new Set<string>();
    const avoid = new Set<string>();
    for (const { kind, at } of state.entities) {
        if (kind === 'gem') gems.add(cell(at));
        if (kind === 'fire') avoid.add(cell(at));
        if (kind === 'beetle')
            for (const x of [-1, 0, 1])
                for (const y of [-1, 0, 1])
                    avoid.add(cell({ x: at.x + x, y: at.y + y }));
    }
    const start = { x: Math.floor(from.x) + 0.5, y: Math.floor(from.y) + 0.5 };
    const queue: { at: Point; first?: Point }[] = [{ at: start }];
    const seen = new Set([cell(start)]);
    for (const { at, first } of queue) {
        if (gems.has(cell(at))) return first ?? at;
        for (const [x, y] of [
            [1, 0],
            [0, 1],
            [-1, 0],
            [0, -1],
        ]) {
            const next = { x: at.x + x, y: at.y + y };
            const key = cell(next);
            const letter = rows[Math.floor(next.y)]?.[Math.floor(next.x)];
            if (!letter || letter === '#' || seen.has(key) || avoid.has(key))
                continue;
            seen.add(key);
            queue.push({ at: next, first: first ?? next });
        }
    }
    return start;
}

test('the first map can be won', () => {
    const sim = createSimulation(game(rows));
    let state = sim.snapshot();
    while (state.status === 'running' && state.tick < 3000)
        state = sim.step(walk(state));
    expect(state).toMatchObject({ status: 'won' });
});
