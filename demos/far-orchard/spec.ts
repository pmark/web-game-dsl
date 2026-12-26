/**
 * Far Orchard: fly low, pick fruit and tow it home before dark. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import { randomFrom } from '../../src/gamespec/random';
import type { Contact, GameSpec, Spawn } from '../../src/gamespec/spec';
import { createTerrain, hills } from '../../src/gamespec/terrain';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 110;
export const HEIGHT = 42;
export const HOME_X = 12;
export const HULL = 4;
const GRAVITY = 0.006;
/** Touching anything solid faster than this hurts. */
const HARD = 0.3;
const CRUST = 0.9;

export const pilot: PilotOptions = {
    kind: 'ship',
    command: 'fly',
    top: 0.38,
    thrust: 0.02,
    gravity: GRAVITY,
};

/** The ground of a level. The page draws the same line that the rules use. */
export const land = ({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) =>
    createTerrain(
        hills({
            seed,
            width: WIDTH,
            high: Math.max(18, 28 - level),
            low: 37,
            step: 9,
            flats: [{ x: HOME_X, half: 4 }],
        }),
    );

export const fruitIn = (level: number) => Math.min(12, 3 + level);
/** Seconds until dark. */
export const daylight = (level: number) => 50 + 6 * Math.min(level, 8);

const hurt = { type: 'apply', side: 'second', status: 'jolted' } as const;

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const ground = land(start);
    const random = randomFrom(seed, 'orchard');
    /** Places spread over the land beyond home, each in its own stretch. */
    const spread = (count: number, from: number) =>
        Array.from({ length: count }, (_, i) => {
            const each = (WIDTH - 5 - from) / count;
            return from + each * (i + 0.15 + 0.7 * random.next());
        });
    const down = { x: 0, y: GRAVITY };
    const spawns: Spawn[] = [
        ...ground
            .crust(CRUST, 0.8)
            .map((at) => ({ kind: 'ground', tick: 0, at })),
        { kind: 'home', tick: 0, at: { x: HOME_X, y: ground.at(HOME_X) - 1 } },
        {
            kind: 'ship',
            tick: 0,
            at: { x: HOME_X, y: ground.at(HOME_X) - 7 },
        },
        ...spread(fruitIn(level), 26).flatMap((x) => [
            { kind: 'tree', tick: 0, at: { x, y: ground.at(x) - 1.2 } },
            { kind: 'fruit', tick: 0, at: { x, y: ground.at(x) - 2 } },
        ]),
        ...spread(Math.min(9, 1 + level), 34).map((x) => ({
            kind: 'spitter',
            tick: 0,
            at: { x, y: ground.at(x) - 0.7 },
        })),
        ...spread(level < 2 ? 0 : level < 5 ? 1 : 2, 40).map((x) => ({
            kind: 'moonlet',
            tick: 0,
            at: { x, y: 10 + 3 * random.next() },
        })),
    ];
    const solid = (second: string, keep: number): Contact => ({
        first: 'solid',
        second,
        effects: [
            { type: 'push', side: 'second' },
            { type: 'bounce', side: 'second', keep },
        ],
    });
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            score: 0,
            hull: HULL,
            ...carried,
            light: daylight(level),
            home: 0,
            row: 0,
        },
        // It brings one knock, however often it is renewed, so one crash costs
        // one hull. The second after it is safe.
        statuses: [
            {
                id: 'jolted',
                duration: TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'hull', amount: -1 }],
            },
            { id: 'ground', radius: CRUST, tags: ['solid'] },
            { id: 'tree', radius: 1.2 },
            { id: 'home', radius: 3 },
            {
                id: 'ship',
                radius: 0.9,
                gravity: down,
                edge: 'bounce',
                emitter: {
                    kind: 'seed',
                    cooldown: 11,
                    aim: { target: 'spitter', range: 11, speed: 0.9 },
                },
            },
            { id: 'seed', radius: 0.25, lifetime: 16 },
            // It waits on its tree.
            { id: 'fruit', radius: 0.7, tags: ['ripe'] },
            // On the line behind the ship.
            {
                id: 'cargo',
                radius: 0.6,
                tags: ['crop'],
                movement: [
                    { type: 'follow', distance: 1.5, speed: 0.6, trail: true },
                ],
            },
            // Shot off the line. It falls, and rolls down into a valley.
            {
                id: 'windfall',
                radius: 0.6,
                tags: ['ripe', 'crop'],
                gravity: down,
                edge: 'bounce',
            },
            {
                id: 'spitter',
                radius: 1,
                health: 3,
                drops: [{ on: 'defeat', counter: 'score', amount: 15 }],
                emitter: {
                    kind: 'spit',
                    cooldown: Math.max(40, 78 - 4 * level),
                    aim: { target: 'ship', range: 14, speed: 0.3 },
                },
            },
            {
                id: 'spit',
                radius: 0.35,
                lifetime: 100,
                gravity: { x: 0, y: 0.001 },
            },
            // A little moon. What comes near it falls toward it.
            {
                id: 'moonlet',
                radius: 1.6,
                tags: ['solid'],
                carries: [{ kind: 'well' }],
            },
            {
                id: 'well',
                radius: 9,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
        ],
        spawns,
        commands: [
            {
                id: 'fly',
                target: 'ship',
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: pilot.thrust,
                        adds: true,
                    },
                ],
            },
        ],
        contacts: [
            // Everything that flies free bends around a moonlet, shots too.
            ...(
                [
                    ['ship', 0.008],
                    ['spit', 0.01],
                    ['seed', 0.03],
                    ['windfall', 0.008],
                ] as const
            ).map(
                ([second, pull]): Contact => ({
                    first: 'well',
                    second,
                    effects: [
                        {
                            type: 'launch',
                            side: 'second',
                            speed: -pull,
                            adds: true,
                        },
                    ],
                }),
            ),
            {
                first: 'solid',
                second: 'ship',
                speed: { above: HARD },
                effects: [hurt],
            },
            solid('ship', 0.35),
            solid('windfall', 0.4),
            {
                first: 'solid',
                second: 'spit',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'ship',
                second: 'ripe',
                effects: [
                    { type: 'join', side: 'second' },
                    { type: 'become', side: 'second', kind: 'cargo' },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
            {
                first: 'home',
                second: 'crop',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'home', amount: 1 },
                    { type: 'add', counter: 'light', amount: 4 },
                    // Each one in a line is worth more than the last.
                    { type: 'add', counter: 'row', amount: 1 },
                    { type: 'add', counter: 'score', amount: 10, times: 'row' },
                ],
            },
            {
                first: 'spit',
                second: 'cargo',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'windfall' },
                ],
            },
            {
                first: 'spit',
                second: 'ship',
                effects: [{ type: 'remove', side: 'first' }, hurt],
            },
            {
                first: 'seed',
                second: 'spitter',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
        ],
        timers: [
            {
                at: TICKS_PER_SECOND,
                every: TICKS_PER_SECOND,
                effects: [{ type: 'add', counter: 'light', amount: -1 }],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'home',
                    comparison: 'at-least',
                    value: fruitIn(level),
                },
            },
            ...(['hull', 'light'] as const).map((counter) => ({
                result: 'lost' as const,
                when: {
                    type: 'counter' as const,
                    counter,
                    comparison: 'at-most' as const,
                    value: 0,
                },
            })),
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'hull'],
    score: 'score',
    spec(start) {
        const { carried } = start;
        // Each level mends a little.
        const hull = Math.min(HULL, (carried.hull ?? HULL) + 1);
        return rules({ ...start, carried: { ...carried, hull } });
    },
};
