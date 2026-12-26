/**
 * Lantern Dragon: grow a paper dragon out of lanterns, and lead it through the
 * moon gate. Every lantern in the line does something, so a longer dragon is
 * stronger, and harder not to bite. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import type { Contact, EntityKind, GameSpec } from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 24;
export const HEIGHT = 40;
export const HEARTS = 3;
const SPEED = 0.2;

export const pilot: PilotOptions = {
    kind: 'head',
    command: 'turn',
    top: SPEED,
    thrust: SPEED,
    turns: 0.13,
};

/** The lanterns, and what each becomes in the dragon. */
export const LAMPS = { fire: 'ember', wind: 'gust', frost: 'chill' } as const;
/** How many lanterns the dragon needs before the gate opens. */
export const needed = (level: number) => Math.min(16, 4 + 2 * level);

export function rules({ level, seed, carried }: LevelStart): GameSpec {
    const middle = { x: WIDTH / 2, y: HEIGHT / 2 };
    /** A lantern in the line. They follow the one ahead. */
    const piece = (id: string, more: Partial<EntityKind>): EntityKind => ({
        id,
        radius: 0.7,
        tags: ['line'],
        movement: [{ type: 'follow', distance: 1.15, speed: 0.8, trail: true }],
        ...more,
    });
    /** An unseen circle that stays around its lantern. */
    const around = (id: string, radius: number): EntityKind => ({
        id,
        radius,
        movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
    });
    const sore = { type: 'apply', side: 'first', status: 'sore' } as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, hearts: HEARTS, ...carried, row: 0, home: 0 },
        states: ['night', 'open', 'home', 'through'],
        limits: { entities: 300 },
        // It brings one knock, however often it is renewed, so one bite costs one
        // heart. The second after it is safe.
        statuses: [
            {
                id: 'sore',
                duration: TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            // Only for a sound and sparks as a lantern joins.
            { id: 'lit', duration: 8 },
            // Fire that went through wind.
            { id: 'fanned', tags: ['fanned'], size: 1.8 },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'hearts', amount: -1 }],
            },
            {
                id: 'head',
                radius: 0.9,
                edge: 'bounce',
                carries: [{ kind: 'neck', count: 3 }],
            },
            { ...piece('neck', {}), tags: [] },
            piece('ember', {
                emitter: {
                    kind: 'spark',
                    cooldown: 40,
                    aim: { target: 'foe', range: 7, speed: 0.4 },
                },
            }),
            piece('gust', { carries: [{ kind: 'breeze' }] }),
            piece('chill', { carries: [{ kind: 'cold' }] }),
            around('breeze', 2.8),
            around('cold', 2.4),
            { id: 'spark', radius: 0.3, lifetime: 24 },
            ...Object.keys(LAMPS).map((id) => ({
                id,
                radius: 0.9,
                tags: ['lamp'],
                lifetime: 330,
            })),
            // Unseen. They hang up lanterns, and send ink.
            ...Object.keys(LAMPS).map((id, i) => ({
                id: `${id}Hook`,
                radius: 0.1,
                emitter: {
                    kind: id,
                    cooldown: 150 + 20 * i,
                    place: 'anywhere' as const,
                },
            })),
            {
                id: 'well',
                radius: 0.1,
                emitter: {
                    kind: 'blot',
                    cooldown: Math.max(34, 130 - 12 * level),
                    place: 'edge',
                },
            },
            {
                id: 'pit',
                radius: 0.1,
                emitter: { kind: 'blotch', cooldown: 420, place: 'edge' },
            },
            // Ink. It goes for the lanterns, and puts out the first it touches.
            ink('blot', 0.8, 2, 0.05 + 0.005 * level, []),
            ink('blotch', 1.4, 5, 0.04 + 0.003 * level, [
                { x: 0.15, y: 0.1 },
                { x: -0.15, y: -0.1 },
            ]),
            // Frozen ink is harmless for a while. The dragon can eat it, and wind
            // sends it sliding.
            {
                id: 'icicle',
                radius: 0.9,
                tags: ['foe'],
                edge: 'bounce',
                friction: 0.001,
                lifetime: 130,
                drops: [{ on: 'expire', kind: 'blot' }],
            },
            { id: 'gate', radius: 2.2 },
        ],
        spawns: [
            { kind: 'head', tick: 0, at: { x: middle.x, y: 31 } },
            { kind: 'fire', tick: 0, at: { x: 7, y: 22 } },
            { kind: 'frost', tick: 0, at: { x: 17, y: 17 } },
            { kind: 'wind', tick: 0, at: { x: 7, y: 10 } },
            ...['well', ...Object.keys(LAMPS).map((id) => `${id}Hook`)].map(
                (kind) => ({ kind, tick: 0, at: middle }),
            ),
            ...(level > 2 ? [{ kind: 'pit', tick: 0, at: middle }] : []),
            { kind: 'gate', tick: 0, state: 'open', at: { x: 12, y: 8 } },
        ],
        commands: [
            {
                id: 'turn',
                target: 'head',
                effects: [{ type: 'launch', side: 'first', speed: SPEED }],
            },
        ],
        contacts: [
            ...Object.entries(LAMPS).map(
                ([lamp, kind]): Contact => ({
                    first: 'head',
                    second: lamp,
                    effects: [
                        { type: 'join', side: 'second' },
                        { type: 'become', side: 'second', kind },
                        { type: 'apply', side: 'second', status: 'lit' },
                        { type: 'add', counter: 'score', amount: 10 },
                    ],
                }),
            ),
            // The dragon bites itself. A new lantern moves faster than this on its
            // way to the end of the line.
            {
                first: 'head',
                second: 'line',
                speed: { atMost: 0.45 },
                effects: [sore, { type: 'remove', side: 'second' }],
            },
            {
                first: 'head',
                second: 'ink',
                effects: [sore, { type: 'remove', side: 'second' }],
            },
            {
                first: 'head',
                second: 'icicle',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 50 },
                ],
            },
            {
                first: 'line',
                second: 'ink',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            // Before the next rule, which ends the spark.
            {
                first: 'fanned',
                second: 'foe',
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
            {
                first: 'spark',
                second: 'foe',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'spark',
                second: 'icicle',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 20 },
                ],
            },
            // Wind fans fire, which hits twice as hard, and holds ink off.
            {
                first: 'breeze',
                second: 'spark',
                effects: [{ type: 'apply', side: 'second', status: 'fanned' }],
            },
            {
                first: 'breeze',
                second: 'foe',
                effects: [
                    { type: 'launch', side: 'second', speed: 0.02, adds: true },
                ],
            },
            {
                first: 'cold',
                second: 'ink',
                effects: [{ type: 'become', side: 'second', kind: 'icicle' }],
            },
            // Lanterns go through the gate one by one, each worth more.
            {
                first: 'gate',
                second: 'head',
                effects: [{ type: 'set', counter: 'home', to: 1 }],
            },
            {
                first: 'gate',
                second: 'line',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'row', amount: 1 },
                    { type: 'add', counter: 'score', amount: 10, times: 'row' },
                ],
            },
        ],
        transitions: [
            {
                from: 'night',
                to: 'open',
                when: {
                    type: 'count',
                    of: 'line',
                    comparison: 'at-least',
                    value: needed(level),
                },
            },
            {
                from: 'open',
                to: 'home',
                when: {
                    type: 'counter',
                    counter: 'home',
                    comparison: 'at-least',
                    value: 1,
                },
            },
            {
                from: 'home',
                to: 'through',
                when: {
                    type: 'count',
                    of: 'line',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'hearts',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: { type: 'state', state: 'through' },
            },
        ],
    };
}

/** Ink that seeks the line, or the head of a dragon without one. */
function ink(
    id: string,
    radius: number,
    health: number,
    speed: number,
    splits: readonly { x: number; y: number }[],
): EntityKind {
    return {
        id,
        radius,
        health,
        tags: ['ink', 'foe'],
        edge: 'bounce',
        friction: 0.01,
        movement: [
            { type: 'seek', target: 'line', range: 60, speed },
            { type: 'seek', target: 'head', range: 60, speed },
        ],
        drops: [
            { on: 'defeat', counter: 'score', amount: 20 },
            ...splits.map((velocity) => ({
                on: 'defeat' as const,
                kind: 'blot',
                velocity,
            })),
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'hearts'],
    score: 'score',
    spec(start) {
        const { carried } = start;
        // Each night mends a little.
        const hearts = Math.min(HEARTS, (carried.hearts ?? HEARTS) + 1);
        return rules({ ...start, carried: { ...carried, hearts } });
    },
};
