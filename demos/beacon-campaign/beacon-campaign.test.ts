import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { createWorldMap } from '../../src/gamespec/worldMap';
import { escort, parked, players, specFor } from './bot';
import {
    CHARGE,
    HALO,
    TICKS_PER_SECOND,
    canyonOf,
    idOf,
    places,
    sites,
    specWith,
} from './spec';

type Make = (seed?: number) => ReturnType<typeof escort>;
/** Plays the place with this number to its end, seeing it so many ticks `late`. */
function finish(seed: number, make: Make, late = 0, spec = specFor(seed)) {
    const sim = createSimulation(spec);
    const player = make(seed);
    let now = sim.snapshot();
    const seen = [now];
    while (now.status === 'running' && now.tick < 3000) {
        const old = seen[Math.max(0, seen.length - 1 - late)];
        now = sim.step(player(old, sim.order, sim.can));
        seen.push(now);
    }
    return now;
}

const spots = Array.from({ length: 11 }, (_, i) => i / 10);

describe.each(sites.map(({ name }, i) => ({ name, seed: i + 1 })))(
    '$name',
    ({ seed }) => {
        test('is won by going ahead and coming back', () => {
            const end = finish(seed, escort);
            expect(end.status).toBe('won');
            expect(end.counters.charge).toBeGreaterThan(0);
            expect(end.tick).toBeLessThan(60 * TICKS_PER_SECOND);
        });

        test('can be won at the speed that people react', () => {
            expect(finish(seed, escort, 6).status).toBe('won');
        });

        test('no spot to park in wins it', () => {
            const won = spots.filter(
                (part) => finish(seed, parked(part)).status !== 'lost',
            );
            expect(won).toEqual([]);
        });

        test('staying beside the barge or doing nothing loses it', () => {
            expect(finish(seed, players.hugger).status).toBe('lost');
            expect(finish(seed, players.idle).status).toBe('lost');
        });
    },
);

/** The first place with only these in it. */
function water(spawns: readonly Spawn[]): GameSpec {
    return { ...specFor(1), spawns };
}
const put = (kind: string, at: Point, velocity?: Point): Spawn => ({
    kind,
    tick: 0,
    at,
    ...(velocity && { velocity }),
});
const middle = { x: 60, y: 28 };
/** Where the only one of a kind is after each tick. */
function track(kind: string, spawns: readonly Spawn[], ticks: number) {
    const sim = createSimulation(water(spawns));
    return Array.from({ length: ticks }, () => {
        const one = sim.step().entities.find((e) => e.kind === kind);
        if (!one) throw new Error(`The ${kind} is gone`);
        return one.at;
    });
}

test('the beacon comes to rest when nobody steers it', () => {
    const way = track('beacon', [put('beacon', middle, { x: 0.4, y: 0 })], 60);
    expect(way[0].x).toBeGreaterThan(middle.x);
    expect(way[59]).toEqual(way[40]);
});

test('the lamp pushes the beacon out of its light', () => {
    const near = { x: middle.x + 2.8, y: middle.y };
    const all = [put('halo', middle), put('beacon', near)];
    const end = track('beacon', all, 60)[59];
    expect(end.x - middle.x).toBeGreaterThanOrEqual(HALO);
});

test('wind bends a shot, and a beacon at rest only drifts', () => {
    const wind = put('south', middle);
    const shot = track(
        'pulse',
        [wind, put('pulse', { x: 56, y: 28 }, { x: 0.9, y: 0 })],
        9,
    );
    expect(shot[8].y).toBeGreaterThan(middle.y + 0.5);
    const still = track('beacon', [wind, put('beacon', middle)], 30)[29];
    expect(still.y).toBeGreaterThan(middle.y);
    // In a second, less than it is wide.
    expect(still.y).toBeLessThan(middle.y + 1);
});

test('a whirlpool swallows a drifter, for points', () => {
    const { eyes } = sites[1];
    const sim = createSimulation({
        ...specFor(2),
        spawns: [
            put('eye', eyes[0]),
            put('drifter', { x: eyes[0].x + 0.5, y: eyes[0].y }),
        ],
    });
    const now = sim.step();
    expect(now.entities.some(({ kind }) => kind === 'drifter')).toBe(false);
    expect(now.counters.score).toBe(20);
});

test('wreckage, embers and the dock are in the water', () => {
    for (const { id, embers, eyes, jams } of sites) {
        const canyon = canyonOf(id);
        for (const at of [...embers, ...eyes, ...jams.map((j) => canyon.at(j))])
            expect(canyon.room(at)).toBeGreaterThan(1);
    }
});

describe('embers for lamps that were saved', () => {
    const most = CHARGE * sites.length;
    const all = sites.map(({ id }, i) => ({ id, seed: i + 1 }));
    test.each(all)('are in the water of $id, which stays its own', ({ id }) => {
        const count = (lamps: number) =>
            specWith(id, lamps).spawns.filter(({ kind }) => kind === 'ember')
                .length;
        expect([2, 3, 6, most].map((lamps) => count(lamps) - count(0))).toEqual(
            [0, 1, 2, 3],
        );
        expect(idOf(specWith(id, most))).toBe(id);
        for (const { kind, at } of specWith(id, most).spawns)
            if (kind === 'ember')
                expect(canyonOf(id).room(at)).toBeGreaterThan(1);
    });
    test.each(all)('do not win $id by themselves', ({ id, seed }) => {
        const spec = specWith(id, most);
        const lost = [
            ...spots.map((part) => parked(part)),
            players.hugger,
            players.idle,
        ].map((make) => finish(seed, make, 0, spec).status);
        expect(new Set(lost)).toEqual(new Set(['lost']));
        expect(finish(seed, escort, 0, spec).status).toBe('won');
    });
});

test('one win opens both coasts, and either leads to the lighthouse', () => {
    for (const coast of ['shoals', 'breakwater']) {
        const journey = createWorldMap(places);
        for (const id of ['harbor', coast, 'lighthouse']) {
            expect(journey.enter(id)).toBe(true);
            journey.finish('won', 3);
        }
        const { reached, open, total } = journey.snapshot();
        expect([reached, open.length, total]).toEqual([true, 4, 9]);
    }
});
