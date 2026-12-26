import { playLevels } from '../../src/gamespec/arcade';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec } from '../../src/gamespec/spec';
import { players } from './bot';
import { NEST_Y, levels, rules } from './spec';

const X = 9;
/** The first level's rules with no hens, and only these eggs. */
function drop(eggs: readonly { kind: string; tick?: number; y?: number }[]) {
    const spec = rules(1);
    const only: GameSpec = {
        ...spec,
        timers: [],
        spawns: [
            ...spec.spawns.filter(({ kind }) => kind !== 'hen'),
            ...eggs.map(({ kind, tick = 0, y = NEST_Y - 5 }) => ({
                kind,
                tick,
                at: { x: X, y },
            })),
        ],
    };
    const sim = createSimulation(only);
    return Array.from({ length: 80 }, () => sim.step({ x: X, y: NEST_Y }));
}

test('each catch in a row is worth one more', () => {
    const end = drop([
        { kind: 'egg' },
        { kind: 'egg', tick: 10 },
        { kind: 'egg', tick: 20 },
    ]).at(-1);
    expect(end?.counters).toMatchObject({ score: 6, row: 3, lives: 3 });
});

test('an icy egg chills the nest and ends the row', () => {
    const states = drop([{ kind: 'egg' }, { kind: 'cold', tick: 10 }]);
    expect(states.at(-1)?.counters).toMatchObject({ score: 1, row: 0 });
    expect(
        states.some(({ entities }) =>
            entities.some(({ statuses }) => statuses?.includes('chilled')),
        ),
    ).toBe(true);
});

test('a nest warmed by a hot egg turns an icy one to gold', () => {
    const states = drop([{ kind: 'hot' }, { kind: 'cold', tick: 15 }]);
    // Two for the hot one, then five times a row of two.
    expect(states.at(-1)?.counters).toMatchObject({ score: 12, row: 2 });
});

test('a hot egg thaws an icy one as it passes', () => {
    const states = drop([
        { kind: 'cold', y: 10 },
        { kind: 'hot', y: 5 },
    ]);
    const turned = states.find(({ entities }) =>
        entities.some(({ kind }) => kind === 'gold'),
    );
    expect(turned?.entities.some(({ kind }) => kind === 'hot')).toBe(true);
});

test('the nest stays in its row, wherever the finger is', () => {
    const sim = createSimulation(rules(1));
    for (let i = 0; i < 10; i++) sim.step({ x: 3, y: 5 });
    const nest = sim.snapshot().entities.find(({ kind }) => kind === 'nest');
    expect(nest?.at).toEqual({ x: 3, y: NEST_Y });
});

test('something that slides along an axis takes no route', () => {
    const spec = rules(1);
    const kinds = spec.kinds.map((kind) =>
        kind.id === 'nest'
            ? {
                  ...kind,
                  movement: [
                      {
                          type: 'pointer',
                          speed: 1,
                          axis: 'x',
                          route: true,
                      } as const,
                  ],
              }
            : kind,
    );
    expect(() => createSimulation({ ...spec, kinds })).toThrow('axis');
});

test('choosing what to catch gets further than catching everything', () => {
    const middle = (name: keyof typeof players) => {
        const games = playLevels(levels, players[name], 9);
        expect(games.some(({ stuck }) => stuck)).toBe(false);
        return games.map(({ score }) => score).sort((a, b) => a - b)[4];
    };
    const [idle, grabber, keeper] = [
        middle('idle'),
        middle('grabber'),
        middle('keeper'),
    ];
    expect(idle).toBeLessThan(grabber);
    expect(grabber).toBeLessThan(keeper);
});
