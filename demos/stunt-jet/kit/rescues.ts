/**
 * Stops in the air to pick people up. The jet turns into a helicopter there, by itself and with no button.
 * Whoever it hovers over for a moment is aboard, and it flies on as soon as nobody waits any more.
 */
import type { Part, Triple } from '../../../src/gamespec/models';
import type { Point, Spawn } from '../../../src/gamespec/spec';
import type { Picture } from '../../../src/gamespec/sprites';
import { both, jet, larger } from '../models';
import type { Looks } from './looks';
import { AHEAD, type FlightPlan, SWINGS } from './plan';
import { type Extra, becomes, counts } from './rules';

/** Ticks over someone until they are aboard. */
const LIFTED = 20;
/** Ticks that a stop waits at most, for each of its people. Nobody else has to hurry. */
const WAITS = 120;

/** The rules of the stops of a plan. `people` says where someone waits in the window, at each of them. */
export function rescues(
    plan: FlightPlan,
    people: readonly (readonly Point[])[],
): Extra {
    if (people.length !== plan.rescues.length)
        throw new RangeError('Every stop of the plan needs its people');
    /** They are seen from far away, and in their place when the jet stands still, halfway through its slowing down. */
    const comes = (kind: string, stop: number, at: Point): Spawn => ({
        kind,
        state: plan.legs[stop].state,
        tick: plan.legs[stop].lasts + SWINGS / 2 - AHEAD,
        at,
    });
    return {
        counters: { saved: 0, stops: 0, hovers: 0 },
        kinds: [
            {
                id: 'personFar',
                tags: ['waiting'],
                radius: 2,
                lifetime: AHEAD + SWINGS / 2,
                drops: [{ on: 'expire', kind: 'person' }],
            },
            {
                id: 'person',
                tags: ['waiting'],
                radius: 2,
                health: LIFTED,
                drops: [{ on: 'defeat', counter: 'saved', amount: 1 }],
            },
            // Whoever is left behind waves, and waits for the next flight.
            { id: 'personPast', radius: 2, lifetime: 200 },
            // What they fell out of, such as a boat.
            { id: 'troubleFar', radius: 2 },
            {
                id: 'jetHover',
                tags: ['flyer'],
                radius: 1.2,
                movement: [{ type: 'pointer', speed: 0.4 }],
            },
        ],
        spawns: people.flatMap((places, stop) => [
            ...places.map((at) => comes('personFar', stop, at)),
            comes('troubleFar', stop, { x: 15, y: 20 }),
        ]),
        contacts: [
            {
                first: 'jetHover',
                second: 'person',
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
        ],
        timers: plan.rescues.flatMap((state, i) => {
            const [before, after] = [plan.legs[i], plan.legs[i + 1]];
            const on = (
                state: string,
                at: number,
                target: string,
                effect:
                    | ReturnType<typeof becomes>
                    | { type: 'remove'; side: 'first' },
            ) => ({ state, at, target, effects: [effect] });
            return [
                counts(before.state, before.lasts, 'stops'),
                on(state, 1, 'flyer', becomes('jetHover')),
                counts(state, 1, 'hovers'),
                on(
                    state,
                    SWINGS + WAITS * people[i].length,
                    'person',
                    becomes('personPast'),
                ),
                on(after.state, 1, 'jetHover', becomes('jet')),
                // Long out of sight.
                on(after.state, 200, 'troubleFar', {
                    type: 'remove',
                    side: 'first',
                }),
            ];
        }),
        transitions: plan.rescues.flatMap((state, i) => [
            {
                from: plan.legs[i].state,
                to: state,
                when: {
                    type: 'counter',
                    counter: 'stops',
                    comparison: 'at-least',
                    value: i + 1,
                } as const,
            },
            {
                from: state,
                to: plan.legs[i + 1].state,
                when: {
                    type: 'count',
                    of: 'waiting',
                    comparison: 'at-most',
                    value: 0,
                } as const,
            },
        ]),
        things: {
            personFar: { view: 'above', ahead: AHEAD },
            person: { view: 'above', ahead: 0 },
            personPast: { view: 'above', ahead: 0 },
            troubleFar: { view: 'above', ahead: AHEAD },
        },
    };
}

/** The jet with a rotor over each wing, and a rope with a ring that hangs down so far. */
const hover = (below: number): Part[] => [
    ...larger(
        jet.filter(({ glows, folds }) => !glows && !folds),
        1.25,
    ),
    ...both({
        shape: 'pillar',
        color: '#33305e',
        at: [-0.6, 2.7, 0.7],
        size: [0.3, 0.3, 1.2],
    }),
    ...[-2.7, 2.7].flatMap((y): Part[] =>
        [0, 90].map((turn) => ({
            shape: 'box',
            color: turn ? '#ffbf3f' : '#fff3dc',
            at: [-0.6, y, 1.4],
            size: [4.4, 0.34, 0.12],
            turn: [0, 0, turn],
            hinge: [-0.6, y, 1.4],
            spins: y > 0 ? 2.6 : -2.6,
        })),
    ),
    {
        shape: 'pillar',
        color: '#fff3dc',
        at: [0, 0, -below / 2],
        size: [0.16, 0.16, below],
    },
    {
        shape: 'ring',
        color: '#ffbf3f',
        at: [0, 0, 0.5 - below],
        size: 4,
        thick: 0.14,
        glows: true,
    },
];

/** How the people look, what they are in trouble with, and how far under the jet they are. */
export function rescueLooks({
    person,
    trouble,
    picture,
    below,
    high = 0,
}: Readonly<{
    person: readonly Part[];
    trouble: readonly Part[];
    /** Someone, for a device that can't draw in 3D. */
    picture: Picture;
    below: number;
    /** How far the ground, or the water, is over the course. */
    high?: number;
}>): Looks {
    const [them, it] = [person, trouble].map((parts) => ({
        parts: parts.map((part) => {
            const up = ([x, y, z]: Triple): Triple => [x, y, z + high];
            return {
                ...part,
                at: up(part.at ?? [0, 0, 0]),
                ...(part.hinge && { hinge: up(part.hinge) }),
            };
        }),
    }));
    return {
        models: {
            jetHover: { parts: hover(below), shadow: 5 },
            personFar: them,
            person: them,
            personPast: them,
            troubleFar: it,
        },
        pictures: { person: picture },
        unseen: ['personFar', 'troubleFar'],
        bursts: {
            bursts: {
                saved: {
                    colors: ['#ffd23e', '#ffffff', '#ff8fb0'],
                    says: '♥',
                    count: 26,
                    speed: 9,
                    falls: 9,
                    size: 0.5,
                    seconds: 0.9,
                },
                party: {
                    colors: [
                        '#ffd23e',
                        '#ff5647',
                        '#6fd8c4',
                        '#c65fb0',
                        '#ffffff',
                    ],
                    count: 90,
                    speed: 14,
                    falls: 8,
                    size: 0.5,
                    seconds: 2,
                },
            },
            cues: [
                {
                    on: 'counter',
                    counter: 'saved',
                    at: 'flyer',
                    burst: 'saved',
                },
                { on: 'state', state: 'landed', at: 'flyer', burst: 'party' },
            ],
        },
        sound: {
            sounds: {
                rotors: {
                    wave: 'noise',
                    notes: Array.from({ length: 48 }, (_, i) =>
                        i % 2 ? 160 : 620,
                    ),
                    seconds: 4,
                    volume: 0.12,
                },
                saved: {
                    wave: 'triangle',
                    notes: [392, 523, 659, 784],
                    seconds: 0.45,
                    volume: 0.3,
                },
                // A crowd, as well as noise can do it.
                cheer: [
                    {
                        wave: 'noise',
                        notes: [900, 1500, 1200, 1700, 1300, 900],
                        seconds: 2.6,
                        volume: 0.16,
                    },
                    {
                        wave: 'triangle',
                        notes: [523, 659, 784, 659, 784, 1047],
                        seconds: 1.4,
                        volume: 0.16,
                    },
                ],
            },
            cues: [
                { on: 'state', state: 'rolling', sound: 'cheer' },
                { on: 'counter', counter: 'hovers', sound: 'rotors' },
                { on: 'counter', counter: 'saved', sound: 'saved' },
            ],
        },
    };
}
