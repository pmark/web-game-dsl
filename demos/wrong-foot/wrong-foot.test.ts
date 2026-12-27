import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point, Spawn } from '../../src/gamespec/spec';
import { type Player, playOut } from '../../src/gamespec/trials';
import { createPilot } from '../../src/gamespec/pilot';
import { dancers, players, specFor, wholeGame } from './bot';
import { createMind } from './mind';
import { GROUP_TICKS, HEARTS, guestsIn, levels, pilot, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
const hero = { x: 16, y: 18 };
/** The first level's rules with only the hero, the light and these. */
function floor(extra: readonly Spawn[], level = 1): GameSpec {
    return {
        ...rules({ ...start, level }),
        spawns: [
            { kind: 'light', tick: 0, at: hero },
            ...extra,
            // Keeps the level going.
            { kind: 'curtain', tick: 9000, at: { x: 1, y: 1 } },
            { kind: 'hero', tick: 0, at: hero },
            { kind: 'ready', tick: 0, at: hero },
        ],
    };
}
/** Something this far from the hero. */
const put = (kind: string, x: number, y: number, tick = 0): Spawn => ({
    kind,
    tick,
    at: { x: hero.x + x, y: hero.y + y },
});
function run(spec: GameSpec, ticks: number, player?: Player) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () =>
        sim.step(player?.(sim.snapshot(), sim.order, sim.can) ?? hero),
    );
}
type State = ReturnType<typeof run>[number];
const all = ({ entities }: State, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted);
const last = (states: readonly State[]) => states[states.length - 1];

/** Walks where `way` says, against a machine that learns. */
function walker(way: (tick: number) => Point): Player {
    const steps = createPilot(pilot);
    const mind = createMind();
    return (now, order, can) => {
        steps.steer(now, way(now.tick), order);
        return mind(now, order, can);
    };
}
const round = (tick: number) => ({
    x: Math.cos(tick / 25),
    y: Math.sin(tick / 25),
});

test('the light runs ahead of a habit, and a broken one makes the floor stumble', () => {
    const far = put('waltzer', 11, 16, 398);
    const away = ({ x, y }: Point) => ({ x: -x, y: -y });
    const states = run(
        floor([far]),
        460,
        walker((tick) => (tick < 400 ? round(tick) : away(round(400)))),
    );
    const light = (tick: number) => all(states[tick], 'light')[0];
    // Almost where the hero is 0.8 seconds later.
    const { at } = light(370);
    const later = all(states[394], 'hero')[0].at;
    expect(Math.hypot(at.x - later.x, at.y - later.y)).toBeLessThan(2.5);
    expect(light(395).statuses).toContain('sure');
    expect(states[395].counters.flair).toBe(1);
    expect(last(states).counters.flair).toBe(2);
    expect(
        states.some((state) =>
            all(state, 'waltzer')[0]?.statuses?.includes('dizzy'),
        ),
    ).toBe(true);
});

test('a feint reaches every machine once, in all four corners', () => {
    const corners = [
        put('waltzer', -15, -17),
        put('waltzer', 15, -17),
        put('waltzer', -15, 17),
        put('doorman', 14, 16),
    ];
    const fools: Player = ({ tick, entities }, order) => {
        const light = entities.find(({ kind }) => kind === 'light');
        if (tick === 2 && light) order({ command: 'fooled', target: light.id });
        return undefined;
    };
    const states = run(floor(corners), 100, fools);
    const foes = (state: State) => [
        ...all(state, 'waltzer'),
        ...all(state, 'doorman'),
    ];
    expect(foes(states[10])).toHaveLength(4);
    for (const { statuses } of foes(states[10]))
        expect(statuses).toContain('dizzy');
    // A second one would finish the waltzers.
    expect(all(states[62], 'waltzer').map(({ health }) => health)).toEqual([
        1, 1, 1,
    ]);
    for (const { statuses } of foes(states[70]))
        expect(statuses ?? []).not.toContain('dizzy');
});

test('a crowd goes on taking hearts from someone who stays in it', () => {
    const spec = floor([-1, 0, 1].map((x) => put('doorman', x, 1)));
    const states = run(spec, 200);
    expect(last(states).status).toBe('lost');
    expect(
        states.filter(({ status }) => status === 'running').length,
    ).toBeGreaterThan(80);
});

test('standing still loses late levels too', () => {
    for (const level of [8, 14, 20]) {
        const spec = rules({ level, seed: level, carried: {} });
        expect(playOut(spec, players.idle()).result).toBe('lost');
    }
});

test('machines go where the light is, not where you are', () => {
    const spec = floor([put('waltzer', 0, -10)]);
    const sim = createSimulation(spec);
    for (let i = 0; i < 40; i++) sim.step({ x: 3, y: 8 });
    expect(all(sim.snapshot(), 'waltzer')[0].at.x).toBeLessThan(14);
});

test('fire spreads from a candle through a crowd', () => {
    const states = run(
        floor([
            put('candle', -11, -16),
            put('waltzer', -10, -15.5),
            put('waltzer', -8.6, -15),
        ]),
        40,
    );
    expect(states[8].counters.score).toBe(0);
    expect(
        states.some((state) =>
            all(state, 'waltzer').every(({ statuses }) =>
                statuses?.includes('burning'),
            ),
        ),
    ).toBe(true);
    expect(last(states).counters.score).toBe(20);
});

test('the bottle pops only at what is close, or where you aim', () => {
    const shots = (spec: GameSpec, player?: Player) =>
        run(spec, 20, player).some((state) => all(state, 'cork').length > 0);
    expect(shots(floor([put('waltzer', 0, 5)]))).toBe(true);
    expect(shots(floor([put('waltzer', 0, 12)]))).toBe(false);
    const aims: Player = ({ entities }, order) => {
        const bottle = entities.find(({ kind }) => kind === 'bottle');
        if (bottle)
            order({
                command: 'pop',
                target: bottle.id,
                aim: { x: 0, y: 1 },
            });
        return undefined;
    };
    expect(shots(floor([]), aims)).toBe(true);
});

test('a doorman shows guests out, and a winder turns them', () => {
    const by = (kind: string) =>
        last(run(floor([put(kind, 9, 14), put('guest', 9, 12)]), 40));
    expect(all(by('doorman'), 'guest')).toHaveLength(0);
    expect(by('doorman').counters.saved).toBe(0);
    expect(all(by('winder'), 'puppet')).toHaveLength(1);
});

test('one bump costs one heart, and the multiplier', () => {
    const spec = floor([put('doorman', 1, 0, 5)]);
    const states = run(
        { ...spec, counters: { ...spec.counters, flair: 4 } },
        35,
    );
    expect(last(states).counters).toMatchObject({
        hearts: HEARTS - 1,
        flair: 1,
    });
});

test('everyone home mends a heart', () => {
    const next = (saved: number) =>
        levels.spec({ level: 2, seed: 2, carried: { hearts: 2, saved } })
            .counters;
    expect(next(guestsIn(1))).toMatchObject({ hearts: 3, saved: 0 });
    expect(next(guestsIn(1) - 1).hearts).toBe(2);
});

test('the same seed and the same mind play the same', () => {
    const [one, two] = [1, 2].map(() =>
        run(specFor(3), GROUP_TICKS + 60, players.runner()),
    );
    expect(one).toEqual(two);
});

test('looking where you go gets you much further than going round', () => {
    const reached = (player: () => Player) =>
        playLevels(levels, wholeGame(player), 3, 8).map(({ level, stuck }) => {
            expect(stuck).toBe(false);
            return level;
        });
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
    const [careless, oneThumb, twoThumbs] = [
        dancers.circler,
        dancers.runner,
        dancers.aimer,
    ].map((player) => sum(reached(player)));
    expect(oneThumb).toBeGreaterThan(careless * 1.5);
    expect(twoThumbs).toBeGreaterThan(oneThumb);
});
