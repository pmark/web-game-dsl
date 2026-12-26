/**
 * Yeti Airlift: land by stranded hikers, carry them home and keep yetis busy
 * with their own snowballs. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import { randomFrom } from '../../src/gamespec/random';
import type { Contact, GameSpec, Spawn } from '../../src/gamespec/spec';
import { createTerrain, hills } from '../../src/gamespec/terrain';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 120;
export const HEIGHT = 42;
export const HOME_X = 12;
export const HULL = 4;
/** How many hikers fit inside. */
export const SEATS = 4;
const GRAVITY = 0.007;
const FALL = { x: 0, y: GRAVITY };
/** Touching the ground faster than this hurts. */
const HARD = 0.27;
const CRUST = 0.9;

export const pilot: PilotOptions = {
    kind: 'copter',
    command: 'fly',
    top: 0.36,
    thrust: 0.019,
    gravity: GRAVITY,
};

/** Gentler hills than a spaceship needs, with a flat place for each camp. */
export const land = ({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) =>
    createTerrain(
        hills({
            seed,
            width: WIDTH,
            high: Math.max(23, 30 - level),
            low: 37,
            step: 11,
            flats: [
                { x: HOME_X, half: 5 },
                ...camps({ level, seed }).map((x) => ({ x, half: 3 })),
            ],
        }),
    );

/** Where hikers wait, each in its own stretch of the land. */
function camps({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) {
    const random = randomFrom(seed, 'camps');
    const count = Math.min(5, 1 + Math.ceil(level / 2));
    const each = (WIDTH - 36) / count;
    return Array.from(
        { length: count },
        (_, i) => 32 + each * (i + 0.2 + 0.6 * random.next()),
    );
}

export const hikersIn = (level: number) => Math.min(14, 3 + level);
/** Seconds until the storm. */
export const calm = (level: number) => 50 + 7 * Math.min(level, 9);

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const ground = land(start);
    const random = randomFrom(seed, 'yetis');
    const places = camps(start);
    const on = (kind: string, x: number, above: number): Spawn => ({
        kind,
        tick: 0,
        at: { x, y: ground.at(x) - above },
    });
    const yetis = Math.min(7, level);
    const spawns: Spawn[] = [
        ...ground
            .crust(CRUST, 0.8)
            .map((at) => ({ kind: 'ground', tick: 0, at })),
        on('lodge', HOME_X, 1),
        on('copter', HOME_X, 1.3),
        ...Array.from({ length: hikersIn(level) }, (_, i) =>
            on(
                'waiting',
                places[i % places.length] +
                    (Math.floor(i / places.length) - 1) * 1.1,
                0.75,
            ),
        ),
        ...Array.from({ length: yetis }, (_, i) =>
            on(
                'yeti',
                28 + ((WIDTH - 32) / yetis) * (i + 0.2 + 0.6 * random.next()),
                1.4,
            ),
        ),
    ];
    const lands = (second: string, keep: number): Contact => ({
        first: 'ground',
        second,
        effects: [
            { type: 'push', side: 'second' },
            { type: 'bounce', side: 'second', keep },
        ],
    });
    const hurt = { type: 'apply', side: 'second', status: 'jolted' } as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            score: 0,
            hull: HULL,
            ...carried,
            calm: calm(level),
            home: 0,
            row: 0,
            aboard: 0,
        },
        states: ['room', 'full'],
        transitions: [
            {
                from: 'room',
                to: 'full',
                when: {
                    type: 'counter',
                    counter: 'aboard',
                    comparison: 'at-least',
                    value: SEATS,
                },
            },
            {
                from: 'full',
                to: 'room',
                when: {
                    type: 'counter',
                    counter: 'aboard',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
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
            { id: 'ground', radius: CRUST },
            { id: 'lodge', radius: 3 },
            {
                id: 'copter',
                radius: 1.1,
                gravity: FALL,
                edge: 'bounce',
                emitter: { kind: 'draft', cooldown: 3 },
            },
            // The wind under the rotor, a stream of unseen puffs that sink.
            {
                id: 'draft',
                radius: 1.2,
                lifetime: 16,
                gravity: { x: 0, y: 0.05 },
            },
            // Gets up as the copter comes near, and freezes after a while.
            {
                id: 'waiting',
                radius: 0.7,
                tags: ['cold'],
                lifetime: 30 * Math.max(24, 44 - 3 * level),
                drops: [{ on: 'expire', kind: 'snowman' }],
            },
            {
                id: 'walker',
                radius: 0.7,
                gravity: FALL,
                edge: 'bounce',
                friction: 0.01,
                movement: [
                    {
                        type: 'seek',
                        target: 'copter',
                        range: 9,
                        speed: 0.07,
                        axis: 'x',
                    },
                ],
            },
            // Under the snow. A copter that hovers above blows it free.
            {
                id: 'snowman',
                radius: 0.9,
                health: 8,
                drops: [{ on: 'defeat', kind: 'walker' }],
            },
            {
                id: 'rider',
                radius: 0.4,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            {
                id: 'yeti',
                radius: 1.3,
                emitter: {
                    kind: 'snowball',
                    cooldown: Math.max(34, 66 - 4 * level),
                    aim: { target: 'copter', range: 15, speed: 0.34 },
                },
            },
            {
                id: 'snowball',
                radius: 0.45,
                lifetime: 90,
                gravity: { x: 0, y: 0.002 },
            },
            // One that the wind caught. It drops on whoever is below.
            {
                id: 'slush',
                radius: 0.6,
                lifetime: 90,
                gravity: { x: 0, y: 0.02 },
            },
            // A yeti that has to dig itself out.
            {
                id: 'buried',
                radius: 1.3,
                lifetime: 30 * 9,
                drops: [{ on: 'expire', kind: 'yeti' }],
            },
        ],
        spawns,
        commands: [
            {
                id: 'fly',
                target: 'copter',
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
        proximity: [
            {
                first: 'copter',
                second: 'waiting',
                range: 8,
                enter: [{ type: 'become', side: 'second', kind: 'walker' }],
            },
        ],
        contacts: [
            {
                first: 'ground',
                second: 'copter',
                speed: { above: HARD },
                effects: [hurt],
            },
            lands('copter', 0.1),
            lands('walker', 0),
            ...['snowball', 'slush', 'draft'].map(
                (second): Contact => ({
                    first: 'ground',
                    second,
                    effects: [{ type: 'remove', side: 'second' }],
                }),
            ),
            {
                first: 'copter',
                second: 'walker',
                state: 'room',
                speed: { atMost: 0.2 },
                effects: [
                    { type: 'join', side: 'second' },
                    { type: 'become', side: 'second', kind: 'rider' },
                    { type: 'add', counter: 'aboard', amount: 1 },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
            {
                first: 'lodge',
                second: 'rider',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'home', amount: 1 },
                    { type: 'add', counter: 'calm', amount: 3 },
                    // A full copter is worth much more than four trips.
                    { type: 'add', counter: 'row', amount: 1 },
                    { type: 'add', counter: 'score', amount: 10, times: 'row' },
                    { type: 'set', counter: 'aboard', to: 0 },
                ],
            },
            {
                first: 'draft',
                second: 'snowball',
                effects: [
                    { type: 'become', side: 'second', kind: 'slush' },
                    { type: 'bounce', side: 'second', keep: 0.2 },
                ],
            },
            {
                first: 'draft',
                second: 'snowman',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'slush',
                second: 'yeti',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'become', side: 'second', kind: 'buried' },
                    { type: 'add', counter: 'score', amount: 15 },
                ],
            },
            {
                first: 'slush',
                second: 'cold',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'become', side: 'second', kind: 'snowman' },
                ],
            },
            {
                first: 'snowball',
                second: 'copter',
                effects: [{ type: 'remove', side: 'first' }, hurt],
            },
        ],
        timers: [
            {
                at: TICKS_PER_SECOND,
                every: TICKS_PER_SECOND,
                effects: [{ type: 'add', counter: 'calm', amount: -1 }],
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'home',
                    comparison: 'at-least',
                    value: hikersIn(level),
                },
            },
            ...(['hull', 'calm'] as const).map((counter) => ({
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
