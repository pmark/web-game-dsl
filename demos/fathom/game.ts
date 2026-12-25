/**
 * Fathom: dive through ten floors that a seed digs. Collect every pearl on a
 * floor to open its hatch. The rules never mention a place, so they work on
 * any floor `levels.ts` can dig.
 */
import { type MapParts, readMap } from '../../src/gamespec/map.js';
import type { GameSpec } from '../../src/gamespec/spec.js';
import { type Floor, legend } from './levels.js';

export const TICKS_PER_SECOND = 15;
export const HEARTS = 3;
/** Arena units per tick, before a jet or weed changes it. */
export const SPEED = 0.46;
export const JET = { ticks: 20, speed: 1.8 };
export const WEED_SPEED = 0.5;

export const kinds: GameSpec['kinds'] = [
    { id: 'rock', radius: 0.5 },
    { id: 'coral', radius: 0.5, tags: ['brittle'] },
    { id: 'weed', radius: 0.45 },
    { id: 'hatch', radius: 0.4 },
    { id: 'pearl', radius: 0.35 },
    { id: 'jet', radius: 0.35 },
    { id: 'urchin', radius: 0.3, tags: ['brittle', 'stinger'] },
    { id: 'jelly', radius: 0.32, tags: ['brittle', 'stinger'] },
    {
        id: 'eel',
        radius: 0.32,
        tags: ['swimmer', 'brittle', 'stinger'],
        movement: [{ type: 'seek', target: 'diver', range: 5, speed: 0.26 }],
    },
    {
        id: 'diver',
        radius: 0.34,
        tags: ['swimmer'],
        movement: [{ type: 'pointer', speed: SPEED }],
    },
];

const statuses: GameSpec['statuses'] = [
    { id: 'jetting', duration: JET.ticks, speed: JET.speed, tags: ['ramming'] },
    { id: 'tangled', duration: 1, speed: WEED_SPEED },
    { id: 'dazed', duration: 12, speed: 0.4 },
];

// Jets, weed and coral treat eels and the diver alike, so an eel that swims
// into a jet smashes coral, urchins and jellies too.
const contacts: GameSpec['contacts'] = [
    {
        first: 'ramming',
        second: 'brittle',
        effects: [{ type: 'remove', side: 'second' }],
    },
    // Walls come before everything else, so nothing is touched through one.
    ...(['rock', 'coral'] as const).flatMap((second) => [
        {
            first: 'swimmer',
            second,
            effects: [{ type: 'push', side: 'first' }] as const,
        },
        {
            first: 'jelly',
            second,
            effects: [
                { type: 'bounce', side: 'first', axis: 'x' },
                { type: 'bounce', side: 'first', axis: 'y' },
            ] as const,
        },
    ]),
    {
        first: 'swimmer',
        second: 'jet',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'apply', side: 'first', status: 'jetting' },
        ],
    },
    {
        first: 'diver',
        second: 'stinger',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'hearts', amount: -1 },
            { type: 'apply', side: 'first', status: 'dazed' },
        ],
    },
    {
        first: 'swimmer',
        second: 'weed',
        effects: [{ type: 'apply', side: 'first', status: 'tangled' }],
    },
    {
        first: 'diver',
        second: 'pearl',
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'pearls', amount: -1 },
        ],
    },
    {
        first: 'diver',
        second: 'hatch',
        state: 'open',
        effects: [{ type: 'add', counter: 'floors', amount: 1 }],
    },
];

/** One floor as a game. `hearts` is what the diver has left from the last. */
export function game({ rows }: Floor, hearts = HEARTS): GameSpec {
    const { arena, spawns, at }: MapParts = readMap({ rows, legend });
    return {
        version: 1,
        arena,
        counters: { hearts, pearls: at.o.length, floors: 0 },
        states: ['closed', 'open'],
        statuses,
        kinds,
        spawns,
        contacts,
        transitions: [
            {
                from: 'closed',
                to: 'open',
                when: {
                    type: 'counter',
                    counter: 'pearls',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'floors',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'hearts',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
    };
}
