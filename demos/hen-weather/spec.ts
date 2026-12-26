/**
 * Hen Weather: catch what the hens drop. Rules only; `game.ts` has the looks.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type { Levels } from '../../src/gamespec/arcade';
import type { GameSpec, Spawn } from '../../src/gamespec/spec';

export const WIDTH = 18;
export const HEIGHT = 26;
/** Where the nest is, and where the ground begins. */
export const NEST_Y = 22;
export const GROUND_Y = 25.4;
/** Catches that end a level. */
export const quota = (level: number) => 10 + 3 * level;

const caught = { type: 'add', counter: 'caught', amount: 1 } as const;
/** Each catch in a row is worth one more than the last. */
const points = (each: number) =>
    [
        { type: 'add', counter: 'row', amount: 1 },
        { type: 'add', counter: 'score', amount: each, times: 'row' },
    ] as const;

export function rules(level: number): GameSpec {
    const falls = Math.min(0.75, 0.3 + 0.035 * level);
    const hens = level < 4 ? 1 : level < 8 ? 2 : 3;
    // Each hen of several lays less often, or nobody could keep up.
    const cooldown = Math.max(6, 15 - level) * (1 + 0.8 * (hens - 1));
    const lay = (kind: string, every: number, chance: number) => ({
        kind,
        cooldown: Math.round(every),
        chance,
    });
    const fall = (speed: number) =>
        [{ type: 'patrol', axis: 'y', speed }] as const;
    const spawns: Spawn[] = [
        { kind: 'nest', tick: 0, at: { x: WIDTH / 2, y: NEST_Y } },
        ...Array.from({ length: hens }, (_, i) => ({
            kind: 'hen',
            tick: 0,
            at: { x: (WIDTH * (i + 1)) / (hens + 1), y: 3 },
        })),
        ...Array.from({ length: 9 }, (_, i) => ({
            kind: 'ground',
            tick: 0,
            at: { x: 1 + 2 * i, y: HEIGHT - 1 },
        })),
    ];
    return {
        version: 1,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, lives: 3, caught: 0, row: 0 },
        statuses: [
            // A hot egg in the nest keeps it warm for a while.
            { id: 'warm', duration: 48, tags: ['heat'], clears: ['chilled'] },
            { id: 'chilled', duration: 20, speed: 0.3 },
            { id: 'dash', duration: 14, speed: 2.2 },
            { id: 'rest', duration: 10, speed: 0 },
            // What makes a hen lay one of the others now and then.
            { id: 'layCold', emitter: lay('cold', cooldown * 2.6, 0.7) },
            { id: 'layHot', emitter: lay('hot', cooldown * 3.4, 0.7) },
        ],
        kinds: [
            { id: 'ground', radius: 1 },
            {
                id: 'hen',
                radius: 1.2,
                movement: [
                    {
                        type: 'patrol',
                        axis: 'x',
                        speed: Math.min(0.55, 0.2 + 0.04 * level),
                    },
                ],
                emitter: lay('egg', cooldown, 0.85),
            },
            {
                id: 'nest',
                radius: 1.5,
                movement: [{ type: 'pointer', axis: 'x', speed: 1.4 }],
            },
            {
                id: 'egg',
                radius: 0.6,
                tags: ['falling', 'dear'],
                movement: fall(falls),
            },
            {
                id: 'gold',
                radius: 0.6,
                tags: ['falling', 'dear'],
                movement: fall(falls * 0.8),
            },
            {
                id: 'cold',
                radius: 0.6,
                tags: ['falling'],
                movement: fall(falls * 0.8),
            },
            // It falls faster, so it can catch up with a cold one in the air.
            {
                id: 'hot',
                radius: 0.6,
                tags: ['falling', 'heat'],
                movement: fall(falls * 1.25),
            },
            { id: 'splat', radius: 0.7, lifetime: 14 },
        ],
        spawns,
        contacts: [
            {
                first: 'ground',
                second: 'dear',
                effects: [
                    { type: 'spawn', side: 'second', kind: 'splat' },
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'lives', amount: -1 },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
            {
                first: 'ground',
                second: 'falling',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'nest',
                second: 'egg',
                effects: [
                    { type: 'remove', side: 'second' },
                    caught,
                    ...points(1),
                ],
            },
            {
                first: 'nest',
                second: 'gold',
                effects: [
                    { type: 'remove', side: 'second' },
                    caught,
                    ...points(5),
                ],
            },
            {
                first: 'nest',
                second: 'hot',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'apply', side: 'first', status: 'warm' },
                    caught,
                    ...points(2),
                ],
            },
            // Warmth comes first: a cold egg near it has turned before it can chill.
            {
                first: 'nest',
                second: 'cold',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'apply', side: 'first', status: 'chilled' },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
        ],
        proximity: [
            // Whatever is warm thaws a cold egg: a hot egg passing by, or a warm nest.
            {
                first: 'heat',
                second: 'cold',
                range: 3.2,
                enter: [{ type: 'become', side: 'second', kind: 'gold' }],
            },
        ],
        timers: [
            // Nobody can tell where a hen goes next.
            {
                at: 30,
                every: 23,
                target: 'hen',
                effects: [
                    {
                        type: 'apply',
                        side: 'first',
                        status: 'dash',
                        chance: 0.4,
                    },
                    {
                        type: 'apply',
                        side: 'first',
                        status: 'rest',
                        chance: 0.25,
                    },
                ],
            },
            ...(level > 1
                ? [
                      {
                          at: 1,
                          target: 'hen',
                          effects: [
                              {
                                  type: 'apply',
                                  side: 'first',
                                  status: 'layCold',
                              },
                              {
                                  type: 'apply',
                                  side: 'first',
                                  status: 'layHot',
                              },
                          ],
                      } as const,
                  ]
                : []),
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'lives',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'caught',
                    comparison: 'at-least',
                    value: quota(level),
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'lives', 'row'],
    score: 'score',
    spec({ level, seed, carried }) {
        const spec = rules(level);
        // Every third level gives a lost life back.
        const bonus = level % 3 === 0 && carried.lives < 3 ? 1 : 0;
        return {
            ...spec,
            seed,
            counters: {
                ...spec.counters,
                ...carried,
                lives: (carried.lives ?? 3) + bonus,
            },
        };
    },
};
