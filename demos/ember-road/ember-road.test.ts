import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import { chooseOrder } from './bot';
import {
    LIVES,
    PADS,
    ROAD,
    STARTING_GOLD,
    type TowerId,
    UPGRADES,
    WAVE_COUNT,
    emberRoad,
    kindOf,
    startCommand,
    towerIds,
    towerOf,
    towers,
    waveOf,
} from './game';

/** Plays a whole game with one building plan. */
function play(plan: readonly TowerId[]) {
    const sim = createSimulation(emberRoad);
    const states: GameSnapshot[] = [sim.snapshot()];
    let now = states[0];
    while (now.status === 'running') {
        const order = chooseOrder(now, plan);
        if (order) sim.order(order);
        now = sim.step();
        states.push(now);
        if (now.tick > 20000) throw new Error('The game never ends');
    }
    return states;
}
const plans = {
    ...Object.fromEntries(towerIds.map((id) => [id, [id]])),
    team: ['oiler', 'torch', 'archer'],
    oiled: ['archer', 'oiler'],
} as Record<TowerId | 'team' | 'oiled', TowerId[]>;
const games = new Map(
    Object.entries(plans).map(([name, plan]) => [name, play(plan)]),
);
const of = (name: keyof typeof plans) => games.get(name) ?? [];
const end = (name: keyof typeof plans) => of(name).at(-1);

describe('strategy', () => {
    test.each(towerIds)('%s towers alone lose', (id) => {
        expect(end(id)?.status).toBe('lost');
    });

    test('towers that help each other win', () => {
        expect(end('team')?.status).toBe('won');
        expect(end('oiled')?.status).toBe('won');
        expect(waveOf(end('oiled')?.state).wave).toBe(WAVE_COUNT);
    });

    test('the entity limit is never reached', () => {
        for (const states of games.values())
            for (const { entities } of states)
                expect(entities.length).toBeLessThan(150);
    });

    test('the same plan replays exactly', () => {
        expect(play(plans.team)).toEqual(of('team'));
    });
});

/** No rule names two towers, or a tower and an enemy. These just happen. */
describe('combinations', () => {
    const burning = (name: keyof typeof plans, kind: string) =>
        of(name).some(({ entities }) =>
            entities.some(
                (entity) =>
                    entity.kind === kind &&
                    entity.statuses?.includes('burning'),
            ),
        );

    test('fire takes hold of a beetle only through oil', () => {
        expect(
            of('torch').some(({ entities }) =>
                entities.some(({ kind }) => kind === 'beetle'),
            ),
        ).toBe(true);
        expect(burning('torch', 'beetle')).toBe(false);
        expect(burning('team', 'beetle')).toBe(true);
    });

    test('a moth leaves the road for a fire', () => {
        const strays = (name: keyof typeof plans) =>
            of(name).some(({ entities }) =>
                entities.some(
                    ({ kind, at }) => kind === 'moth' && fromRoad(at) > 0.5,
                ),
            );
        // Oil alone has no fire. Archers do, once their arrows burn.
        expect(
            of('oiler').some(({ entities }) =>
                entities.some(({ kind }) => kind === 'moth'),
            ),
        ).toBe(true);
        expect(strays('oiler')).toBe(false);
        expect(strays('team')).toBe(true);
    });
});

/** How far a point is from the nearest stretch of road. */
function fromRoad({ x, y }: { x: number; y: number }) {
    return Math.min(
        ...ROAD.slice(1).map((to, i) => {
            const from = ROAD[i];
            const [dx, dy] = [to.x - from.x, to.y - from.y];
            const along =
                ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy);
            const part = Math.max(0, Math.min(1, along));
            return Math.hypot(x - from.x - dx * part, y - from.y - dy * part);
        }),
    );
}

test('pads are clear of the road and of each other', () => {
    PADS.forEach((pad, i) => {
        expect(fromRoad(pad)).toBeGreaterThan(1.9);
        for (const other of PADS.slice(i + 1))
            expect(
                Math.hypot(pad.x - other.x, pad.y - other.y),
            ).toBeGreaterThan(2.5);
    });
});

/** Every stage of every tower, from the plain one to its last upgrade. */
const stages = towerIds.flatMap((id) =>
    Array.from({ length: UPGRADES + 1 }, (_, level) => kindOf(id, level)),
);

test.each(towerIds)('%s is built, upgraded three times and sold', (id) => {
    const { price, upgrades } = towers[id];
    expect(upgrades).toHaveLength(UPGRADES);
    const cost = upgrades.reduce((sum, upgrade) => sum + upgrade.price, price);
    const counters = { ...emberRoad.counters, gold: cost };
    const sim = createSimulation({ ...emberRoad, counters });
    const pad = sim.snapshot().entities.find(({ kind }) => kind === 'pad');
    const target = pad?.id ?? 0;
    const give = (command: string) => {
        sim.order({ command, target });
        return sim.step().entities.find((e) => e.id === target)?.kind ?? '';
    };
    const kinds = [give(`build-${id}`)];
    for (const _ of upgrades) kinds.push(give(`upgrade-${kinds.at(-1)}`));
    expect(kinds).toEqual(stages.filter((kind) => kind.startsWith(id)));
    expect(sim.snapshot().counters.gold).toBe(0);
    const last = kinds.at(-1) ?? '';
    expect(towerOf(last)?.next).toBeUndefined();
    expect(give(`sell-${last}`)).toBe('pad');
    const { gold } = sim.snapshot().counters;
    expect(gold).toBe(towerOf(last)?.refund);
    expect(gold).toBeGreaterThan(0);
    expect(gold).toBeLessThan(cost);
});

/** The whole game with these towers from the start, none bought, and tough enemies. */
function leaks(kinds: readonly string[], toughness: number) {
    const pads = [2, 3, 4, 5, 0, 1, 6, 7];
    let pad = 0;
    const lives = 9999;
    const sim = createSimulation({
        ...emberRoad,
        counters: { ...emberRoad.counters, lives },
        kinds: emberRoad.kinds.map((kind) =>
            kind.tags?.includes('enemy')
                ? { ...kind, health: (kind.health ?? 1) * toughness }
                : kind,
        ),
        spawns: emberRoad.spawns.map((spawn) =>
            spawn.kind === 'pad'
                ? { ...spawn, kind: kinds[pads.indexOf(pad++)] ?? 'pad' }
                : spawn,
        ),
    });
    let now = sim.snapshot();
    while (now.status === 'running') {
        const { wave, fighting } = waveOf(now.state);
        const gate = now.entities.find(({ kind }) => kind === 'gate');
        if (!fighting)
            sim.order({ command: startCommand(wave), target: gate?.id ?? 0 });
        now = sim.step();
        if (now.tick > 20000) throw new Error('The game never ends');
    }
    return lives - now.counters.lives;
}

test.each<[TowerId, number, TowerId[]]>([
    ['archer', 3, ['archer', 'oiler', 'archer', 'torch', 'archer', 'frost']],
    ['oiler', 2.5, ['archer', 'oiler', 'archer', 'torch', 'archer', 'oiler']],
    ['torch', 3, ['archer', 'oiler', 'torch', 'oiler', 'torch', 'archer']],
    ['frost', 2.5, ['archer', 'frost', 'archer', 'frost', 'archer', 'archer']],
])('upgrading %s holds more enemies back', (id, toughness, team) => {
    const [first, second, third] = [1, 2, 3].map((level) =>
        leaks(
            team.map((tower) => kindOf(tower, tower === id ? level : 1)),
            toughness,
        ),
    );
    expect(second).toBeLessThan(first);
    // Fire arrows are for a road without a torch, and this one has one.
    if (id === 'archer') expect(third).toBeLessThanOrEqual(second);
    else expect(third).toBeLessThan(second);
});

test('a brittle shell lets arrows in, until fire melts the cold out', () => {
    const arrows = (kind: string) =>
        leaks(['archer', kind, 'archer', kind, 'archer', 'archer'], 1);
    expect(arrows('frost4')).toBeLessThan(arrows('frost3'));
    const burning = emberRoad.statuses?.find(({ id }) => id === 'burning');
    expect(burning?.clears).toContain('brittle');
});

test('two towers trade places for free and keep their upgrades', () => {
    const counters = { ...emberRoad.counters, gold: 200 };
    const sim = createSimulation({ ...emberRoad, counters });
    const [one, two, empty] = sim
        .snapshot()
        .entities.filter(({ kind }) => kind === 'pad');
    sim.order({ command: 'build-archer', target: one.id });
    sim.order({ command: 'build-frost', target: two.id });
    sim.step();
    sim.order({ command: 'upgrade-archer', target: one.id });
    const { gold } = sim.step().counters;
    const swap = { command: 'swap', target: one.id };
    expect(sim.can({ ...swap, with: empty.id })).toBe(false);
    sim.order({ ...swap, with: two.id });
    const { entities, counters: after } = sim.step();
    expect(after.gold).toBe(gold);
    expect(entities.find(({ id }) => id === one.id)).toMatchObject({
        kind: 'archer2',
        at: PADS[1],
    });
    expect(entities.find(({ id }) => id === two.id)).toMatchObject({
        kind: 'frost',
        at: PADS[0],
    });
});

test('a wave waits to be started, and leaks cost lives and pay nothing', () => {
    const sim = createSimulation(emberRoad);
    for (let i = 0; i < 100; i++) sim.step();
    expect(sim.snapshot().state).toBe('rest1');
    const gate = sim.snapshot().entities.find(({ kind }) => kind === 'gate');
    const start = { command: startCommand(1), target: gate?.id ?? 0 };
    sim.order(start);
    expect(sim.step().state).toBe('wave1');
    expect(sim.can(start)).toBe(false);
    while (sim.snapshot().state === 'wave1') sim.step();
    expect(sim.snapshot()).toMatchObject({
        state: 'rest2',
        counters: { lives: LIVES - 4, gold: STARTING_GOLD },
    });
});
