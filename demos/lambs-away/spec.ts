/**
 * Lambs Away: guard a flock on a small round world from saucers that beam it
 * up. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import { randomFrom } from '../../src/gamespec/random';
import type { Contact, GameSpec, Spawn } from '../../src/gamespec/spec';
import { createTerrain, hills } from '../../src/gamespec/terrain';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 130;
export const HEIGHT = 42;
export const HULL = 4;
export const FLOCK = 8;
const FALL = { x: 0, y: 0.007 };
/** A lamb that lands faster than this is lost. About eight units of falling. */
const HARD = 0.34;
const CRUST = 0.9;

export const pilot: PilotOptions = {
    kind: 'ship',
    command: 'fly',
    top: 0.5,
    thrust: 0.03,
};

/** The same hills all the way round. */
export const land = ({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) =>
    createTerrain(
        hills({
            seed: seed + level,
            width: WIDTH,
            high: 32,
            low: 37.5,
            step: 10,
            loops: true,
        }),
        { loops: true },
    );

export const saucersIn = (level: number) => Math.min(24, 2 + 2 * level);

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const ground = land(start);
    const random = randomFrom(seed, 'flock');
    const flock = Math.min(FLOCK, carried.flock ?? FLOCK);
    const spawns: Spawn[] = [
        ...ground
            .crust(CRUST, 0.8)
            .map((at) => ({ kind: 'ground', tick: 0, at })),
        { kind: 'ship', tick: 0, at: { x: WIDTH / 2, y: 22 } },
        ...Array.from({ length: flock }, (_, i) => {
            const x = ((i + 0.2 + 0.6 * random.next()) * WIDTH) / flock;
            return {
                kind: 'lamb',
                tick: 0,
                at: { x, y: ground.at(x) - 0.9 },
            };
        }),
        // In pairs, never right above the start.
        ...Array.from({ length: saucersIn(level) }, (_, i) => ({
            kind: 'saucer',
            tick: 20 + Math.floor(i / 2) * Math.max(70, 260 - 20 * level),
            at: {
                x: (WIDTH / 2 + 25 + random.next() * (WIDTH - 50)) % WIDTH,
                y: 3,
            },
        })),
    ];
    const lands = (second: string, keep: number): Contact => ({
        first: 'ground',
        second,
        effects: [
            { type: 'push', side: 'second' },
            { type: 'bounce', side: 'second', keep },
        ],
    });
    const pull = (second: string, speed: number): Contact => ({
        first: 'beam',
        second,
        effects: [
            { type: 'launch', side: 'second', speed: -speed, adds: true },
        ],
    });
    const hurt = { type: 'apply', side: 'second', status: 'jolted' } as const;
    const pace = Math.min(0.24, 0.08 + 0.014 * level);
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT, loops: 'ship' },
        counters: { score: 0, hull: HULL, ...carried, flock, over: 0 },
        states: ['raid', 'last', 'clear'],
        transitions: [
            {
                from: 'raid',
                to: 'last',
                when: {
                    type: 'tick',
                    atLeast: Math.max(...spawns.map(({ tick }) => tick)) + 2,
                },
            },
            {
                from: 'last',
                to: 'clear',
                when: {
                    type: 'count',
                    of: 'raider',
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
            {
                id: 'ship',
                radius: 1,
                edge: 'bounce',
                friction: 0.006,
                emitter: {
                    kind: 'bolt',
                    cooldown: 4,
                    velocity: { x: 1.3, y: 0 },
                    turns: true,
                    // About as far as a shot goes. It's quiet otherwise.
                    near: { target: 'raider', range: 18 },
                },
            },
            { id: 'bolt', radius: 0.35, lifetime: 15 },
            // Grazes until something pulls at it.
            {
                id: 'lamb',
                radius: 0.8,
                tags: ['wool'],
                gravity: FALL,
                edge: 'bounce',
                friction: 0.004,
                drops: [{ on: 'defeat', counter: 'flock', amount: -1 }],
                health: 1,
            },
            // On the line under the ship.
            {
                id: 'towed',
                radius: 0.7,
                movement: [
                    { type: 'follow', distance: 1.7, speed: 0.8, trail: true },
                ],
            },
            {
                id: 'saucer',
                radius: 1.3,
                health: 3,
                tags: ['raider'],
                movement: [
                    { type: 'seek', target: 'lamb', range: 200, speed: pace },
                    { type: 'seek', target: 'ship', range: 200, speed: pace },
                ],
                drops: [{ on: 'defeat', counter: 'score', amount: 20 }],
                carries: [{ kind: 'beam' }],
            },
            // What a saucer pulls up, with the lamb and all else nearby.
            {
                id: 'beam',
                radius: 7,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            // One with a lamb inside. Left alone, it gets away with it.
            {
                id: 'laden',
                radius: 1.3,
                health: 3,
                lifetime: 180,
                tags: ['raider'],
                movement: [
                    {
                        type: 'seek',
                        target: 'sky',
                        range: 300,
                        speed: pace * 0.9,
                        axis: 'y',
                    },
                ],
                drops: [
                    { on: 'defeat', counter: 'score', amount: 30 },
                    { on: 'defeat', kind: 'lamb' },
                    { on: 'expire', kind: 'ram' },
                    { on: 'expire', counter: 'flock', amount: -1 },
                ],
            },
            { id: 'sky', radius: 1 },
            // What becomes of a stolen lamb: fast, and cross.
            {
                id: 'ram',
                radius: 1.1,
                health: 1,
                tags: ['raider'],
                movement: [
                    {
                        type: 'seek',
                        target: 'ship',
                        range: 200,
                        speed: Math.min(0.42, 0.2 + 0.02 * level),
                    },
                ],
                drops: [{ on: 'defeat', counter: 'score', amount: 50 }],
            },
        ],
        spawns: [
            ...spawns,
            { kind: 'sky', tick: 0, at: { x: WIDTH / 2, y: 1 } },
        ],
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
            // They spread out over the flock.
            {
                first: 'raider',
                second: 'raider',
                effects: [
                    { type: 'push', side: 'first', share: 0.2 },
                    { type: 'push', side: 'second', share: 0.2 },
                ],
            },
            // Everything loose bends toward a saucer, shots too.
            pull('lamb', 0.02),
            pull('ship', 0.006),
            pull('bolt', 0.05),
            {
                first: 'ground',
                second: 'lamb',
                speed: { above: HARD },
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
            lands('lamb', 0.1),
            lands('ship', 0.3),
            {
                first: 'ground',
                second: 'bolt',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'saucer',
                second: 'lamb',
                // The lamb becomes the full saucer. A saucer that is gone takes no more.
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'become', side: 'second', kind: 'laden' },
                ],
            },
            {
                first: 'bolt',
                second: 'raider',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'ship',
                second: 'lamb',
                speed: { above: 0.12 },
                effects: [
                    { type: 'join', side: 'second' },
                    { type: 'become', side: 'second', kind: 'towed' },
                ],
            },
            // Touching the grass sets it down.
            {
                first: 'ground',
                second: 'towed',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'lamb' },
                    { type: 'add', counter: 'score', amount: 25 },
                ],
            },
            {
                first: 'raider',
                second: 'ship',
                effects: [{ type: 'damage', side: 'first', amount: 9 }, hurt],
            },
        ],
        timers: [
            // Time for the last lambs to come down.
            {
                at: 45,
                state: 'clear',
                effects: [{ type: 'add', counter: 'over', amount: 1 }],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'hull',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'flock',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'over',
                    comparison: 'at-least',
                    value: 1,
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'hull', 'flock'],
    score: 'score',
    spec(start) {
        const { carried } = start;
        // Each level mends a little, and a lamb is born.
        return rules({
            ...start,
            carried: {
                ...carried,
                hull: Math.min(HULL, (carried.hull ?? HULL) + 1),
                flock: Math.min(FLOCK, (carried.flock ?? FLOCK) + 1),
            },
        });
    },
};
