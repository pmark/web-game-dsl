/**
 * Tinderbox: one room for trying tags, statuses, triggers and chain limits.
 *
 * Each power only adds its own data to the base room. No rule names two powers
 * or a power and an enemy, so whatever they do together comes from the shared
 * tags `hot`, `flammable`, `creature` and `enemy`.
 *
 * Speeds are arena units per tick and durations are ticks, at 12 per second.
 */
import type {
    ContactEffect,
    Drop,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec.js';

export const TICKS_PER_SECOND = 12;
export const ARENA = { width: 18, height: 26 } as const;
/** Enemies to defeat, counting each half of a split slime. */
export const GOAL = 45;
export const TIME_LIMIT = 90 * TICKS_PER_SECOND;

export type Power = 'oil' | 'ember' | 'frost' | 'volatile';

type Addition = Readonly<{
    name: string;
    about: string;
    boltTags?: readonly string[];
    boltDrops?: readonly Drop[];
    hitEffects?: readonly ContactEffect[];
    burningDrops?: readonly Drop[];
}>;

/** Everything a power changes. Powers don't know about each other. */
export const powers: Record<Power, Addition> = {
    oil: {
        name: 'Oil shots',
        about: 'Shots leave a slippery puddle where they land.',
        boltDrops: [
            { on: 'remove', kind: 'oil' },
            { on: 'expire', kind: 'oil' },
        ],
    },
    ember: {
        name: 'Ember shots',
        about: 'Shots are hot, so they light anything flammable.',
        boltTags: ['hot'],
    },
    frost: {
        name: 'Frost shots',
        about: 'Shots chill. Cold things crawl, and stop burning.',
        hitEffects: [{ type: 'apply', side: 'second', status: 'chilled' }],
    },
    volatile: {
        name: 'Volatile fire',
        about: 'Whatever burns away explodes.',
        burningDrops: [{ on: 'defeat', kind: 'blast' }],
    },
};
export const allPowers = Object.keys(powers) as Power[];

/** A new enemy every so often, walking in from around the edge. */
function waves(): Spawn[] {
    const order = ['slime', 'moth', 'slime', 'beetle'] as const;
    const spawns: Spawn[] = [];
    for (let i = 0; i * 22 < TIME_LIMIT - 60; i++) {
        // The golden angle spreads arrivals without repeating a pattern.
        const angle = i * 2.39996;
        const at: Point = {
            x: 9 + Math.max(-7.8, Math.min(7.8, Math.cos(angle) * 14)),
            y: 13 + Math.max(-11.8, Math.min(11.8, Math.sin(angle) * 14)),
        };
        spawns.push({ kind: order[i % order.length], tick: 6 + i * 22, at });
    }
    return spawns;
}

export function room(chosen: readonly Power[]): GameSpec {
    const added = chosen.map((power) => powers[power]);
    const hurtsOnTouch = (first: string, range: number) => ({
        first,
        second: 'hero',
        range,
        enter: [{ type: 'damage', side: 'second', amount: 1 } as const],
    });
    return {
        version: 1,
        arena: ARENA,
        counters: { defeated: 0, fallen: 0 },
        limits: { entities: 160, chain: 8 },
        statuses: [
            {
                id: 'burning',
                duration: 30,
                tags: ['hot'],
                damage: { amount: 1, every: 10 },
                clears: ['chilled'],
                drops: added.flatMap(({ burningDrops }) => burningDrops ?? []),
            },
            {
                id: 'chilled',
                duration: 60,
                speed: 0.3,
                clears: ['burning'],
            },
            { id: 'oily', duration: 12, tags: ['flammable'], speed: 0.75 },
            { id: 'wet', duration: 12, clears: ['burning', 'oily'] },
        ],
        kinds: [
            {
                id: 'hero',
                radius: 0.8,
                health: 12,
                tags: ['creature'],
                movement: [{ type: 'pointer', speed: 0.45 }],
                emitter: {
                    kind: 'bolt',
                    cooldown: 7,
                    aim: { target: 'enemy', range: 8, speed: 0.9 },
                },
                drops: [{ on: 'defeat', kind: 'ash' }],
            },
            {
                id: 'bolt',
                radius: 0.35,
                lifetime: 11,
                tags: added.flatMap(({ boltTags }) => boltTags ?? []),
                drops: added.flatMap(({ boltDrops }) => boltDrops ?? []),
            },

            {
                id: 'slime',
                radius: 0.95,
                health: 3,
                tags: ['enemy', 'creature', 'flammable'],
                movement: [
                    { type: 'seek', target: 'hero', range: 40, speed: 0.12 },
                ],
                drops: [
                    { on: 'defeat', kind: 'slimelet', offset: { x: -1, y: 0 } },
                    { on: 'defeat', kind: 'slimelet', offset: { x: 1, y: 0 } },
                ],
            },
            {
                id: 'slimelet',
                radius: 0.6,
                health: 1,
                tags: ['enemy', 'creature', 'flammable'],
                movement: [
                    { type: 'seek', target: 'hero', range: 40, speed: 0.17 },
                ],
                drops: [{ on: 'defeat', kind: 'tally' }],
            },
            // Drawn to any flame, including another moth that is on fire.
            {
                id: 'moth',
                radius: 0.7,
                health: 2,
                tags: ['enemy', 'creature', 'flammable'],
                movement: [
                    { type: 'seek', target: 'hot', range: 6, speed: 0.18 },
                    { type: 'seek', target: 'hero', range: 40, speed: 0.18 },
                ],
                drops: [{ on: 'defeat', kind: 'tally' }],
            },
            // Its shell doesn't burn, so it has no `flammable` tag.
            {
                id: 'beetle',
                radius: 1.1,
                health: 8,
                tags: ['enemy', 'creature'],
                movement: [
                    { type: 'seek', target: 'hero', range: 40, speed: 0.1 },
                ],
                drops: [{ on: 'defeat', kind: 'tally' }],
            },

            { id: 'brazier', radius: 0.9, tags: ['hot'] },
            { id: 'pool', radius: 1.7 },
            {
                id: 'barrel',
                radius: 0.8,
                health: 2,
                tags: ['flammable'],
                drops: [
                    { on: 'defeat', kind: 'oil' },
                    { on: 'defeat', kind: 'oil', offset: { x: -1.6, y: 0.6 } },
                    { on: 'defeat', kind: 'oil', offset: { x: 1.6, y: 0.6 } },
                    { on: 'defeat', kind: 'oil', offset: { x: 0, y: -1.6 } },
                ],
            },
            {
                id: 'oil',
                radius: 1.1,
                health: 3,
                lifetime: 150,
                tags: ['flammable'],
            },
            // Touches things on exactly one tick, the one after it appears.
            { id: 'blast', radius: 2.2, lifetime: 2, tags: ['hot'] },

            // Never drawn: a wide proximity rule counts each one once.
            { id: 'tally', radius: 0.1, lifetime: 2 },
            { id: 'ash', radius: 0.8 },
        ],
        spawns: [
            { kind: 'pool', tick: 0, at: { x: 3.4, y: 21.5 } },
            { kind: 'brazier', tick: 0, at: { x: 14.2, y: 7 } },
            { kind: 'barrel', tick: 0, at: { x: 4.2, y: 6.2 } },
            { kind: 'barrel', tick: 0, at: { x: 13.6, y: 19.6 } },
            { kind: 'hero', tick: 0, at: { x: 9, y: 14 } },
            ...waves(),
        ],
        contacts: [
            // The one rule that spreads fire.
            {
                first: 'hot',
                second: 'flammable',
                effects: [{ type: 'apply', side: 'second', status: 'burning' }],
            },
            {
                first: 'oil',
                second: 'creature',
                effects: [{ type: 'apply', side: 'second', status: 'oily' }],
            },
            {
                first: 'pool',
                second: 'creature',
                effects: [{ type: 'apply', side: 'second', status: 'wet' }],
            },
            {
                first: 'blast',
                second: 'creature',
                effects: [{ type: 'damage', side: 'second', amount: 2 }],
            },
            {
                first: 'bolt',
                second: 'enemy',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                    ...added.flatMap(({ hitEffects }) => hitEffects ?? []),
                ],
            },
            {
                first: 'bolt',
                second: 'barrel',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
        ],
        proximity: [
            // Once per touch, so an overlap can't drain health every tick.
            hurtsOnTouch('slime', 1.6),
            hurtsOnTouch('slimelet', 1.3),
            hurtsOnTouch('moth', 1.4),
            hurtsOnTouch('beetle', 1.8),
            {
                first: 'brazier',
                second: 'tally',
                range: 40,
                enter: [{ type: 'add', counter: 'defeated', amount: 1 }],
            },
            {
                first: 'brazier',
                second: 'ash',
                range: 40,
                enter: [{ type: 'add', counter: 'fallen', amount: 1 }],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'fallen',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'defeated',
                    comparison: 'at-least',
                    value: GOAL,
                },
            },
            { result: 'lost', when: { type: 'tick', atLeast: TIME_LIMIT } },
        ],
    };
}
