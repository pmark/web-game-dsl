/**
 * Freight Line: a toy train winds down through an autumn garden, and a squirrel
 * throws acorns at it. A wagon that is hit spills what it carried, and the line
 * breaks in two there. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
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
/** From one row of the garden to the next, and where the first one is. */
export const ROW = 1.5;
export const TOP = 2.2;
/** The squirrel stays below this fence. */
export const FENCE = 21;
/** From one wagon to the next. */
const GAP = 1.6;

export const pilot: PilotOptions = {
    kind: 'squirrel',
    command: 'run',
    top: 0.34,
    thrust: 0.11,
};

export const speedIn = (level: number) => Math.min(0.36, 0.15 + 0.018 * level);
export const WAGONS = ['hay', 'rockets', 'honey'] as const;

/** What a train is made of, from the front. */
export function train({ level, seed }: LevelStart): string[] {
    const random = randomFrom(seed, 'train');
    return Array.from({ length: Math.min(26, 11 + 2 * level) }, (_, i) => {
        if (i === 0) return 'engine';
        const luck = random.next();
        return luck < 0.2 ? 'rockets' : luck < 0.38 ? 'honey' : 'hay';
    });
}

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const speed = speedIn(level);
    const random = randomFrom(seed, 'garden');
    const side = seed % 2 ? 1 : -1;
    const door = { x: side > 0 ? 1 : WIDTH - 1, y: TOP };
    const wagon = (
        id: string,
        score: number,
        cargo: NonNullable<EntityKind['drops']>,
    ): EntityKind => ({
        id,
        radius: 0.7,
        health: 1,
        tags: ['train', 'foe'],
        // Each one winds down by itself, over the same track. So a bale in the
        // middle of the line sends all behind it another way.
        movement: [
            {
                type: 'march',
                speed: side * speed,
                drops: ROW,
                turns: 'block',
            },
        ],
        drops: [{ on: 'defeat', counter: 'score', amount: score }, ...cargo],
    });
    /** Pumpkins stand on the rows, with a way round every one. */
    const pumpkins: Spawn[] = [];
    const taken = new Set<string>();
    while (pumpkins.length < Math.min(26, 13 + level)) {
        const column = 1 + Math.floor(random.next() * 11);
        const row = 1 + Math.floor(random.next() * 14);
        const near = [-1, 0, 1].flatMap((x) =>
            [-1, 0, 1].map((y) => `${column + x},${row + y}`),
        );
        if (near.some((spot) => taken.has(spot))) continue;
        taken.add(`${column},${row}`);
        pumpkins.push({
            kind: 'pumpkin',
            tick: 0,
            at: { x: 0.8 + column * 1.53, y: TOP + row * ROW },
        });
    }
    /** Something enters by the tunnel, `behind` units of track after the first. */
    const enter = (kind: string, behind: number, from = 20): Spawn => ({
        kind,
        tick: from + Math.round(behind / speed),
        at: door,
    });
    const hit = (first: string, second: string): Contact => ({
        first,
        second,
        effects: [
            { type: 'remove', side: 'first' },
            { type: 'damage', side: 'second', amount: 1 },
        ],
    });
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, lives: LIVES, ...carried },
        limits: { entities: 300 },
        statuses: [
            // Somewhere above the squirrel, so it throws.
            { id: 'aimed', duration: 2, tags: ['aimed'] },
            // In honey.
            { id: 'sticky', duration: 3, speed: 0.4 },
            {
                id: 'bumped',
                duration: 2 * TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            {
                id: 'nutty',
                duration: 9 * TICKS_PER_SECOND,
                carries: [{ kind: 'pawLeft' }, { kind: 'pawRight' }],
            },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'lives', amount: -1 }],
            },
            {
                id: 'squirrel',
                radius: 0.75,
                edge: 'bounce',
                friction: 0.05,
                emitter: {
                    kind: 'acorn',
                    cooldown: 7,
                    velocity: { x: 0, y: -1.1 },
                    near: { target: 'aimed', range: 40 },
                },
            },
            ...(['pawLeft', 'pawRight'] as const).map(
                (id): EntityKind => ({
                    id,
                    radius: 0.1,
                    movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
                    emitter: {
                        kind: 'acorn',
                        cooldown: 7,
                        velocity: {
                            x: id === 'pawLeft' ? -0.25 : 0.25,
                            y: -1.07,
                        },
                        near: { target: 'aimed', range: 40 },
                    },
                }),
            ),
            // A column over the squirrel, as high as the garden, and wide enough to
            // throw ahead of a train.
            {
                id: 'sight',
                radius: 0.1,
                box: { width: 8, height: 31 },
                movement: [
                    {
                        type: 'seek',
                        target: 'squirrel',
                        range: 100,
                        speed: 1,
                        axis: 'x',
                    },
                ],
            },
            { id: 'acorn', radius: 0.25, lifetime: 28 },
            wagon('engine', 100, [{ on: 'defeat', kind: 'blast' }]),
            wagon('hay', 10, [{ on: 'defeat', kind: 'bale' }]),
            wagon('rockets', 30, [{ on: 'defeat', kind: 'blast' }]),
            wagon('honey', 20, [{ on: 'defeat', kind: 'puddle' }]),
            {
                id: 'pumpkin',
                radius: 0.65,
                health: 3,
                tags: ['block', 'plant'],
                drops: [{ on: 'defeat', counter: 'score', amount: 1 }],
            },
            {
                id: 'bale',
                radius: 0.65,
                health: 3,
                tags: ['block', 'plant'],
                drops: [{ on: 'defeat', counter: 'score', amount: 1 }],
            },
            // It sets bales alight, and a burning bale takes the next wagon that comes.
            {
                id: 'burning',
                radius: 0.65,

                lifetime: 4 * TICKS_PER_SECOND,
            },
            { id: 'blast', radius: 2.1, lifetime: 3 },
            { id: 'puddle', radius: 1.7, lifetime: 7 * TICKS_PER_SECOND },
            {
                id: 'wasp',
                radius: 0.65,
                health: 1,
                tags: ['foe'],
                edge: 'bounce',
                lifetime: 14 * TICKS_PER_SECOND,
                drops: [
                    { on: 'defeat', counter: 'score', amount: 200 },
                    { on: 'defeat', kind: 'nuts', chance: 0.6 },
                ],
            },
            // A crow plants pumpkins as it flies down.
            {
                id: 'crow',
                radius: 0.75,
                health: 1,
                tags: ['foe'],
                lifetime: 150,
                emitter: { kind: 'pumpkin', cooldown: 32, chance: 0.7 },
                drops: [
                    { on: 'defeat', counter: 'score', amount: 100 },
                    { on: 'defeat', kind: 'nuts', chance: 0.6 },
                ],
            },
            { id: 'nuts', radius: 0.7, gravity: { x: 0, y: 0.004 } },
            {
                id: 'fence',
                radius: 0.1,
                box: { width: 19.8, height: 0.3 },
            },
            {
                id: 'ground',
                radius: 0.1,
                box: { width: 19.8, height: 0.3 },
            },
        ],
        spawns: [
            { kind: 'squirrel', tick: 0, at: { x: WIDTH / 2, y: 28.5 } },
            { kind: 'sight', tick: 0, at: { x: WIDTH / 2, y: HEIGHT / 2 } },
            { kind: 'fence', tick: 0, at: { x: WIDTH / 2, y: FENCE } },
            { kind: 'ground', tick: 0, at: { x: WIDTH / 2, y: HEIGHT - 0.2 } },
            ...pumpkins,
            ...train(start).map((kind, i) => enter(kind, i * GAP)),
            // Small trains follow until the garden is clear.
            ...Array.from({ length: Math.min(5, 1 + level) }, (_, i) =>
                ['engine', i % 2 ? 'honey' : 'rockets'].map((kind, j) =>
                    enter(kind, j * GAP, 600 + 220 * i),
                ),
            ).flat(),
            ...Array.from({ length: Math.min(8, 2 + level) }, (_, i) => ({
                kind: 'wasp',
                tick:
                    Math.max(150, 420 - 40 * level) +
                    Math.max(150, 500 - 40 * level) * i,
                at: { x: i % 2 ? 1 : WIDTH - 1, y: 23 },
                velocity: {
                    x: (i % 2 ? 1 : -1) * (0.11 + 0.014 * level),
                    y: 0.1 + 0.018 * level,
                },
            })),
            ...(level > 1 ? [1, 2, 3] : []).map((i) => ({
                kind: 'crow',
                tick: 60 + 420 * i,
                at: { x: 2 + random.next() * 16, y: 1 },
                velocity: { x: 0, y: 0.2 },
            })),
        ],
        commands: [
            {
                id: 'run',
                target: 'squirrel',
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
            {
                first: 'fence',
                second: 'squirrel',
                effects: [
                    { type: 'push', side: 'second' },
                    { type: 'bounce', side: 'second', keep: 0 },
                ],
            },
            {
                first: 'fence',
                second: 'wasp',
                effects: [{ type: 'bounce', side: 'second' }],
            },
            // It rests when nothing comes its way.
            {
                first: 'sight',
                second: 'foe',
                effects: [{ type: 'apply', side: 'second', status: 'aimed' }],
            },
            hit('acorn', 'foe'),
            hit('acorn', 'plant'),
            {
                first: 'acorn',
                second: 'burning',
                effects: [{ type: 'remove', side: 'first' }],
            },
            {
                first: 'blast',
                second: 'foe',
                effects: [{ type: 'damage', side: 'second', amount: 1 }],
            },
            {
                first: 'blast',
                second: 'bale',
                effects: [{ type: 'become', side: 'second', kind: 'burning' }],
            },
            {
                first: 'blast',
                second: 'pumpkin',
                effects: [{ type: 'damage', side: 'second', amount: 3 }],
            },
            {
                first: 'burning',
                second: 'foe',
                effects: [
                    { type: 'damage', side: 'second', amount: 1 },
                    { type: 'remove', side: 'first' },
                ],
            },
            {
                first: 'puddle',
                second: 'foe',
                effects: [{ type: 'apply', side: 'second', status: 'sticky' }],
            },
            {
                first: 'squirrel',
                second: 'foe',
                effects: [{ type: 'apply', side: 'first', status: 'bumped' }],
            },
            {
                first: 'squirrel',
                second: 'nuts',
                effects: [
                    { type: 'apply', side: 'first', status: 'nutty' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'ground',
                second: 'nuts',
                effects: [{ type: 'remove', side: 'second' }],
            },
        ],
        outcomes: [
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'lives',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            {
                result: 'won',
                when: {
                    type: 'count',
                    of: 'train',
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
        // Each garden that is cleared brings a life back.
        const lives = Math.min(LIVES, (carried.lives ?? LIVES) + 1);
        return rules({ ...start, carried: { ...carried, lives } });
    },
};
