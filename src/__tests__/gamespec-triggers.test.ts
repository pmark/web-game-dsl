/**
 * Runs every recipe in docs/gamespec-triggers.md exactly as written, and covers
 * what those recipes rely on: `clear`, timers with a `target`, and messages that
 * say how to fix a rule.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import {
    type GameSpec,
    type Point,
    type Timer,
    parseGameSpec,
} from '../gamespec/spec';

const guide = readFileSync(
    join(__dirname, '../../docs/gamespec-triggers.md'),
    'utf8',
);
const [intro, ...sections] = guide.split(/^### /m);
const jsonIn = (text: string): Partial<GameSpec> =>
    JSON.parse(text.match(/```json\n([\s\S]*?)```/)?.[1] ?? '');
const base = jsonIn(intro) as GameSpec;
const recipes = new Map(
    sections.map((text) => [text.split('\n')[0], jsonIn(text)]),
);

/** Adds a recipe's lists and counters to the base game's. */
function combine(part: Partial<GameSpec>): GameSpec {
    const spec: Record<string, unknown> = { ...base };
    for (const [key, value] of Object.entries(part)) {
        const old = spec[key];
        spec[key] = Array.isArray(value)
            ? [...(Array.isArray(old) ? old : []), ...value]
            : { ...(old as object), ...(value as object) };
    }
    return parseGameSpec(spec);
}

const at = (x: number, y: number): Point => ({ x, y });
const all = ({ entities }: GameSnapshot, kind: string) =>
    entities.filter((entity) => entity.kind === kind);
const hero = (snapshot: GameSnapshot) => all(snapshot, 'hero')[0];

/** Holds the pointer at a point for some ticks and returns every snapshot. */
function player(part: Partial<GameSpec>) {
    const sim = createSimulation(combine(part));
    return (ticks: number, point?: Point) =>
        Array.from({ length: ticks }, () => sim.step(point));
}
const last = (states: GameSnapshot[]) => states[states.length - 1];

test('a load that is enough stays so once it is home', () => {
    const go = player(recipes.get('Say when there is enough to finish') ?? {});
    go(20, at(16, 20));
    go(30, at(5, 30));
    expect(last(go(20))).toMatchObject({
        state: 'enough',
        counters: { home: 2, carried: 0, total: 2 },
    });
});

describe('the recipes', () => {
    const checks: Record<string, (go: ReturnType<typeof player>) => void> = {
        'Find an ability, or a key'(go) {
            const shut = last(go(40, at(35, 20)));
            expect(hero(shut).at.x).toBeLessThan(18);
            expect(all(shut, 'gate')).toHaveLength(1);
            expect(last(go(30, at(5, 30))).counters.keys).toBe(1);
            const open = last(go(60, at(20, 20)));
            expect(all(open, 'gate')).toHaveLength(0);
            expect(hero(open).at.x).toBeCloseTo(20);
        },
        'Say when there is enough to finish'(go) {
            expect(last(go(3, at(16, 20))).state).toBe('gather');
            expect(last(go(17, at(16, 20)))).toMatchObject({
                state: 'enough',
                counters: { home: 0, carried: 2, total: 2 },
            });
            // The storm takes it.
            expect(last(go(45))).toMatchObject({
                state: 'gather',
                counters: { home: 0, carried: 0, total: 0 },
            });
        },
        'Hurt once per touch'(go) {
            expect(hero(last(go(40, at(20, 20)))).health).toBe(8);
            expect(hero(last(go(20, at(5, 20)))).health).toBe(8);
            expect(hero(last(go(20, at(20, 20)))).health).toBe(6);
        },
        'Have a status only while touching'(go) {
            go(16, at(20, 20));
            for (const state of go(20, at(20, 20)))
                expect(hero(state).statuses).toEqual(['shielded']);
            expect(hero(last(go(7, at(5, 20)))).statuses ?? []).toEqual([]);
        },
        'Land softly or break'(go) {
            expect(last(go(20)).counters).toEqual({ landed: 1, broken: 0 });
            expect(last(go(40)).counters).toEqual({ landed: 1, broken: 1 });
        },
        'Heal every few ticks while touching'(go) {
            expect(hero(last(go(15, at(5, 10)))).health).toBe(4);
            const start = hero(last(go(17, at(20, 20)))).health ?? 0;
            expect(hero(last(go(30))).health).toBe(start + 3);
            go(4, at(5, 20));
            const away = hero(last(go(1))).health;
            expect(hero(last(go(20))).health).toBe(away);
        },
        'Set on fire, spread it and put it out'(go) {
            expect(hero(last(go(14, at(20, 20)))).statuses).toContain(
                'burning',
            );
            const wet = last(go(12, at(20, 30)));
            expect(hero(wet).statuses ?? []).toEqual([]);
            for (const { statuses } of all(wet, 'log'))
                expect(statuses ?? []).toEqual([]);
            go(12, at(20, 20));
            const lit = last(go(10, at(28, 20)));
            expect(all(lit, 'log')).toHaveLength(2);
            for (const { statuses } of all(lit, 'log'))
                expect(statuses).toContain('burning');
        },
        'Spring a trap once'(go) {
            const end = last(go(30, at(20, 20)));
            expect(all(end, 'trap')).toHaveLength(0);
            expect(all(end, 'bat')).toHaveLength(2);
        },
        'Hurt everything near a hit, once'(go) {
            const end = last(go(40));
            expect(all(end, 'orc').map(({ health }) => health)).toEqual([
                2, 2, 5,
            ]);
            expect(all(end, 'rocket')).toHaveLength(0);
            expect(all(end, 'blast')).toHaveLength(0);
        },
        'Change every enemy at a set time'(go) {
            for (const { statuses } of all(last(go(49)), 'wolf'))
                expect(statuses ?? []).toEqual([]);
            for (const { statuses } of all(last(go(100)), 'wolf'))
                expect(statuses).toEqual(['enraged']);
        },
        'Make one touch change things everywhere'(go) {
            const alert = (state: GameSnapshot) =>
                all(state, 'guard').map(({ statuses }) => statuses ?? []);
            expect(alert(last(go(10)))).toEqual([[], []]);
            const rung = last(go(30, at(20, 20)));
            expect(alert(rung)).toEqual([['alert'], ['alert']]);
            expect(all(rung, 'ring')).toHaveLength(0);
        },
        'Count defeats'(go) {
            const end = last(go(40, at(35, 20)));
            expect(end.counters.defeated).toBe(2);
        },
        'Score a combo, and lose it'(go) {
            const past = (x: number) => last(go(10, at(x, 20))).counters;
            expect(past(10)).toEqual({ combo: 1, score: 10 });
            expect(past(20)).toEqual({ combo: 2, score: 30 });
            expect(past(30)).toEqual({ combo: 0, score: 30 });
        },
        'Gather followers in a line'(go) {
            const end = last(go(40, at(35, 20)));
            expect(all(end, 'stray')).toHaveLength(0);
            const places = all(end, 'friend').map(({ at }) => at.x);
            expect(places[0]).toBeCloseTo(33);
            expect(places[1]).toBeCloseTo(31);
        },
        'Do things in order'(go) {
            go(30, at(30, 10));
            expect(last(go(5)).counters.pressed).toBe(0);
            expect(last(go(30, at(10, 10))).status).toBe('running');
            expect(last(go(30, at(30, 10))).status).toBe('won');
        },
        'Send in a boss at a score'(go) {
            for (const state of go(60, at(20, 20)))
                expect(all(state, 'boss').length).toBeLessThanOrEqual(
                    state.counters.score >= 2 ? 1 : 0,
                );
            const end = last(go(20));
            expect(all(end, 'boss')).toHaveLength(1);
            expect(all(end, 'boss')[0].statuses).toEqual(['angry']);
        },
    };

    test('each have a check here', () => {
        expect([...recipes.keys()]).toEqual(Object.keys(checks));
    });

    test.each(Object.entries(checks))('%s', (name, check) => {
        check(player(recipes.get(name) ?? {}));
    });
});

describe('clear', () => {
    const wet = { id: 'wet', tags: ['damp'] };
    const cloud = { id: 'cloud', radius: 1 };
    const spawns = [{ tick: 0, kind: 'cloud', at: at(5, 20) }];
    const apply = { type: 'apply', side: 'first', status: 'wet' } as const;
    const clear = { type: 'clear', side: 'first', status: 'wet' } as const;

    test.each([
        ['apply then clear', [apply, clear], []],
        ['clear then apply', [clear, apply], ['wet']],
        ['clear alone', [clear], []],
    ])('the later effect wins: %s', (_, effects, statuses) => {
        const go = player({
            statuses: [wet],
            kinds: [cloud],
            spawns,
            contacts: [{ first: 'hero', second: 'cloud', effects }],
        });
        expect(hero(last(go(3))).statuses ?? []).toEqual(statuses);
    });

    test('takes the tags and carried things away with the status', () => {
        const go = player({
            counters: { damp: 0 },
            statuses: [{ ...wet, carries: [{ kind: 'drip' }] }],
            kinds: [
                cloud,
                {
                    id: 'drip',
                    radius: 0.1,
                    movement: [{ type: 'orbit', distance: 1, period: 9 }],
                },
            ],
            spawns,
            timers: [
                { at: 1, target: 'hero', effects: [apply] },
                { at: 5, target: 'damp', effects: [clear] },
                {
                    at: 1,
                    every: 1,
                    target: 'damp',
                    effects: [{ type: 'add', counter: 'damp', amount: 1 }],
                },
            ],
        });
        const before = last(go(4));
        expect(all(before, 'drip')).toHaveLength(1);
        const after = last(go(6));
        expect(all(after, 'drip')).toHaveLength(0);
        // Ticks 2 to 5: the tag counts from the tick after the status.
        expect(after.counters.damp).toBe(4);
    });
});

test('a status works on the ticks after it is applied, for its duration', () => {
    const go = player({
        statuses: [{ id: 'frozen', duration: 30, speed: 0 }],
        timers: [
            {
                at: 5,
                target: 'hero',
                effects: [{ type: 'apply', side: 'first', status: 'frozen' }],
            },
        ],
    });
    const x = go(40, at(39, 20)).map((state) => hero(state).at.x);
    expect(x[4]).toBe(10); // Tick 5, when it is applied.
    expect(x[34]).toBe(10); // Tick 35, its last.
    expect(x[35]).toBe(11);
});

describe('a timer with a target', () => {
    const imp = { id: 'imp', radius: 1, health: 3 };
    const spawns = [
        { tick: 0, kind: 'imp', at: at(30, 10) },
        { tick: 0, kind: 'imp', at: at(30, 20) },
        { tick: 3, kind: 'imp', at: at(30, 30) },
    ];
    const count = { type: 'add', counter: 'n', amount: 1 } as const;
    const run = (timer: Timer, ticks: number) =>
        player({
            counters: { n: 0 },
            kinds: [imp, { id: 'ash', radius: 0.1 }],
            spawns,
            timers: [timer],
        })(ticks);

    test('adds once per match, and once without a target', () => {
        const effects = [count];
        expect(last(run({ at: 2, effects }, 9)).counters.n).toBe(1);
        const targeted = { at: 2, target: 'imp', effects };
        expect(last(run(targeted, 9)).counters.n).toBe(2);
        // The third imp arrives on tick 3 itself, in time for its timer.
        expect(last(run({ ...targeted, at: 3 }, 9)).counters.n).toBe(3);
    });

    test('hurts, defeats and leaves things behind', () => {
        const states = run(
            {
                at: 4,
                every: 2,
                target: 'imp',
                effects: [
                    { type: 'spawn', side: 'first', kind: 'ash' },
                    { type: 'damage', side: 'first', amount: 2 },
                ],
            },
            8,
        );
        expect(all(states[3], 'imp').map(({ health }) => health)).toEqual([
            1, 1, 1,
        ]);
        expect(all(last(states), 'imp')).toHaveLength(0);
        expect(all(last(states), 'ash')).toHaveLength(6);
    });

    test('passes over what was already removed in that tick', () => {
        const go = player({
            counters: { n: 0 },
            kinds: [{ ...imp, health: 1 }],
            spawns: [{ tick: 0, kind: 'imp', at: at(5, 20) }],
            contacts: [
                {
                    first: 'hero',
                    second: 'imp',
                    effects: [{ type: 'damage', side: 'second', amount: 1 }],
                },
            ],
            timers: [{ at: 1, target: 'imp', effects: [count] }],
        });
        expect(last(go(3)).counters.n).toBe(0);
    });

    test('with a state starts over each time the state begins', () => {
        const swap = (from: string, to: string, value: number) => ({
            from,
            to,
            when: {
                type: 'counter',
                counter: 'clock',
                comparison: 'at-least',
                value,
            } as const,
        });
        const go = player({
            counters: { n: 0, clock: 0 },
            states: ['day', 'night', 'dawn'],
            timers: [
                {
                    at: 1,
                    every: 1,
                    effects: [{ type: 'add', counter: 'clock', amount: 1 }],
                },
                { at: 3, every: 4, state: 'night', effects: [count] },
            ],
            transitions: [swap('day', 'night', 5), swap('night', 'dawn', 13)],
        });
        // Night begins on tick 5 and ends on tick 13.
        const counts = go(20).map(({ counters }) => counters.n);
        expect(counts.indexOf(1) + 1).toBe(8);
        expect(counts.indexOf(2) + 1).toBe(12);
        expect(counts[19]).toBe(2);
    });

    test('rolls each effect for each match, the same way every time', () => {
        const luck = { ...count, chance: 0.5 };
        const effects = [luck, { ...luck, counter: 'm' }];
        const play = (target?: string) =>
            last(
                player({
                    counters: { n: 0, m: 0 },
                    kinds: [imp],
                    spawns: Array.from({ length: 10 }, (_, index) => ({
                        tick: 0,
                        kind: 'imp',
                        at: at(3 + index * 3, 5),
                    })),
                    timers: [{ at: 1, every: 1, target, effects }].map(
                        ({ target, ...timer }) =>
                            target ? { ...timer, target } : timer,
                    ),
                })(40),
            ).counters;
        const each = play('imp');
        expect(each.n).toBeGreaterThan(150);
        expect(each.n).toBeLessThan(250);
        expect(each.m).not.toBe(each.n);
        expect(play('imp')).toEqual(each);
        const once = play();
        expect(once.n).toBeGreaterThan(10);
        expect(once.n).toBeLessThan(30);
    });

    test('turns a carried thing into a kind that needs an owner', () => {
        const run = player({
            kinds: [
                { ...imp, carries: [{ kind: 'egg' }] },
                { id: 'egg', radius: 1 },
                {
                    id: 'pet',
                    radius: 1,
                    movement: [{ type: 'follow', distance: 3, speed: 1 }],
                },
            ],
            spawns: [{ tick: 0, kind: 'imp', at: at(20, 20) }],
            timers: [
                {
                    at: 3,
                    target: 'egg',
                    effects: [{ type: 'become', side: 'first', kind: 'pet' }],
                },
            ],
        });
        expect(last(run(3)).entities.map(({ kind }) => kind)).toContain('pet');
    });

    test('that matches nothing does nothing', () => {
        const states = run({ at: 2, target: 'ash', effects: [count] }, 9);
        expect(last(states).counters.n).toBe(0);
    });
});

describe('messages say how to fix the rule', () => {
    const contact = { first: 'hero', second: 'coin', effects: [] };
    const good = {
        counters: { coins: 0, gems: 0 },
        states: ['play', 'done'],
        statuses: [{ id: 'fast', speed: 2 }],
        kinds: [{ id: 'coin', radius: 1, tags: ['loot'] }],
    };
    const effect = (value: object) => ({
        contacts: [{ ...contact, effects: [value] }],
    });

    test.each<[string, object]>([
        [
            'contacts[0].effects[0].counter: expected a declared counter (coins or gems), but got "coin"',
            effect({ type: 'add', counter: 'coin', amount: 1 }),
        ],
        [
            'contacts[0].effects[0].amount: expected a finite number, but it is missing',
            effect({ type: 'add', counter: 'coins' }),
        ],
        [
            'contacts[0].effects[0].status: expected a declared status (fast), but got "slow"',
            effect({ type: 'apply', side: 'first', status: 'slow' }),
        ],
        [
            'contacts[0].effects[0].type: expected add, set, remove, damage, heal, bounce, launch, apply, clear, spawn, become, join, swap or push, but got "kill"',
            effect({ type: 'kill', side: 'first' }),
        ],
        [
            "contacts[0].effects[0].side: expected a kind with `health`, which coin doesn't have",
            effect({ type: 'damage', side: 'second', amount: 1 }),
        ],
        [
            'contacts[0].second: expected a declared kind or tag (hero, coin or loot), but got "coins"',
            { contacts: [{ ...contact, second: 'coins' }] },
        ],
        [
            'contacts[0].state: expected a declared state (play or done), but got "end"',
            { contacts: [{ ...contact, state: 'end' }] },
        ],
        [
            'proximity[0].state: expected no `state`, because proximity runs in every state',
            {
                proximity: [
                    { first: 'hero', second: 'coin', range: 2, state: 'play' },
                ],
            },
        ],
        [
            'proximity[0].effects: expected a known field (first, second, range, enter or leave)',
            {
                proximity: [
                    { first: 'hero', second: 'coin', range: 2, effects: [] },
                ],
            },
        ],
        [
            'contacts[0].effects: expected a plain array, which may be empty, but it is missing',
            { contacts: [{ first: 'hero', second: 'coin' }] },
        ],
        [
            'timers[0].effects[0].type: expected add or set, or a `target` kind or tag on the timer for this effect to act on, but got "apply"',
            {
                timers: [
                    {
                        at: 1,
                        effects: [
                            { type: 'apply', side: 'first', status: 'fast' },
                        ],
                    },
                ],
            },
        ],
        [
            'timers[0].target: expected a declared kind or tag (hero, coin or loot), but got "coins"',
            { timers: [{ at: 1, target: 'coins', effects: [] }] },
        ],
        [
            'timers[0].at: expected an integer >= 1, but got 5n',
            { timers: [{ at: BigInt(5), effects: [] }] },
        ],
        ...['bounce', 'kill'].map((type): [string, object] => [
            `timers[0].effects[0].type: expected add or set, but got "${type}"`,
            { timers: [{ at: 1, effects: [{ type, side: 'first' }] }] },
        ]),
        [
            'timers[0].effects[0].chanse: expected a known field (type, side or chance)',
            {
                timers: [
                    {
                        at: 1,
                        target: 'coin',
                        effects: [
                            { type: 'remove', side: 'first', chanse: 0.5 },
                        ],
                    },
                ],
            },
        ],
        [
            'timers[0].effects[0].side: expected first, the `target`, but got "second"',
            {
                timers: [
                    {
                        at: 1,
                        target: 'coin',
                        effects: [{ type: 'remove', side: 'second' }],
                    },
                ],
            },
        ],
        [
            'timers[0].effects[0].type: expected add, set, remove, damage, heal, apply, clear, spawn or become, but got "bounce"',
            {
                timers: [
                    {
                        at: 1,
                        target: 'coin',
                        effects: [{ type: 'bounce', side: 'first', axis: 'x' }],
                    },
                ],
            },
        ],
        [
            'kinds[2].drops[0].on: expected a cause other than defeat, unless box gets `health`',
            {
                kinds: [
                    ...good.kinds,
                    {
                        id: 'box',
                        radius: 1,
                        drops: [{ on: 'defeat', kind: 'coin' }],
                    },
                ],
            },
        ],
        [
            "kinds[2].radius: expected less than 20, half the arena's shorter side (to act across a wider area, use a proximity range), but got 30",
            { kinds: [...good.kinds, { id: 'aura', radius: 30 }] },
        ],
    ])('%s', (message, wrong) => {
        const spec = { ...base, ...good, ...wrong } as GameSpec;
        const kinds = [...base.kinds, ...spec.kinds];
        expect(() => parseGameSpec({ ...spec, kinds })).toThrow(
            new TypeError(`Invalid GameSpec at ${message}`),
        );
    });

    test('names nothing when nothing is declared, and shortens long lists', () => {
        const wrong = effect({ type: 'add', counter: 'x', amount: 1 });
        const refuse = (counters: object) => {
            try {
                parseGameSpec({
                    ...base,
                    ...good,
                    ...wrong,
                    kinds: [...base.kinds, ...good.kinds],
                    counters,
                });
            } catch (error) {
                return String(error);
            }
        };
        expect(refuse({})).toContain(
            'a declared counter, and none are declared, but got "x"',
        );
        const many = Object.fromEntries(
            Array.from({ length: 25 }, (_, index) => [`c${index}`, 0]),
        );
        expect(refuse(many)).toContain('c19, or 5 more), but got "x"');
    });

    test('a `when` counts before any contact of the tick acts', () => {
        const has = (value: number) =>
            ({
                type: 'counter',
                counter: 'hits',
                comparison: 'at-most',
                value,
            }) as const;
        const add = { type: 'add', counter: 'hits', amount: 1 } as const;
        const rule = {
            first: 'one',
            second: 'two',
            when: has(0),
            effects: [add],
        } as const;
        const run = createSimulation({
            version: 1,
            arena: { width: 20, height: 20 },
            counters: { hits: 0 },
            kinds: [
                { id: 'one', radius: 1 },
                { id: 'two', radius: 1 },
            ],
            spawns: ['one', 'two'].map((kind) => ({
                kind,
                tick: 0,
                at: { x: 10, y: 10 },
            })),
            // Both hold when the tick begins, and neither does after it.
            contacts: [rule, rule],
            outcomes: [],
        });
        expect(run.step().counters.hits).toBe(2);
        expect(run.step().counters.hits).toBe(2);
        expect(() =>
            parseGameSpec({
                version: 1,
                arena: { width: 20, height: 20 },
                counters: { hits: 0 },
                kinds: [{ id: 'one', radius: 1 }],
                spawns: [],
                contacts: [
                    {
                        first: 'one',
                        second: 'one',
                        when: { type: 'state', state: 'x' },
                        effects: [add],
                    },
                ],
                outcomes: [],
            }),
        ).toThrow(/contacts\[0\]\.when/);
    });
});
