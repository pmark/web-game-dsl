import { createSimulation } from '../gamespec/simulation';
import type { ContactEffect, EntityKind, GameSpec } from '../gamespec/spec';

const ENDS: readonly ContactEffect[] = [
    { type: 'remove', side: 'first' },
    { type: 'damage', side: 'second', amount: 1 },
];

/** A shot flies along y = 10 from x = 2, past an imp of radius 0.6 near x = 10. */
function shoot({
    speed = 5,
    y = 10,
    effects = ENDS,
    again = [],
    imp = {},
    ticks = 4,
}: {
    speed?: number;
    y?: number;
    effects?: readonly ContactEffect[];
    /** A second rule for the same pair. */
    again?: readonly ContactEffect[];
    imp?: Partial<EntityKind>;
    ticks?: number;
}) {
    const spec: GameSpec = {
        version: 1,
        arena: { width: 40, height: 20 },
        counters: { hits: 0 },
        kinds: [
            {
                id: 'shot',
                radius: 0.4,
                drops: [{ on: 'remove', kind: 'spark' }],
            },
            { id: 'imp', radius: 0.6, health: 1, ...imp },
            { id: 'spark', radius: 0.1 },
        ],
        spawns: [
            {
                kind: 'shot',
                tick: 0,
                at: { x: 2, y: 10 },
                velocity: { x: speed, y: 0 },
            },
            { kind: 'imp', tick: 0, at: { x: 10, y } },
        ],
        contacts: [effects, again].map((effects) => ({
            first: 'shot',
            second: 'imp',
            effects,
        })),
        outcomes: [],
    };
    const sim = createSimulation(spec);
    return Array.from({ length: ticks }, () => sim.step());
}
const kinds = (states: ReturnType<typeof shoot>) =>
    states[states.length - 1].entities.map(({ kind }) => kind);

describe('fast shots', () => {
    test('hit what they pass over at any speed, and leave drops where they met', () => {
        for (const speed of [2, 3, 5, 12, 100]) {
            const states = shoot({ speed, ticks: 5 });
            expect(kinds(states)).toEqual(['spark']);
        }
        const spark = shoot({ speed: 5 })[3].entities[0].at;
        expect(spark.x).toBeCloseTo(9);
        expect(spark.y).toBeCloseTo(10);
    });

    test('miss what lies beside their path or beyond this tick', () => {
        expect(kinds(shoot({ y: 11.1 }))).toEqual(['shot', 'imp']);
        // Tick 1 ends at x = 7, still short of the imp.
        expect(kinds(shoot({ ticks: 1 }))).toEqual(['shot', 'imp']);
    });

    test('touch once and fly on if the hit does not stop them', () => {
        const add = [{ type: 'add', counter: 'hits', amount: 1 }] as const;
        const last = shoot({ effects: add })[3];
        expect(last.counters.hits).toBe(1);
        expect(last.entities[0].at.x).toBe(22);
    });

    test('bounce off a thin target from the side they came from', () => {
        const bounce = [{ type: 'bounce', side: 'first', axis: 'x' }] as const;
        const xs = shoot({ effects: bounce }).map(
            ({ entities }) => entities[0].at.x,
        );
        [7, 9, 4, -1].forEach((x, i) => expect(xs[i]).toBeCloseTo(x));
    });

    test('stop at a wall', () => {
        const wall = [{ type: 'push', side: 'first' }] as const;
        const xs = shoot({ effects: wall }).map(
            ({ entities }) => entities[0].at.x,
        );
        [7, 9, 9, 9].forEach((x, i) => expect(xs[i]).toBeCloseTo(x));
    });

    test('every rule for the pair sees a touch that stopped one of them', () => {
        // Speeds and heights that round differently.
        for (let i = 0; i < 200; i++) {
            const states = shoot({
                speed: 3 + i * 0.0137,
                y: 10 + (i % 7) * 0.05,
                effects: [{ type: 'push', side: 'first' }],
                again: [{ type: 'add', counter: 'hits', amount: 1 }],
            });
            expect(states[3].counters.hits).toBeGreaterThan(0);
        }
    });

    test('knock things onward, not back toward the shooter', () => {
        const knock = [
            { type: 'push', side: 'second', share: 0, distance: 1 },
        ] as const;
        const last = shoot({ effects: knock })[3];
        expect(last.entities.map(({ at }) => at.x)).toEqual([22, 11]);
    });

    test('an orbiter does not touch what its circle goes around', () => {
        const sim = createSimulation({
            version: 1,
            arena: { width: 20, height: 20 },
            counters: { hits: 0 },
            kinds: [
                { id: 'hero', radius: 1, carries: [{ kind: 'orb' }] },
                {
                    id: 'orb',
                    radius: 0.5,
                    movement: [{ type: 'orbit', distance: 5, period: 2 }],
                },
            ],
            spawns: [{ kind: 'hero', tick: 0, at: { x: 10, y: 10 } }],
            contacts: [
                {
                    first: 'orb',
                    second: 'hero',
                    effects: [{ type: 'add', counter: 'hits', amount: 1 }],
                },
            ],
            outcomes: [],
        });
        for (let i = 0; i < 6; i++) sim.step();
        expect(sim.snapshot().counters.hits).toBe(0);
    });
});
