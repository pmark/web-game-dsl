/**
 * Rose Window: a ball of light clears the old glass out of a round window, and
 * lets the morning in. The rose in the middle bends its path. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import { randomFrom } from '../../src/gamespec/random';
import type {
    Contact,
    EntityKind,
    GameSpec,
    Spawn,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 20;
export const HEIGHT = 32;
export const LIVES = 3;
/** The middle of the window. */
export const ROSE = { x: WIDTH / 2, y: 10 };
/** How far the rose bends the light. */
export const PULL = 7;
export const PANE = { width: 1.95, height: 1.1 };
/** From the middle of one pane to the next. */
const STEP = { x: 2.1, y: 1.25 };
export const LAMP = { y: 28.2, most: 2.4 };
/** The lamp is a little smaller in every window. */
export const lampIn = (level: number) =>
    Math.max(1.4, LAMP.most + 0.1 - 0.1 * level);
export const BALL = 0.42;
/** How fast the light leaves the lamp. */
export const speedIn = (level: number) => Math.min(1, 0.42 + 0.035 * level);

/** Plain panes, which only differ in color. */
export const PLAIN = ['honey', 'plum', 'sea'] as const;

/**
 * The panes of a level. Each sort of window goes by the ring and the column a
 * pane is in, and the seed says which panes are special, the same on both sides.
 */
export function panes({ level, seed }: LevelStart): Spawn[] {
    const random = randomFrom(seed, 'window');
    const wide = Math.min(8.9, 7.2 + 0.4 * level);
    const design = seed % 4;
    const spots = [];
    for (let row = -6; row <= 6; row++)
        for (let column = 0; column <= 4; column++) {
            const x = column * STEP.x;
            const y = row * STEP.y;
            const far = Math.hypot(x, y);
            if (far < 2.8 || far > wide) continue;
            // Gaps, so that the light finds a way in.
            const open = [
                false,
                (column + row + 12) % 4 === 3,
                column === 2,
                Math.abs(row) === 3 && column > 0,
            ][design];
            if (open) continue;
            const ring = [
                Math.floor(far / 2.2),
                Math.abs(row) + column,
                column,
                Math.abs(row),
            ][design];
            spots.push({ column, x, y, kind: PLAIN[ring % PLAIN.length] });
        }
    // Special ones are never on the middle line, so each has a twin.
    const sides = spots.flatMap(({ column }, i) => (column > 0 ? [i] : []));
    const special = new Map<number, string>();
    const take = (kind: string, count: number) => {
        for (let i = 0; i < count; i++) {
            const at = Math.floor(random.next() * sides.length);
            for (const spot of sides.splice(at, 1)) special.set(spot, kind);
        }
    };
    take('ruby', 2);
    take('frost', level > 1 ? 2 : 1);
    take('gold', 1);
    if (level > 1) take('lens', 1);
    return spots.flatMap(({ column, x, y, kind }, i) =>
        (column > 0 ? [-1, 1] : [1]).map((side) => ({
            kind: special.get(i) ?? kind,
            tick: 0,
            at: { x: ROSE.x + side * x, y: ROSE.y + y },
        })),
    );
}

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const speed = speedIn(level);
    const glass = (
        id: string,
        drops: NonNullable<EntityKind['drops']> = [],
    ): EntityKind => ({
        id,
        radius: 0.12,
        box: PANE,
        tags: ['glass'],
        drops: [
            { on: 'remove', counter: 'row', amount: 1 },
            { on: 'remove', counter: 'score', amount: 5, times: 'row' },
            ...drops,
        ],
    });
    const caught = (first: string, second: string): Contact => ({
        first,
        second,
        effects: [
            { type: 'remove', side: 'second' },
            { type: 'add', counter: 'score', amount: 50 },
        ],
    });
    /** Another light from above, for a life. Two states in turn, since a state's spawns come when it begins. */
    const light = (state: string): Spawn => ({
        kind: 'ball',
        tick: 24,
        at: { x: ROSE.x, y: 20 },
        velocity: { x: seed % 2 ? 0.07 : -0.07, y: 0.24 },
        state,
    });
    const gone = {
        type: 'count',
        of: 'ball',
        comparison: 'at-most',
        value: 0,
    } as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        states: ['first', 'odd', 'even'],
        counters: { score: 0, lives: LIVES, ...carried, row: 0 },
        limits: { entities: 300 },
        statuses: [
            // Lit by a fire: what it breaks burns too.
            { id: 'hot', duration: 4 * TICKS_PER_SECOND, tags: ['hot'] },
            // Frozen glass doesn't turn the light back.
            {
                id: 'brittle',
                duration: 9 * TICKS_PER_SECOND,
                tags: ['brittle'],
            },
            { id: 'wide', duration: 14 * TICKS_PER_SECOND, size: 1.4 },
            // A hot cinder makes the lamp small and slow for a while.
            {
                id: 'scorched',
                duration: 5 * TICKS_PER_SECOND,
                size: 0.65,
                speed: 0.5,
            },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'lives', amount: -1 }],
            },
            // The light falls a little, so it always comes back down.
            {
                id: 'ball',
                radius: BALL,
                edge: 'bounce',
                gravity: { x: 0, y: 0.0014 },
            },
            // Round, so that where the light lands on it says where it goes.
            {
                id: 'lamp',
                radius: lampIn(level),
                movement: [{ type: 'pointer', speed: 0.9, axis: 'x' }],
            },
            { id: 'floor', radius: 0.2, box: { width: 19.8, height: 1 } },
            { id: 'well', radius: PULL },
            { id: 'rose', radius: 1.5 },
            // Stone that slides across, under the window.
            {
                id: 'stone',
                radius: 0.2,
                box: { width: 3.2, height: 0.9 },
                movement: [{ type: 'patrol', axis: 'x', speed: 0.07 }],
            },
            ...PLAIN.map((id) => glass(id)),
            glass('ruby', [{ on: 'remove', kind: 'fire' }]),
            glass('frost', [{ on: 'remove', kind: 'chill' }]),
            glass('gold', [
                {
                    on: 'remove',
                    kind: 'ball',
                    velocity: { x: 0.12, y: 0.3 },
                },
            ]),
            glass('lens', [{ on: 'remove', kind: 'fallingLens' }]),
            // It burns down, and leaves a fire that may light the next.
            {
                id: 'burning',
                radius: 0.12,
                box: PANE,
                tags: ['alight'],
                lifetime: 12,
                drops: [
                    { on: 'expire', kind: 'fire' },
                    { on: 'expire', kind: 'cinder', chance: 0.4 },
                    { on: 'expire', counter: 'row', amount: 1 },
                    {
                        on: 'expire',
                        counter: 'score',
                        amount: 5,
                        times: 'row',
                    },
                ],
            },
            { id: 'fire', radius: 1.5, lifetime: 20 },
            { id: 'chill', radius: 2.4, lifetime: 14 },
            { id: 'steam', radius: 3.6, lifetime: 8 },
            {
                id: 'fallingLens',
                radius: 0.6,
                gravity: { x: 0, y: 0.005 },
            },
            {
                id: 'cinder',
                radius: 0.45,
                gravity: { x: 0, y: 0.004 },
            },
            {
                id: 'shard',
                radius: 0.5,
                gravity: { x: 0, y: 0.005 },
            },
        ],
        spawns: [
            { kind: 'lamp', tick: 0, at: { x: WIDTH / 2, y: LAMP.y } },
            { kind: 'floor', tick: 0, at: { x: WIDTH / 2, y: HEIGHT - 0.51 } },
            { kind: 'well', tick: 0, at: ROSE },
            { kind: 'rose', tick: 0, at: ROSE },
            ...(level > 2
                ? [
                      {
                          kind: 'stone',
                          tick: 0,
                          at: { x: 4, y: 20.6 },
                      },
                  ]
                : []),
            ...panes(start),
            light('first'),
            ...['odd', 'even'].flatMap((state) => [
                {
                    kind: 'knock',
                    tick: 0,
                    at: { x: WIDTH / 2, y: HEIGHT / 2 },
                    state,
                },
                light(state),
            ]),
        ],
        contacts: [
            {
                first: 'well',
                second: 'ball',
                effects: [
                    {
                        type: 'launch',
                        side: 'second',
                        speed: -0.006,
                        adds: true,
                    },
                ],
            },
            {
                first: 'rose',
                second: 'ball',
                effects: [
                    { type: 'launch', side: 'second', speed },
                    { type: 'add', counter: 'score', amount: 5, times: 'row' },
                ],
            },
            {
                first: 'lamp',
                second: 'ball',
                effects: [
                    { type: 'launch', side: 'second', speed },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
            {
                first: 'stone',
                second: 'ball',
                effects: [
                    { type: 'bounce', side: 'second' },
                    { type: 'push', side: 'second' },
                ],
            },
            {
                first: 'fire',
                second: 'ball',
                effects: [{ type: 'apply', side: 'second', status: 'hot' }],
            },
            // Fire and frost make steam, which takes everything near it.
            {
                first: 'fire',
                second: 'brittle',
                effects: [
                    { type: 'spawn', side: 'second', kind: 'steam' },
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'steam',
                second: 'glass',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'chill',
                second: 'glass',
                effects: [{ type: 'apply', side: 'second', status: 'brittle' }],
            },
            // Straight on through frozen glass.
            {
                first: 'ball',
                second: 'brittle',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'hot',
                second: 'glass',
                effects: [
                    { type: 'bounce', side: 'first' },
                    { type: 'spawn', side: 'second', kind: 'fire' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'ball',
                second: 'glass',
                effects: [
                    { type: 'bounce', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'fire',
                second: 'glass',
                effects: [
                    {
                        type: 'become',
                        side: 'second',
                        kind: 'burning',
                        chance: 0.012,
                    },
                ],
            },
            {
                first: 'lamp',
                second: 'fallingLens',
                effects: [
                    { type: 'apply', side: 'first', status: 'wide' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'lamp',
                second: 'cinder',
                effects: [
                    { type: 'apply', side: 'first', status: 'scorched' },
                    { type: 'remove', side: 'second' },
                ],
            },
            caught('lamp', 'shard'),
            ...['ball', 'fallingLens', 'cinder', 'shard'].map(
                (second): Contact => ({
                    first: 'floor',
                    second,
                    effects: [{ type: 'remove', side: 'second' }],
                }),
            ),
        ],
        timers: [
            // Old glass comes loose in the end, so the last panes don't take forever.
            {
                at: 80 * TICKS_PER_SECOND,
                every: TICKS_PER_SECOND,
                target: 'glass',
                effects: [
                    {
                        type: 'become',
                        side: 'first',
                        kind: 'shard',
                        chance: 0.06,
                    },
                ],
            },
        ],
        transitions: [
            { from: 'first', to: 'odd', when: gone },
            { from: 'odd', to: 'even', when: gone },
            { from: 'even', to: 'odd', when: gone },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'count',
                    of: 'glass',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'lives',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'lives'],
    score: 'score',
    spec(start) {
        const { carried } = start;
        // Each window brings a light back.
        const lives = Math.min(LIVES + 1, (carried.lives ?? LIVES - 1) + 1);
        return rules({ ...start, carried: { ...carried, lives } });
    },
};
