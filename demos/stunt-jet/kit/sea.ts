/**
 * A sea that the jet can dive into. Touching the water turns it into a fast little submarine, and
 * leaving it turns it back, by itself and with no button. The window lies across the waves.
 */
import type { Part } from '../../../src/gamespec/models';
import { jet, larger } from '../models';
import type { Looks } from './looks';
import type { FlightPlan } from './plan';
import { type Extra, HEIGHT, WIDTH, becomes } from './rules';

/** Half the width of the waves, where the jet is neither here nor there and stays what it was. */
const WAVES = 1.6;

/** The rules of a sea whose waves are at this height in the window. */
export function sea(plan: FlightPlan, surface: number): Extra {
    const deep = HEIGHT - surface - WAVES;
    const high = surface - WAVES;
    const [first, last] = [plan.legs[0], plan.legs[plan.legs.length - 1]];
    /** Unseen, and as wide as the window. */
    const body = (id: string, height: number) => ({
        id,
        radius: 0.5,
        box: { width: WIDTH - 1, height },
    });
    /** Before the jet goes down to the water, and when it goes up from there. */
    const [begins, ends] = [first.from - 60, last.to - 20];
    return {
        counters: { dives: 0, leaps: 0 },
        kinds: [
            // The water, from the waves down.
            body('sea', deep),
            // The air over it, and then all of the window, for a jet that is still wet when the course goes up.
            body('sky', high),
            body('open', HEIGHT - 2),
            {
                id: 'jetWet',
                tags: ['flyer'],
                radius: 1.2,
                movement: [{ type: 'pointer', speed: 0.6 }],
            },
        ],
        spawns: [
            {
                kind: 'sea',
                state: first.state,
                tick: begins,
                at: { x: WIDTH / 2, y: HEIGHT - deep / 2 },
            },
            {
                kind: 'sky',
                state: first.state,
                tick: begins,
                at: { x: WIDTH / 2, y: high / 2 },
            },
            {
                kind: 'open',
                state: last.state,
                tick: ends,
                at: { x: WIDTH / 2, y: HEIGHT / 2 },
            },
        ],
        contacts: [
            {
                first: 'jet',
                second: 'sea',
                effects: [
                    becomes('jetWet'),
                    { type: 'add', counter: 'dives', amount: 1 },
                ],
            },
            ...['sky', 'open'].map((second) => ({
                first: 'jetWet',
                second,
                effects: [
                    becomes('jet'),
                    { type: 'add', counter: 'leaps', amount: 1 } as const,
                ],
            })),
        ],
        timers: ['sea', 'sky'].map((target) => ({
            state: last.state,
            at: ends,
            target,
            effects: [{ type: 'remove', side: 'first' } as const],
        })),
    };
}

/** The same jet under water: its wings are folded to fins, the fire is out, and its tail beats. */
const wet: Part[] = [
    ...jet.filter(
        ({ shape, glows, folds, at = [0, 0, 0] }) =>
            shape !== 'hull' && !glows && !folds && Math.abs(at[1]) < 1.1,
    ),
    {
        shape: 'hull',
        color: '#ffb545',
        at: [-0.4, 0, -0.12],
        size: [2.2, 2.7, 0.24],
    },
    {
        shape: 'box',
        color: '#ffbf3f',
        at: [-2.5, 0, 0.1],
        size: [1.1, 0.2, 2],
        hinge: [-1.8, 0, 0],
        swings: { far: 26, every: 0.45 },
    },
    {
        shape: 'ball',
        color: '#fff2a8',
        at: [2.3, 0, 0],
        size: 0.5,
        glows: true,
    },
];

export const seaLooks: Looks = {
    models: { jetWet: { parts: larger(wet, 1.25) } },
    unseen: ['sea', 'sky', 'open'],
    bursts: {
        bursts: {
            splash: {
                colors: ['#ffffff', '#d9f0e2', '#9fe0dc'],
                count: 34,
                speed: 11,
                falls: 20,
                size: 0.7,
                seconds: 0.9,
                puffs: true,
                shake: 0.35,
            },
        },
        cues: ['dives', 'leaps'].map((counter) => ({
            on: 'counter',
            counter,
            at: 'flyer',
            burst: 'splash',
        })),
    },
    sound: {
        sounds: {
            dive: [
                {
                    wave: 'noise',
                    notes: [2200],
                    slide: 0.12,
                    seconds: 0.6,
                    volume: 0.35,
                },
                {
                    wave: 'sine',
                    notes: [300],
                    slide: 0.3,
                    seconds: 0.5,
                    volume: 0.2,
                },
            ],
            leap: [
                {
                    wave: 'noise',
                    notes: [500],
                    slide: 5,
                    seconds: 0.5,
                    volume: 0.3,
                },
                {
                    wave: 'sine',
                    notes: [260],
                    slide: 2.6,
                    seconds: 0.35,
                    volume: 0.16,
                },
            ],
        },
        cues: [
            { on: 'counter', counter: 'dives', sound: 'dive' },
            { on: 'counter', counter: 'leaps', sound: 'leap' },
        ],
    },
};
