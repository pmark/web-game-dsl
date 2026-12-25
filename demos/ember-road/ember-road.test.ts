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
    WAVE_COUNT,
    emberRoad,
    refund,
    startCommand,
    towerIds,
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
        expect(strays('archer')).toBe(false);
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

test('a tower is built, upgraded and sold for less than it cost', () => {
    const { archer } = towers;
    const cost = archer.price + archer.upgrade;
    const counters = { ...emberRoad.counters, gold: cost };
    const sim = createSimulation({ ...emberRoad, counters });
    const pad = sim.snapshot().entities.find(({ kind }) => kind === 'pad');
    const target = pad?.id ?? 0;
    const kinds = ['build-archer', 'upgrade-archer', 'sell-archer2'].map(
        (command) => {
            sim.order({ command, target });
            return sim.step().entities.find(({ id }) => id === target)?.kind;
        },
    );
    expect(kinds).toEqual(['archer', 'archer2', 'pad']);
    expect(sim.snapshot().counters.gold).toBe(refund('archer', true));
    expect(refund('archer', true)).toBeLessThan(cost);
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
