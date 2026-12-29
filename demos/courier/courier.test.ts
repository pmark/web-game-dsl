import { createLevels } from '../../src/gamespec/arcade';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { GameSpec } from '../../src/gamespec/spec';
import { playOut } from '../../src/gamespec/trials';
import { players } from './bot';
import { runner } from './route';
import {
    HEIGHT,
    LOOP,
    SECONDS,
    START_Y,
    type Street,
    TICKS_PER_SECOND,
    WIDTH,
    rules,
    rulesFor,
} from './spec';
import { levels, streetFor } from './streets';

/** A street with nothing on it but what a test puts there. */
const street = (more: Partial<Street> = {}): Street => ({
    lanes: [],
    wheels: [],
    rollers: [],
    vents: [],
    beams: [],
    hedges: [],
    parcels: [],
    door: 7.5,
    start: 7.5,
    district: 0,
    ...more,
});
const courier = ({ entities }: GameSnapshot) =>
    entities.find(({ kind }) => kind === 'courier')?.at;
const has = ({ entities }: GameSnapshot, wanted: string) =>
    entities.some(({ kind }) => kind === wanted);
function walk(spec: GameSpec, to: { x: number; y: number }, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step(to));
}

test('a street comes round the same for as long as someone looks', () => {
    for (const level of [5, 8, 11, 15, 43, 53, 62, 77, 86, 91]) {
        const sim = createSimulation(rules(streetFor(level, 3000 + level)));
        const seen: GameSnapshot['entities'][] = [];
        for (let tick = 0; tick < 40 * LOOP; tick++) {
            // The arches hide the rest.
            const inSight = sim
                .snapshot()
                .entities.filter(({ at }) => at.x > 2 && at.x < WIDTH - 2);
            seen.push(inSight);
            sim.step();
        }
        for (let tick = LOOP; tick < 2 * LOOP; tick++) {
            const later = seen[tick + 38 * LOOP];
            expect(later).toHaveLength(seen[tick].length);
            const moved = seen[tick].filter(
                ({ kind, at }) =>
                    !later.some(
                        (other) =>
                            other.kind === kind &&
                            Math.hypot(at.x - other.at.x, at.y - other.at.y) <
                                0.001,
                    ),
            );
            expect(moved).toEqual([]);
        }
    }
});

test('the clock waits on the doorstep, and runs once the courier leaves it', () => {
    const spec = rules(street({ parcels: [{ x: 3, y: 5 }] }));
    const sim = createSimulation(spec);
    for (let tick = 0; tick < 60 * TICKS_PER_SECOND; tick++) sim.step();
    expect(sim.snapshot()).toMatchObject({
        state: 'look',
        counters: { time: SECONDS },
    });
    const gone = walk(spec, { x: 7.5, y: 12 }, 40).at(-1);
    expect(gone?.state).toBe('dash');
    expect(gone?.counters.time).toBeLessThan(SECONDS);
});

test('running out of time costs a try, and the next one starts afresh', () => {
    const parcels = [{ x: 7.5, y: 14 }];
    const seen = walk(
        rules(street({ parcels })),
        { x: 7.5, y: 10 },
        SECONDS * TICKS_PER_SECOND + 50,
    );
    expect(seen.some((now) => !has(now, 'parcel'))).toBe(true);
    // It leaves again at once, because the thumb still points up the street.
    const again = seen.find(({ counters, state }) => {
        return counters.tries === 2 && state === 'look';
    });
    expect(again?.counters).toMatchObject({ time: SECONDS, parcels: 0 });
    expect(again && has(again, 'parcel')).toBe(true);
    expect(again && courier(again)?.y).toBeCloseTo(START_Y, 0);
    expect(seen.some((now) => has(now, 'tick'))).toBe(true);
});

test('something red costs a try, and three of them end the run', () => {
    const wall = Array.from({ length: 5 }, (_, i) => ({
        at: { x: 7.5, y: 13 },
        hiss: i * 24,
    }));
    const spec = rules(street({ vents: wall }));
    const end = playOut(spec, () => ({ x: 7.5, y: 3 }), 1000);
    expect(end.result).toBe('lost');
    expect(end.end.counters).toMatchObject({ tries: 0, homes: 0 });
});

test('the letterbox stays shut until the courier has every parcel', () => {
    const far = { x: 13, y: HEIGHT - 5 };
    const shut = walk(rules(street({ parcels: [far] })), { x: 7.5, y: 2 }, 120);
    expect(shut.at(-1)).toMatchObject({ status: 'running', state: 'dash' });
    const onTheWay = { x: 7.5, y: 10 };
    const open = walk(
        rules(street({ parcels: [onTheWay] })),
        { x: 7.5, y: 2 },
        120,
    );
    expect(open.at(-1)).toMatchObject({
        status: 'won',
        counters: { homes: 1 },
    });
});

test('a heart gives a try back, but only once it is home', () => {
    const spec = rulesFor(street({ heart: { x: 7.5, y: 10 } }), { tries: 1 });
    const seen = walk(spec, { x: 7.5, y: 2 }, 120);
    const taken = seen.find(({ counters }) => counters.held === 1);
    expect(taken?.counters.tries).toBe(1);
    expect(seen.at(-1)?.counters.tries).toBe(2);
});

test('looking first gets much further than running straight for it', () => {
    const reach = (name: keyof typeof players, run: number) => {
        const game = createLevels(levels, run * 1000);
        while (game.level() < 7) {
            const { end } = playOut(game.spec(), players[name](run), 3000);
            if (!game.finish(end)) break;
        }
        return game.level();
    };
    expect([1, 2].map((run) => reach('planner', run))).toEqual([7, 7]);
    for (const run of [1, 2]) expect(reach('hasty', run)).toBeLessThan(5);
});
