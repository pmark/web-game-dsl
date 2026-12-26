import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';
import { players } from './bot';
import { HEIGHT, HULL, WIDTH, levels, rules } from './spec';

const start = { level: 1, seed: 1, carried: {} };
/** The first level's rules with only the ship in the middle, and these. */
function sea(extra: readonly Spawn[]): GameSpec {
    const spec = rules(start);
    return {
        ...spec,
        spawns: [
            { kind: 'ship', tick: 0, at: { x: WIDTH / 2, y: HEIGHT / 2 } },
            ...extra,
        ],
    };
}
/** Something this far from the ship. */
const put = (kind: string, x: number, y: number): Spawn => ({
    kind,
    tick: 0,
    at: { x: WIDTH / 2 + x, y: HEIGHT / 2 + y },
});
function run(spec: GameSpec, ticks: number) {
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
const count = (state: ReturnType<typeof run>[number], wanted: string) =>
    state.entities.filter(({ kind }) => kind === wanted).length;

test('ice splits in three, twice', () => {
    const states = run(sea([put('berg', 9, 0)]), 400);
    expect(Math.max(...states.map((s) => count(s, 'floe')))).toBe(3);
    expect(states.some((s) => count(s, 'chip') === 3)).toBe(true);
});

test('the guns only reach what is ahead of the bow', () => {
    const shoots = (x: number, y: number) =>
        run(sea([put('berg', x, y)]), 12).some((s) => count(s, 'bolt') > 0);
    // It faces right until it sails.
    expect(shoots(10, 0)).toBe(true);
    expect(shoots(-10, 0)).toBe(false);
    expect(shoots(0, 10)).toBe(false);
});

test('a seal comes off its ice, and each is worth more', () => {
    const states = run(sea([put('nest', 9, 0)]), 200);
    expect(states.some((s) => count(s, 'seal') === 1)).toBe(true);
    const far = put('chip', 25, 25);
    const two = run(sea([put('seal', 2, 0), put('seal', -2, 0), far]), 20);
    expect(two[19].counters.score).toBe(300);
});

test('a whirlpool turns ice around, draws it in and crushes it', () => {
    const states = run(
        sea([put('eye', 20, 20), put('floe', 26, 20), put('chip', -25, -25)]),
        900,
    );
    const floe = states
        .slice(0, 60)
        .flatMap(({ entities }) => entities.filter((e) => e.kind === 'floe'));
    // Clockwise from the right is down.
    expect(floe[59].at.y).toBeGreaterThan(HEIGHT / 2 + 20.5);
    expect(count(states[899], 'floe')).toBe(0);
});

test('one crash costs one hull', () => {
    const states = run(sea([put('eye', 0, 2), put('chip', 25, 25)]), 25);
    expect(states[24].counters.hull).toBe(HULL - 1);
});

test('things cross the edges in every direction', () => {
    const spec = sea([put('chip', 0, -30)]);
    const states = run(
        {
            ...spec,
            spawns: spec.spawns.map((spawn) =>
                spawn.kind === 'chip'
                    ? { ...spawn, velocity: { x: 0, y: -0.3 } }
                    : spawn,
            ),
        },
        120,
    );
    const chip = states[119].entities.find(({ kind }) => kind === 'chip');
    expect(chip?.at.y).toBeGreaterThan(HEIGHT / 2);
});

test('turning away in time gets much further than ramming', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 5);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ level }) => level).sort((a, b) => a - b)[2];
    };
    expect(middle('idle')).toBe(1);
    expect(middle('reckless')).toBeLessThan(3);
    expect(middle('keeper')).toBeGreaterThan(2);
});
