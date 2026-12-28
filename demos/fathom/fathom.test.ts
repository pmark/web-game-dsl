import { ghostTicks, recordGhost } from '../../src/gamespec/ghosts.js';
import { describeMap } from '../../src/gamespec/map.js';
import { randomFrom } from '../../src/gamespec/random.js';
import { createSimulation } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { practice } from './bot.js';
import { HEARTS, JET, SPEED, game } from './game.js';
import { FLOORS, HEIGHT, WIDTH, dive, legend } from './levels.js';
import { steer } from './replay.js';
import { run } from './run.js';

const SEEDS = Array.from({ length: 60 }, (_, seed) => seed);

test('a seed always digs the same reef, and another seed a different one', () => {
    expect(dive(7)).toEqual(dive(7));
    const drawn = SEEDS.flatMap(dive).map(({ rows }) => rows.join('\n'));
    expect(new Set(drawn).size).toBe(drawn.length);
});

test('every pearl and hatch can be reached without breaking anything', () => {
    for (const seed of SEEDS) {
        const floors = dive(seed);
        expect(floors).toHaveLength(FLOORS);
        for (const { rows, depth } of floors) {
            expect(rows).toHaveLength(HEIGHT);
            for (const row of rows) expect(row).toHaveLength(WIDTH);
            const all = rows.join('');
            expect(all.split('P')).toHaveLength(2);
            expect(all.split('H')).toHaveLength(2);
            const report = describeMap(
                { rows, legend },
                { from: 'P', blocks: ['#', '%', '*'] },
            );
            if (/^[oHj] .*CAN'T/m.test(report))
                throw new Error(`Seed ${seed}, floor ${depth}:\n${report}`);
        }
    }
});

test('each floor starts where the hatch above it was', () => {
    const place = (rows: readonly string[], letter: string) =>
        rows.join('').indexOf(letter);
    const floors = dive(3);
    for (let i = 1; i < floors.length; i++)
        expect(place(floors[i].rows, 'P')).toBe(place(floors[i - 1].rows, 'H'));
});

/** A lane with what the diver and an eel meet in it, and a pearl far away. */
function lane(row: string, aim: Point, ticks: number) {
    const rows = ['###########', row, '###########', 'o.H........'];
    const sim = createSimulation(game({ depth: 1, style: 'maze', rows }));
    for (let tick = 0; tick < ticks; tick++) sim.step(aim);
    const now = sim.snapshot();
    return {
        ...now,
        kinds: now.entities
            .map(({ kind }) => kind)
            .filter((kind) => kind !== 'rock'),
    };
}

test('a jet lets the diver smash coral that otherwise stops it', () => {
    const aim = { x: 9.5, y: 1.5 };
    expect(lane('#P..%.....#', aim, 40).kinds).toContain('coral');
    const { kinds, counters } = lane('#Pj.%.*...#', aim, 40);
    expect(kinds).not.toContain('coral');
    expect(kinds).not.toContain('urchin');
    expect(counters.hearts).toBe(HEARTS);
});

test('no way of steering gets a jetting diver into the rock', () => {
    for (const floor of SEEDS.slice(0, 3).flatMap(dive)) {
        // Always jetting, with nothing else on the floor.
        const rows = floor.rows.map((row) => row.replace(/[^#PHo.]/g, '.'));
        const spec = game({ ...floor, rows });
        const sim = createSimulation({
            ...spec,
            counters: { ...spec.counters, pearls: 9 },
            kinds: spec.kinds.map((kind) =>
                kind.id === 'diver'
                    ? {
                          ...kind,
                          movement: [
                              { type: 'pointer', speed: SPEED * JET.speed },
                          ],
                      }
                    : kind,
            ),
        });
        const random = randomFrom(floor.depth, 'steering', ...rows);
        let aim = { x: 0, y: 0 };
        for (let tick = 0; tick < 240; tick++) {
            if (tick % 12 === 0)
                aim = { x: random.next() * WIDTH, y: random.next() * HEIGHT };
            const { entities } = sim.step(aim);
            const at = entities.find(({ kind }) => kind === 'diver')?.at;
            if (!at) throw new Error('The diver is gone');
            expect(rows[Math.floor(at.y)][Math.floor(at.x)]).not.toBe('#');
        }
    }
});

test('an eel that swims into a jet smashes coral too', () => {
    const { kinds, counters } = lane('#P.%.je...#', { x: 1.5, y: 1.5 }, 40);
    expect(kinds).not.toContain('coral');
    expect(counters.hearts).toBe(HEARTS - 1);
});

test('the saved dive still reaches the bottom in the time it claims', () => {
    let hearts = HEARTS;
    for (const floor of dive(run.seed)) {
        const sim = createSimulation(game(floor, hearts));
        for (const point of steer(run, floor.depth)) sim.step(point);
        const { status, tick, counters } = sim.snapshot();
        expect([floor.depth, status, tick]).toEqual([
            floor.depth,
            'won',
            run.floors[floor.depth - 1].ticks,
        ]);
        hearts = counters.hearts;
    }
});

test('practice repeats itself, and never ends up slower', () => {
    const floor = dive(11)[2];
    const once = practice(floor, 8);
    expect(practice(floor, 8)).toEqual(once);
    expect(once.hurt).toBeLessThanOrEqual(once.firstHurt);
    if (once.hurt === once.firstHurt)
        expect(once.ticks).toBeLessThanOrEqual(once.first);
});

test("the AI's ghost takes as long as its saved dive, on every floor", () => {
    for (const floor of dive(run.seed)) {
        const way = steer(run, floor.depth);
        const ghost = recordGhost(
            game(floor),
            'diver',
            ({ tick }) => way[tick],
            way.length + 1,
        );
        if (!ghost) throw new Error(`No ghost on floor ${floor.depth}`);
        expect(ghostTicks(ghost)).toBe(run.floors[floor.depth - 1].ticks);
    }
});
