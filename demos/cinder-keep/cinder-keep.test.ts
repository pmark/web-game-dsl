import { type Order, createSimulation } from '../../src/gamespec/simulation';
import { chooseMove, chooseOrder } from './bot';
import {
    PRICES,
    ROOMS,
    type RoomPlan,
    type Upgrade,
    allUpgrades,
    keepRoom,
    upgrades,
} from './game';
import { ACTIONS, orderNow } from './pads';
import { newRun, newSave, nextRoom, offers, progress, readSave } from './run';

const everything = { unlocked: ['iceball'], best: 0 } as const;

function playRoom(plan: RoomPlan, build = true) {
    const sim = createSimulation(keepRoom(plan));
    let now = sim.snapshot();
    let most = 0;
    while (now.status === 'running') {
        const order = build ? chooseOrder(now) : undefined;
        if (order) sim.order(order);
        now = sim.step(chooseMove(now));
        most = Math.max(most, now.entities.length);
        if (now.tick > 6000) throw new Error('The room never ends');
    }
    return { end: now, most };
}

/** Plays a whole run, taking the offer at `pick` after each room. */
function playRun(seed: number, pick = 0, build = true) {
    let plan = newRun(seed);
    const rooms: ReturnType<typeof playRoom>[] = [];
    while (true) {
        const played = playRoom(plan, build);
        rooms.push(played);
        if (played.end.status !== 'won' || plan.room === ROOMS)
            return { plan, rooms, won: played.end.status === 'won' };
        const choice = offers(plan, everything)[pick];
        plan = nextRoom(plan, played.end, choice);
    }
}

const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const runs = seeds.map((seed) => playRun(seed, seed % 3));

describe('rooms', () => {
    test('the same seed and choices replay exactly', () => {
        expect(playRun(3, 0)).toEqual(runs[2]);
        expect(keepRoom(newRun(9))).toEqual(keepRoom(newRun(9)));
    });

    test('another seed makes another room', () => {
        const layouts = seeds.map((seed) =>
            JSON.stringify(keepRoom(newRun(seed)).spawns),
        );
        expect(new Set(layouts).size).toBe(seeds.length);
    });

    test('every room is valid with every upgrade', () => {
        for (let room = 1; room <= ROOMS; room++)
            for (const chosen of [
                [],
                allUpgrades,
                ...allUpgrades.map((u) => [u]),
            ])
                createSimulation(
                    keepRoom({ ...newRun(room * 31), room, upgrades: chosen }),
                );
    });

    test('later rooms hold more, and the king waits in the last', () => {
        const enemies = (room: number) =>
            keepRoom({ ...newRun(5), room }).spawns.filter(({ kind }) =>
                ['moth', 'slime', 'beetle'].includes(kind),
            ).length;
        expect(enemies(4)).toBeGreaterThan(enemies(1) * 2);
        for (let room = 1; room <= ROOMS; room++) {
            const kings = keepRoom({ ...newRun(5), room }).spawns.filter(
                ({ kind }) => kind === 'king',
            );
            expect(kings).toHaveLength(room === ROOMS ? 1 : 0);
        }
    });

    test('the entity limit is never reached', () => {
        for (const { rooms } of runs)
            for (const { most } of rooms) expect(most).toBeLessThan(150);
    });
});

describe('difficulty', () => {
    test('a run can be won and lost', () => {
        expect(runs.some(({ won }) => won)).toBe(true);
        expect(runs.some(({ won }) => !won)).toBe(true);
    });

    test('totems matter', () => {
        const cleared = (all: { rooms: unknown[]; won: boolean }[]) =>
            all.reduce((sum, { rooms, won }) => sum + rooms.length + +won, 0);
        const bare = seeds.map((seed) => playRun(seed, seed % 3, false));
        expect(cleared(bare)).toBeLessThan(cleared(runs));
    });

    test('different upgrades change the outcome of the same room', () => {
        const ends = (['oil', 'ember', 'fox', 'heavy'] as Upgrade[]).map((id) =>
            JSON.stringify(
                playRoom({ ...newRun(4), room: 3, upgrades: [id] }, false).end,
            ),
        );
        expect(new Set(ends).size).toBe(ends.length);
    });
});

describe('totems', () => {
    function start(gold: number) {
        const sim = createSimulation(keepRoom({ ...newRun(2), gold }));
        const pad = sim.step().entities.find(({ kind }) => kind === 'pad');
        if (!pad) throw new Error('No pad');
        const give = (command: Order['command']) => {
            const order = { command, target: pad.id };
            const allowed = sim.can(order);
            sim.order(order);
            const now = sim.step();
            const kind = now.entities.find(({ id }) => id === pad.id)?.kind;
            return { allowed, kind, gold: now.counters.gold };
        };
        return give;
    }

    test('are built, upgraded and sold for gold', () => {
        const give = start(PRICES.build + PRICES.upgrade);
        expect(give('build')).toEqual({
            allowed: true,
            kind: 'totem',
            gold: PRICES.upgrade,
        });
        expect(give('upgrade')).toEqual({
            allowed: true,
            kind: 'tower',
            gold: 0,
        });
        const sold = give('sell-tower');
        expect(sold.kind).toBe('pad');
        expect(sold.gold).toBeGreaterThan(0);
        expect(sold.gold).toBeLessThan(PRICES.build + PRICES.upgrade);
    });

    test('each button finds the nearest thing it works on', () => {
        const spot = (id: number, kind: string, x: number) => ({
            id,
            kind,
            radius: 0.9,
            at: { x, y: 0 },
        });
        const hero = spot(1, 'hero', 0);
        const targets = (...spots: ReturnType<typeof spot>[]) =>
            ACTIONS.map(
                (action) =>
                    orderNow({ entities: [hero, ...spots] }, action)?.target,
            );
        // Standing beside a tower must not stop the other two.
        expect(
            targets(
                spot(2, 'pad', 9),
                spot(3, 'pad', 8),
                spot(4, 'totem', 5),
                spot(5, 'tower', 1),
            ),
        ).toEqual([3, 4, 5]);
        expect(targets(spot(6, 'totem', 5))).toEqual([undefined, 6, 6]);
        expect(targets(spot(7, 'pad', 5))).toEqual([7, undefined, undefined]);
    });

    test('need enough gold', () => {
        expect(start(PRICES.build - 1)('build')).toEqual({
            allowed: false,
            kind: 'pad',
            gold: PRICES.build - 1,
        });
    });
});

describe('between rooms', () => {
    const cleared = runs[0].rooms[0].end;

    test('hearts, gold and upgrades carry over', () => {
        const hurt = {
            ...cleared,
            entities: cleared.entities.map((entity) =>
                entity.kind === 'hero' ? { ...entity, health: 5 } : entity,
            ),
        };
        const plan = nextRoom(newRun(1), hurt, 'oil');
        expect(plan).toMatchObject({
            room: 2,
            health: 7,
            gold: cleared.counters.gold,
            upgrades: ['oil'],
        });
        const first = createSimulation(keepRoom(plan)).snapshot();
        const hero = first.entities.find(({ kind }) => kind === 'hero');
        expect(hero?.health).toBe(7);
        expect(first.counters.gold).toBe(cleared.counters.gold);
        expect(nextRoom(newRun(1), hurt, 'heart').health).toBe(11);
    });

    test('offers are new, useful and unlocked', () => {
        for (const seed of seeds)
            for (const chosen of [
                [],
                ['fox'],
                ['ember', 'oil'],
            ] as Upgrade[][]) {
                const plan = { ...newRun(seed), upgrades: chosen };
                const offered = offers(plan, newSave);
                expect(new Set(offered).size).toBe(3);
                for (const id of offered) {
                    expect(chosen).not.toContain(id);
                    expect(upgrades[id].locked).toBeUndefined();
                    const { needs } = upgrades[id];
                    if (needs)
                        expect(needs.some((n) => chosen.includes(n))).toBe(
                            true,
                        );
                }
            }
    });

    test('a lost room leads nowhere', () => {
        expect(() =>
            nextRoom(newRun(1), { ...cleared, status: 'lost' }, 'oil'),
        ).toThrow();
    });
});

describe('the save', () => {
    test('clearing room three unlocks iceballs for good', () => {
        expect(progress(newSave, 2)).toEqual({ unlocked: [], best: 2 });
        const save = progress(newSave, 3);
        expect(save).toEqual({ unlocked: ['iceball'], best: 3 });
        const reloaded = readSave(JSON.parse(JSON.stringify(save)));
        expect(reloaded).toEqual(save);
        expect(progress(reloaded, 1)).toEqual(save);
        const offered = seeds.flatMap((seed) => offers(newRun(seed), reloaded));
        expect(offered).toContain('iceball');
    });

    test('a missing or damaged save starts fresh', () => {
        for (const kept of [undefined, null, '', 3, { unlocked: 4 }])
            expect(readSave(kept)).toEqual(newSave);
        expect(readSave({ unlocked: ['x'], best: 99 })).toEqual({
            unlocked: [],
            best: ROOMS,
        });
    });
});
