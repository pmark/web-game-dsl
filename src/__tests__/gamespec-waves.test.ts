import { createSimulation } from '../gamespec/simulation';
import { type GameSpec, type Spawn, parseGameSpec } from '../gamespec/spec';
import { traceTicks } from '../gamespec/trace';

const base = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { gold: 0 },
    contacts: [],
    outcomes: [],
} satisfies Omit<GameSpec, 'kinds' | 'spawns'>;

const spawn = (kind: string, tick = 0, more: Partial<Spawn> = {}): Spawn => ({
    kind,
    tick,
    at: { x: 10, y: 10 },
    ...more,
});
const trace = (spec: GameSpec, ticks: number) =>
    traceTicks(createSimulation(spec), Array(ticks).fill(undefined));

const blade = {
    first: 'blade',
    second: 'foe',
    effects: [{ type: 'damage', side: 'second', amount: 1 }],
} as const;
const cleared = {
    type: 'count',
    of: 'foe',
    comparison: 'at-most',
    value: 0,
} as const;

describe('rewards', () => {
    test('a defeat adds to a counter at once, and other causes don’t', () => {
        const drops = [{ on: 'defeat', counter: 'gold', amount: 5 }] as const;
        const spec: GameSpec = {
            ...base,
            kinds: [
                { id: 'blade', radius: 1 },
                { id: 'imp', radius: 1, health: 2, tags: ['foe'], drops },
                { id: 'ghost', radius: 1, health: 9, lifetime: 1, drops },
            ],
            spawns: [spawn('blade'), spawn('imp'), spawn('ghost')],
            contacts: [blade],
            outcomes: [
                {
                    result: 'won',
                    when: {
                        type: 'counter',
                        counter: 'gold',
                        comparison: 'at-least',
                        value: 5,
                    },
                },
            ],
        };
        expect(trace(spec, 4)).toEqual([
            '1: imp#2 hp 2→1, -ghost#3',
            '2: -imp#2, gold 0→5, won',
        ]);
    });

    test('a status can hold a bounty, and a full room still pays', () => {
        const spec: GameSpec = {
            ...base,
            limits: { entities: 1 },
            statuses: [
                {
                    id: 'marked',
                    drops: [{ on: 'defeat', counter: 'gold', amount: 3 }],
                },
            ],
            kinds: [
                { id: 'blade', radius: 1 },
                { id: 'imp', radius: 1, health: 2, tags: ['foe'] },
            ],
            spawns: [spawn('blade'), spawn('imp')],
            contacts: [
                {
                    ...blade,
                    effects: [
                        { type: 'apply', side: 'second', status: 'marked' },
                        ...blade.effects,
                    ],
                },
            ],
        };
        expect(trace(spec, 3).at(-1)).toBe('2: -imp#2, gold 0→3');
    });
});

describe('waves', () => {
    const waves: GameSpec = {
        ...base,
        states: ['one', 'two', 'rest'],
        kinds: [
            { id: 'blade', radius: 1 },
            { id: 'imp', radius: 1, health: 1, tags: ['foe'] },
        ],
        spawns: [
            spawn('blade'),
            spawn('imp', 2, { state: 'one' }),
            spawn('imp', 4, { state: 'one' }),
            spawn('imp', 0, { state: 'two' }),
            spawn('imp', 3, { state: 'two' }),
        ],
        contacts: [blade],
        transitions: [
            { from: 'one', to: 'two', when: cleared },
            { from: 'two', to: 'rest', when: cleared },
        ],
    };

    test('the next wave waits for the whole one before it, and counts from there', () => {
        expect(trace(waves, 10)).toEqual([
            // Each imp appears and is cut down within one tick, except the one
            // placed at the end of tick 4, when the second wave begins.
            '4: +imp#4, state one→two',
            '5: -imp#4',
            '7: state two→rest',
        ]);
    });

    test('a state that begins again brings its spawns back', () => {
        const spec: GameSpec = {
            ...waves,
            transitions: [
                { from: 'one', to: 'two', when: cleared },
                { from: 'two', to: 'one', when: cleared },
            ],
        };
        const states = trace(spec, 16).filter((line) => /state/.test(line));
        expect(states).toEqual([
            '4: +imp#4, state one→two',
            '7: state two→one',
            '11: +imp#8, state one→two',
            '14: state two→one',
        ]);
        const sim = createSimulation(spec);
        const run = () => Array.from({ length: 16 }, () => sim.step());
        const first = run();
        sim.reset();
        expect(run()).toEqual(first);
    });

    test('leaving a state calls off what it had still to send', () => {
        const spec: GameSpec = {
            ...waves,
            transitions: [
                { from: 'one', to: 'rest', when: { type: 'tick', atLeast: 3 } },
            ],
        };
        expect(createSimulation(spec).snapshot().state).toBe('one');
        expect(trace(spec, 8)).toEqual(['3: state one→rest']);
    });

    test('without states, a count waits for every scheduled spawn', () => {
        const { states: _, transitions: __, ...rest } = waves;
        const spec: GameSpec = {
            ...rest,
            spawns: [spawn('blade'), spawn('imp', 1), spawn('imp', 5)],
            outcomes: [{ result: 'won', when: cleared }],
        };
        expect(trace(spec, 9)).toEqual(['5: won']);
    });

    test('a count follows tags from statuses, and works in both directions', () => {
        const spec: GameSpec = {
            ...base,
            statuses: [{ id: 'cursed', tags: ['foe'] }],
            kinds: [
                { id: 'altar', radius: 1 },
                { id: 'sheep', radius: 1 },
            ],
            spawns: [spawn('altar'), spawn('sheep'), spawn('sheep', 3)],
            contacts: [
                {
                    first: 'altar',
                    second: 'sheep',
                    effects: [
                        { type: 'apply', side: 'second', status: 'cursed' },
                    ],
                },
            ],
            outcomes: [
                {
                    result: 'lost',
                    when: {
                        type: 'count',
                        of: 'foe',
                        comparison: 'at-least',
                        value: 2,
                    },
                },
            ],
        };
        expect(trace(spec, 5)).toEqual([
            '1: sheep#2 +cursed',
            '3: +sheep#3, lost',
        ]);
    });
});

test('a spawn can start wounded, and heals up to the kind’s own health', () => {
    const spec: GameSpec = {
        ...base,
        kinds: [
            { id: 'hero', radius: 1, health: 5 },
            { id: 'spring', radius: 1 },
        ],
        spawns: [spawn('hero', 0, { health: 2 }), spawn('spring')],
        contacts: [
            {
                first: 'spring',
                second: 'hero',
                effects: [{ type: 'heal', side: 'second', amount: 2 }],
            },
        ],
    };
    expect(trace(spec, 4)).toEqual(['1: hero#1 hp 2→4', '2: hero#1 hp 4→5']);
});

test.each([
    ['a reward to an unknown counter', { drop: { counter: 'x', amount: 1 } }],
    ['a reward without an amount', { drop: { counter: 'gold' } }],
    [
        'a drop that is both',
        { drop: { counter: 'gold', amount: 1, kind: 'imp' } },
    ],
    ['a spawn in an unknown state', { spawn: { state: 'x' } }],
    ['a spawn above full health', { spawn: { health: 3 } }],
    ['a spawn with no health left', { spawn: { health: 0 } }],
    ['a count of nothing known', { when: { ...cleared, of: 'x' } }],
    ['a negative count', { when: { ...cleared, value: -1 } }],
])('rejects %s', (_, wrong: Record<string, object>) => {
    expect(() =>
        parseGameSpec({
            ...base,
            states: ['a'],
            kinds: [
                {
                    id: 'imp',
                    radius: 1,
                    health: 2,
                    tags: ['foe'],
                    drops: [
                        {
                            on: 'defeat',
                            ...(wrong.drop ?? { counter: 'gold', amount: 1 }),
                        },
                    ],
                },
            ],
            spawns: [{ ...spawn('imp'), ...wrong.spawn }],
            outcomes: [{ result: 'won', when: wrong.when ?? cleared }],
        }),
    ).toThrow(/Invalid GameSpec/);
});
