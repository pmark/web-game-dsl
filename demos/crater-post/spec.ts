/**
 * Crater Post: drive the mail across a small moon and jump what's in the way.
 * Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import { randomFrom } from '../../src/gamespec/random';
import type {
    Contact,
    GameSpec,
    Selector,
    Spawn,
} from '../../src/gamespec/spec';
import { createTerrain, hills, smooth } from '../../src/gamespec/terrain';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 330;
export const HEIGHT = 42;
export const HULL = 4;
export const START_X = 8;
export const OFFICE_X = WIDTH - 14;
const FALL = { x: 0, y: 0.017 };
export const JUMP = 0.36;
const CRUST = 0.9;

/** The ground of a level. Long smooth waves, so that a jump can be judged. */
export function land({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) {
    const [, start, ...rest] = hills({
        seed,
        width: WIDTH,
        high: Math.max(25, 30 - level),
        low: 36,
        step: 22,
        flats: [
            { x: START_X, half: 6 },
            { x: OFFICE_X, half: 8 },
        ],
    });
    // Level from the very edge, so that no cliff shows behind the buggy.
    return createTerrain(smooth([{ x: 0, y: start.y }, start, ...rest], 0.8));
}

export const pace = (level: number) => Math.min(0.44, 0.3 + 0.015 * level);

type Trouble = 'pit' | 'pits' | 'boulder' | 'moonlet';

/** What stands in the way, from left to right, with room to land in between. */
export function course({ level, seed }: Pick<LevelStart, 'level' | 'seed'>) {
    const random = randomFrom(seed, 'course');
    const kinds: Trouble[] = ['pit', 'boulder'];
    if (level > 1) kinds.push('pits', 'pit');
    if (level > 2) kinds.push('moonlet');
    const found: { x: number; trouble: Trouble }[] = [];
    // Less room each level, but always a jump and a half.
    const room = Math.max(17, 27 - 1.5 * level) * (pace(level) / 0.3);
    for (
        let x = 34;
        x < OFFICE_X - 16;
        x += room * (0.85 + 0.5 * random.next())
    )
        found.push({
            x,
            trouble: kinds[Math.floor(random.next() * kinds.length)],
        });
    return found;
}

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const ground = land(start);
    const random = randomFrom(seed, 'extras');
    const on = (kind: string, x: number, above: number): Spawn => ({
        kind,
        tick: 0,
        at: { x, y: ground.at(x) - above },
    });
    const way = course(start);
    const spawns: Spawn[] = [
        ...ground
            .crust(CRUST, 0.8)
            .map((at) => ({ kind: 'ground', tick: 0, at })),
        on('office', OFFICE_X, 1.4),
        on('buggy', START_X, 1),
        ...way.flatMap(({ x, trouble }) => {
            const things =
                trouble === 'pits'
                    ? [on('pit', x - 1.4, -0.3), on('pit', x + 1.4, -0.3)]
                    : trouble === 'moonlet'
                      ? [on('pit', x, -0.3), on('moonlet', x, 9)]
                      : trouble === 'boulder'
                          ? [on('boulder', x, 0.8)]
                          : [on('pit', x, -0.3)];
            // Letters along the jump that clears it.
            const letters =
                random.next() < 0.6
                    ? [-3, 0, 3].map((by) =>
                          on('letter', x + by, by === 0 ? 4.6 : 3.8),
                      )
                    : [];
            return [...things, ...letters];
        }),
        ...Array.from({ length: Math.min(6, level - 1) }, (_, i) =>
            on(
                'sleeper',
                70 +
                    ((WIDTH - 130) / Math.min(6, level - 1)) *
                        (i + random.next()),
                15,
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
    const crash = (first: Selector, gone: boolean): Contact => ({
        first,
        second: 'buggy',
        effects: [
            { type: 'apply', side: 'second', status: 'jolted' },
            ...(gone ? [{ type: 'remove', side: 'first' } as const] : []),
        ],
    });
    const speed = pace(level);
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, hull: HULL, ...carried, there: 0 },
        statuses: [
            // One knock for each crash, and then a safe second.
            {
                id: 'jolted',
                duration: TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            // A tap a little too early still counts when the wheels touch down.
            { id: 'eager', duration: 6, tags: ['eager'] },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'hull', amount: -1 }],
            },
            { id: 'ground', radius: CRUST },
            { id: 'office', radius: 2 },
            {
                id: 'buggy',
                radius: 0.9,
                gravity: FALL,
                edge: 'bounce',
                movement: [
                    {
                        type: 'seek',
                        target: 'office',
                        range: WIDTH,
                        speed,
                        axis: 'x',
                        rolls: 1.6,
                    },
                ],
                emitter: {
                    kind: 'bolt',
                    cooldown: 12,
                    velocity: { x: speed + 0.6, y: 0 },
                    near: { target: 'boulder', range: 15 },
                },
                carries: [{ kind: 'mast' }],
            },
            // A second gun, which fires at the sky.
            {
                id: 'mast',
                radius: 0.1,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
                emitter: {
                    kind: 'flare',
                    cooldown: 12,
                    velocity: { x: speed, y: -0.6 },
                    near: { target: 'flying', range: 20 },
                },
            },
            { id: 'bolt', radius: 0.3, tags: ['shot'], lifetime: 16 },
            { id: 'flare', radius: 0.3, tags: ['shot'], lifetime: 30 },
            { id: 'pit', radius: 0.75 },
            // Where a bomb hit. It puts the pit as deep in the ground as the others.
            {
                id: 'dent',
                radius: 0.45,
                lifetime: 1,
                drops: [
                    { on: 'expire', kind: 'pit', offset: { x: 0, y: 0.6 } },
                ],
            },
            {
                id: 'boulder',
                radius: 1,
                health: 2,
                tags: ['target'],
                drops: [{ on: 'defeat', counter: 'score', amount: 15 }],
            },
            { id: 'letter', radius: 0.7 },
            // Holds a jump up for longer, and bends whatever else flies by.
            {
                id: 'moonlet',
                radius: 1.3,
                carries: [{ kind: 'well' }],
            },
            {
                id: 'well',
                radius: 8,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            { id: 'sleeper', radius: 1 },
            // Flies along and throws bombs ahead, which leave new pits.
            {
                id: 'drone',
                radius: 1,
                health: 3,
                tags: ['target', 'flying'],
                lifetime: 30 * 14,
                movement: [
                    {
                        type: 'seek',
                        target: 'buggy',
                        range: 40,
                        speed: speed * 1.15,
                        axis: 'x',
                    },
                ],
                emitter: {
                    kind: 'bomb',
                    cooldown: Math.max(45, 90 - 5 * level),
                    velocity: { x: speed * 1.35, y: 0 },
                },
                drops: [{ on: 'defeat', counter: 'score', amount: 40 }],
            },
            {
                id: 'bomb',
                radius: 0.45,
                health: 1,
                tags: ['target', 'flying'],
                gravity: { x: 0, y: 0.008 },
                drops: [{ on: 'defeat', counter: 'score', amount: 5 }],
            },
        ],
        spawns,
        commands: [
            {
                id: 'jump',
                target: 'buggy',
                effects: [{ type: 'apply', side: 'first', status: 'eager' }],
            },
        ],
        proximity: [
            {
                first: 'buggy',
                second: 'sleeper',
                range: 17,
                enter: [{ type: 'become', side: 'second', kind: 'drone' }],
            },
        ],
        contacts: [
            lands('buggy', 0),
            {
                first: 'ground',
                second: 'eager',
                effects: [
                    { type: 'launch', side: 'second', speed: JUMP },
                    { type: 'clear', side: 'second', status: 'eager' },
                ],
            },
            {
                first: 'well',
                second: 'buggy',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.007,
                        adds: true,
                    },
                ],
            },
            {
                first: 'well',
                second: 'bomb',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.012,
                        adds: true,
                    },
                ],
            },
            {
                first: 'ground',
                second: 'bomb',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'spawn', side: 'second', kind: 'dent' },
                ],
            },
            {
                first: 'ground',
                second: 'shot',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'shot',
                second: 'target',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'buggy',
                second: 'letter',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 10 },
                ],
            },
            crash('pit', false),
            crash('boulder', true),
            crash('bomb', true),
            {
                first: 'office',
                second: 'buggy',
                effects: [{ type: 'set', counter: 'there', to: 1 }],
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
                result: 'won',
                when: {
                    type: 'counter',
                    counter: 'there',
                    comparison: 'at-least',
                    value: 1,
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'hull'],
    score: 'score',
    spec(start) {
        const { carried } = start;
        // The post office mends a wheel.
        const hull = Math.min(HULL, (carried.hull ?? HULL) + 1);
        return rules({ ...start, carried: { ...carried, hull } });
    },
};
