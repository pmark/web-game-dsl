/**
 * Featherdown: land softly, with the fuel you have. The page flies the lander
 * by giving `thrust` orders. Everything else that moves it is a rule here.
 *
 * Speeds are arena units per tick, at 30 ticks per second.
 */
import type { Contact, GameSpec } from '../../src/gamespec/spec.js';
import { HEIGHT, type Site, WIDTH, WORTH, crust } from './land.js';

export const TICKS_PER_SECOND = 30;
/** Fuel for one second of thrust is 30. */
export const TANK = 600;
/** The hardest touch that the lander survives, and one soft enough to count double. */
export const SAFE = 0.07;
export const FEATHER = 0.032;
export const THRUST = 0.0048;
export const LANDER = 0.8;
/** How far a moonlet and a vent reach, and what they do to the lander in each tick. */
export const WELL = { radius: 7, pull: 0.0009, body: 1.2 };
export const VENT = { radius: 5, push: 0.0024, every: 150, lasts: 40 };

const here = { type: 'orbit', distance: 0.01, period: 60 } as const;

const ground = (effects: Contact['effects'], more: Partial<Contact> = {}) => ({
    first: 'ground',
    second: 'lander',
    ...more,
    effects,
});

export function game(site: Site, fuel: number): GameSpec {
    const down = { x: 0, y: site.gravity };
    return {
        version: 1,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { fuel, landed: 0, feather: 0, over: 0 },
        states: ['fly', 'dry', 'wreck', 'down'],
        statuses: [
            {
                id: 'blowing',
                duration: VENT.lasts,
                carries: [{ kind: 'gust' }],
            },
            // Half a second to slide off the rock and onto a pad.
            { id: 'stranded', damage: { amount: 1, every: 15 } },
        ],
        kinds: [
            {
                id: 'lander',
                radius: LANDER,
                health: 1,
                gravity: down,
                edge: 'bounce',
                drops: [-2, -1, 0, 1, 2].map((i) => ({
                    on: 'defeat',
                    kind: 'shard',
                    velocity: { x: i * 0.05, y: Math.abs(i) * 0.03 - 0.16 },
                })),
            },
            { id: 'shard', radius: 0.25, gravity: down, edge: 'bounce' },
            { id: 'rock', radius: 0.45, tags: ['ground'] },
            {
                id: 'moonlet',
                radius: WELL.body,
                tags: ['ground'],
                carries: [{ kind: 'well' }],
            },
            { id: 'vent', radius: 0.3 },
            ...WORTH.map((worth) => ({
                id: `pad${worth}`,
                radius: 0.45,
                tags: ['ground', 'pad'],
            })),
            // Nobody draws these two. They pull or push what is inside them, and
            // the tiny orbit keeps each one on the moonlet or vent it belongs to.
            { id: 'well', radius: WELL.radius, movement: [here] },
            { id: 'gust', radius: VENT.radius, movement: [here] },
        ],
        spawns: [
            { kind: 'lander', tick: 0, ...site.start },
            ...crust(site, 0.45, 0.4).map(({ at, pad }) => ({
                kind: pad ? `pad${pad.worth}` : 'rock',
                tick: 0,
                at,
            })),
            ...site.moonlets.map((at) => ({ kind: 'moonlet', tick: 0, at })),
            ...site.vents.map((at) => ({ kind: 'vent', tick: 0, at })),
        ],
        commands: [
            {
                id: 'thrust',
                target: 'lander',
                cost: { counter: 'fuel', amount: 1 },
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: THRUST,
                        adds: true,
                    },
                ],
            },
        ],
        contacts: [
            {
                first: 'well',
                second: 'lander',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -WELL.pull,
                        adds: true,
                    },
                ],
            },
            {
                first: 'gust',
                second: 'lander',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: VENT.push,
                        adds: true,
                    },
                ],
            },
            ...WORTH.map((worth) =>
                ground([{ type: 'set', counter: 'landed', to: worth }], {
                    first: `pad${worth}`,
                    speed: { atMost: SAFE },
                }),
            ),
            ground([{ type: 'set', counter: 'feather', to: 1 }], {
                first: 'pad',
                speed: { atMost: FEATHER },
            }),
            // The same speed breaks it on a pad, a cliff or a moonlet.
            ground([{ type: 'damage', side: 'second', amount: 1 }], {
                speed: { above: SAFE },
            }),
            // Down between the rocks with no fuel to leave again.
            ground([{ type: 'apply', side: 'second', status: 'stranded' }], {
                first: 'rock',
                state: 'dry',
            }),
            ground([
                { type: 'push', side: 'second' },
                { type: 'bounce', side: 'second', keep: 0.25 },
            ]),
            ground(
                [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0.5 },
                ],
                { second: 'shard' },
            ),
        ],
        timers: [
            {
                at: VENT.every,
                every: VENT.every,
                target: 'vent',
                effects: [{ type: 'apply', side: 'first', status: 'blowing' }],
            },
            {
                at: 45,
                state: 'wreck',
                effects: [{ type: 'set', counter: 'over', to: 1 }],
            },
        ],
        transitions: [
            // First, so breaking up in the tick of a landing is still a wreck.
            {
                to: 'wreck',
                when: {
                    type: 'count',
                    of: 'lander',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            ...['fly', 'dry'].map((from) => ({
                from,
                to: 'down',
                when: {
                    type: 'counter',
                    counter: 'landed',
                    comparison: 'at-least',
                    value: 1,
                } as const,
            })),
            {
                from: 'fly',
                to: 'dry',
                when: {
                    type: 'counter',
                    counter: 'fuel',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: { type: 'state', state: 'down' },
            },
            {
                result: 'lost',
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
