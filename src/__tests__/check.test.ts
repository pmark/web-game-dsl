import * as henBots from '../../demos/hen-weather/bot';
import { game as henWeather } from '../../demos/hen-weather/game';
import { type Bots, checkGame } from '../../scaffold/check';
import type { GameDefinition } from '../../scaffold/definition';
import type { GameSpec } from '../gamespec/spec';
import type { Player } from '../gamespec/trials';

/** Bring five coins to the exit while a guard walks up and down. Rain washes coins off. */
const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { carried: 0, coins: 0 },
    kinds: [
        {
            id: 'hero',
            radius: 0.7,
            movement: [{ type: 'pointer', speed: 0.4 }],
        },
        { id: 'coin', radius: 0.5 },
        { id: 'exit', radius: 1 },
        {
            id: 'guard',
            radius: 1.2,
            movement: [{ type: 'patrol', axis: 'x', speed: 0.25 }],
        },
        { id: 'cloud', radius: 1, lifetime: 30 },
    ],
    spawns: [
        { kind: 'hero', tick: 0, at: { x: 10, y: 18 } },
        { kind: 'exit', tick: 0, at: { x: 10, y: 18 } },
        { kind: 'guard', tick: 0, at: { x: 3, y: 10 } },
        ...[3, 7, 11, 15, 17].map((x, i) => ({
            kind: 'coin',
            tick: 0,
            at: { x, y: 3 + (i % 2) * 3 },
        })),
        ...[1, 2, 3].map((n) => ({
            kind: 'cloud',
            tick: 200 * n - 30,
            at: { x: 10, y: 2 },
        })),
    ],
    contacts: [
        {
            first: 'hero',
            second: 'coin',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'carried', amount: 1 },
            ],
        },
        {
            first: 'hero',
            second: 'exit',
            effects: [
                { type: 'add', counter: 'coins', amount: 1, times: 'carried' },
                { type: 'set', counter: 'carried', to: 0 },
            ],
        },
        {
            first: 'guard',
            second: 'hero',
            effects: [{ type: 'remove', side: 'second' }],
        },
    ],
    timers: [
        {
            at: 200,
            every: 200,
            effects: [{ type: 'set', counter: 'carried', to: 0 }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'coins',
                comparison: 'at-least',
                value: 5,
            },
        },
        {
            result: 'lost',
            when: {
                type: 'count',
                of: 'hero',
                comparison: 'at-most',
                value: 0,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 700 } },
    ],
};
const good: GameDefinition = {
    title: 'Coins',
    instructions: 'Bring the coins to the exit.',
    colors: {},
    ticksPerSecond: 20,
    spec,
};

/** Waits for the guard to be far away before it crosses its row. */
const careful = (): Player => {
    return ({ entities, counters }) => {
        const find = (kind: string) =>
            entities.find((one) => one.kind === kind);
        const hero = find('hero');
        const guard = find('guard');
        if (!hero || !guard) return undefined;
        const goal =
            find('coin') && counters.carried < 5 ? find('coin') : find('exit');
        if (!goal) return undefined;
        const above = hero.at.y < 10;
        const crosses = goal.at.y < 10 !== above;
        const near = Math.abs(hero.at.y - 10) < 4;
        const guarded = Math.abs(guard.at.x - hero.at.x) < 7;
        if (crosses && near && guarded && Math.abs(hero.at.y - 10) > 2)
            return { x: hero.at.x, y: above ? 6 : 14 };
        return goal.at;
    };
};
const bots: Bots = {
    specFor: (seed) => ({
        ...spec,
        spawns: spec.spawns.map((spawn) =>
            spawn.kind === 'guard'
                ? { ...spawn, at: { x: 2 + ((seed * 5) % 16), y: 10 } }
                : spawn,
        ),
    }),
    players: { careful },
};
/** The findings of one result, for the game with its rules or its page changed. */
function found(
    result: string,
    change: (spec: GameSpec) => GameSpec = (same) => same,
    page: Partial<GameDefinition> = {},
    more: Partial<Bots> = {},
) {
    const specFor = (seed: number) => change(bots.specFor?.(seed) ?? spec);
    return checkGame(
        { ...good, spec: change(spec), ...page },
        { ...bots, specFor, ...more },
        { seeds: 6 },
    )
        .filter((finding) => finding.result === result)
        .map(({ id }) => id);
}
const withoutKind = (kind: string) => (of: GameSpec) => ({
    ...of,
    spawns: of.spawns.filter((spawn) => spawn.kind !== kind),
});

test('a sound game passes', () => {
    expect(found('fail')).toEqual([]);
});

test('a demo that people like passes', () => {
    const failed = checkGame(henWeather, henBots, { seeds: 4 }).filter(
        ({ result }) => result === 'fail',
    );
    expect(failed).toEqual([]);
});

describe('a game is refused when', () => {
    test('the finger hides the hero', () => {
        expect(found('fail', undefined, { steer: 'finger' })).toEqual([
            'hero-under-finger',
        ]);
    });

    test('danger comes with nothing to see before it, but not when something shows', () => {
        expect(found('fail', withoutKind('cloud'))).toContain('hidden-danger');
        expect(found('fail')).not.toContain('hidden-danger');
    });

    test('danger comes unseen in later games only', () => {
        const specFor = (seed: number) => {
            const same = bots.specFor?.(seed) ?? spec;
            return seed > 1
                ? withoutKind('cloud')(same)
                : { ...same, timers: [] };
        };
        const greedy = (): Player => (now) =>
            now.entities.find(({ kind }) => kind === 'coin')?.at;
        expect(
            found(
                'fail',
                undefined,
                {},
                { specFor, players: { greedy, careful } },
            ),
        ).toContain('hidden-danger');
    });

    test('danger is hidden behind things that also happen at other times', () => {
        const leaves = (of: GameSpec): GameSpec => ({
            ...withoutKind('cloud')(of),
            kinds: [...of.kinds, { id: 'leaf', radius: 0.2, lifetime: 10 }],
            spawns: [
                ...withoutKind('cloud')(of).spawns,
                ...Array.from({ length: 35 }, (_, i) => ({
                    kind: 'leaf',
                    tick: 20 * i,
                    at: { x: 1, y: 1 },
                })),
            ],
        });
        expect(found('fail', leaves)).toContain('hidden-danger');
    });

    test('a timer takes a lot at once from a counter that is shown', () => {
        const steals =
            (amount: number) =>
            (of: GameSpec): GameSpec => ({
                ...withoutKind('cloud')(of),
                outcomes: [
                    ...of.outcomes,
                    {
                        result: 'won',
                        when: {
                            type: 'counter',
                            counter: 'gems',
                            comparison: 'at-least',
                            value: 99,
                        },
                    },
                ],
                counters: { ...of.counters, gems: 8 },
                contacts: of.contacts.map((rule, i) =>
                    i
                        ? rule
                        : {
                              ...rule,
                              effects: [
                                  ...rule.effects,
                                  { type: 'add', counter: 'gems', amount: 1 },
                              ],
                          },
                ),
                timers: [
                    {
                        at: 200,
                        every: 200,
                        effects: [{ type: 'add', counter: 'gems', amount }],
                    },
                ],
            });
        expect(found('fail', steals(-4))).toContain('hidden-danger');
        expect(found('fail', steals(-1))).not.toContain('hidden-danger');
    });

    test('nothing moves at first', () => {
        expect(found('fail', withoutKind('guard'))).toContain('quiet-start');
    });

    test('what the game itself moves counts, as on the page', () => {
        const led = (of: GameSpec): GameSpec => ({
            ...of,
            kinds: of.kinds.map((kind) =>
                kind.id === 'guard' ? { ...kind, movement: undefined } : kind,
            ),
            commands: [
                {
                    id: 'walk',
                    target: 'guard',
                    effects: [{ type: 'launch', side: 'first', speed: 0.3 }],
                },
            ],
        });
        const mind = (): Player => (now, order) => {
            const guard = now.entities.find(({ kind }) => kind === 'guard');
            if (guard)
                order({
                    command: 'walk',
                    target: guard.id,
                    aim: { x: 1, y: 0 },
                });
            return undefined;
        };
        expect(found('fail', led)).toContain('quiet-start');
        expect(found('fail', led, { mind })).not.toContain('quiet-start');
    });

    test('nobody can win', () => {
        expect(found('fail', withoutKind('coin'))).toContain('no-win');
    });

    test('nobody can lose, and a run can go on for ever', () => {
        const free = (of: GameSpec) => ({
            ...of,
            contacts: of.contacts.slice(0, 2),
            outcomes: of.outcomes.slice(0, 1),
        });
        expect(found('fail', free)).toContain('no-loss');
        expect(found('warn', free)).toContain('never-ends');
    });

    test('a simple habit does as well as thinking', () => {
        const always = () => careful();
        expect(
            found('fail', undefined, {}, { players: { always, careful } }),
        ).toEqual(['habit-wins']);
    });
});

test('an alarm that calms down is no harm', () => {
    const calms = (of: GameSpec): GameSpec => ({
        ...withoutKind('cloud')(of),
        counters: { ...of.counters, alarm: 0 },
        proximity: [
            {
                first: 'hero',
                second: 'guard',
                range: 5,
                enter: [{ type: 'add', counter: 'alarm', amount: 1 }],
            },
        ],
        timers: [
            {
                at: 60,
                every: 60,
                effects: [{ type: 'add', counter: 'alarm', amount: -1 }],
            },
        ],
        outcomes: [
            ...of.outcomes,
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'alarm',
                    comparison: 'at-least',
                    value: 9,
                },
            },
        ],
    });
    expect(found('fail', calms)).toEqual([]);
});

test('a rule that does nothing is named', () => {
    const says = checkGame(
        good,
        {
            ...bots,
            specFor: (seed) => ({
                ...(bots.specFor?.(seed) ?? spec),
                proximity: [
                    {
                        first: 'hero',
                        second: 'exit',
                        range: 3,
                        enter: [
                            { type: 'clear', side: 'first', status: 'wet' },
                        ],
                    },
                ],
                statuses: [{ id: 'wet', duration: 5 }],
            }),
        },
        { seeds: 4 },
    );
    expect(says.map(({ says }) => says).join()).toMatch(
        /Taking these out changes nothing: proximity hero \+ exit enter: clear wet/,
    );
    expect(says.map(({ says }) => says).join()).toMatch(/status wet/);
});

test('what the owner accepts is shown and no longer blocks', () => {
    const accepted = { 'hero-under-finger': 'They steer with a mouse' };
    const page = { steer: 'finger' } as const;
    expect(found('fail', undefined, page, { accepted })).toEqual([]);
    expect(found('accepted', undefined, page, { accepted })).toEqual([
        'hero-under-finger',
    ]);
});
