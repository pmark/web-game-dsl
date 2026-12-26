/**
 * Brass Parade: a wind-up tin band marches down the shelves of a toy shop, and
 * a small cork cannon stands in its way. What a cork knocks loose flies up into
 * the row above. Rules only.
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
export const HEIGHT = 30;
export const LIVES = 3;
/** Where the cannon stands. */
export const FLOOR = 27;
/** The band wins when it gets here. */
export const LINE = 25.4;
const PITCH = { x: 1.95, y: 1.85 };
const COLUMNS = 8;

export const TOYS = ['drummer', 'trumpeter', 'tuba'] as const;
export type Toy = (typeof TOYS)[number];

/** The band of a level, from the back row to the front one. */
export function band({ level, seed }: LevelStart): Toy[][] {
    const random = randomFrom(seed, 'band');
    const rows = Math.min(6, 4 + Math.floor(level / 3));
    // Tubas at the back, and at least one row with drummers in it.
    const drums = Math.floor(random.next() * (rows - 1)) + 1;
    return Array.from({ length: rows }, (_, row) =>
        Array.from({ length: COLUMNS }, (_, column) => {
            const middle = Math.abs(column - (COLUMNS - 1) / 2);
            if (row === drums)
                return column % 2 === 0 ? 'drummer' : 'trumpeter';
            if (row === 0 && level > 1) return 'tuba';
            return (row + Math.floor(middle) + seed) % 4 === 0
                ? 'drummer'
                : 'trumpeter';
        }),
    );
}

export function rules(start: LevelStart): GameSpec {
    const { level, seed, carried } = start;
    const march = {
        type: 'march',
        speed: Math.min(0.08, 0.028 + 0.004 * level),
        drops: 0.8,
        together: 'toy',
        hurry: 4,
    } as const;
    /** Tin that marches, and flies up when it is knocked loose. */
    const toy = (
        id: Toy,
        health: number,
        score: number,
        aside: number,
        more: Partial<EntityKind> = {},
    ): EntityKind[] => [
        {
            id,
            radius: 0.75,
            health,
            tags: ['toy'],
            movement: [march],
            drops: [
                { on: 'defeat', counter: 'score', amount: score },
                {
                    on: 'defeat',
                    kind: `${id}Loose`,
                    velocity: { x: aside, y: -0.3 },
                },
            ],
            ...more,
        },
        {
            id: `${id}Loose`,
            radius: 0.75,
            tags: ['loose'],
            gravity: { x: 0, y: 0.014 },
        },
    ];
    const blows = (kind: string, cooldown: number, speed: number) => ({
        emitter: {
            kind,
            cooldown,
            chance: Math.min(0.14, 0.06 + 0.012 * level),
            velocity: { x: 0, y: speed },
        },
    });
    const ranks = band(start);
    const left = (WIDTH - (COLUMNS - 1) * PITCH.x) / 2;
    const top = 4.4 + Math.min(3, 0.4 * (level - 1));
    const spawns: Spawn[] = ranks.flatMap((rank, row) =>
        rank.map((kind, column) => ({
            kind,
            tick: 0,
            at: { x: left + column * PITCH.x, y: top + row * PITCH.y },
        })),
    );
    const blocks: Spawn[] = [3.4, 7.8, 12.2, 16.6].flatMap((x) =>
        [0, 1].flatMap((row) =>
            [-1, 0, 1].map((column) => ({
                kind: 'block',
                tick: 0,
                at: { x: x + column * 0.95, y: 22.8 + row * 0.75 },
            })),
        ),
    );
    /** Leaves the shelf below, for good. */
    const falls = (second: string): Contact => ({
        first: 'shelf',
        second,
        effects: [{ type: 'remove', side: 'second' }],
    });
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: { score: 0, lives: LIVES, ...carried },
        limits: { entities: 300 },
        statuses: [
            // Straight above the cannon, so it shoots.
            { id: 'aimed', duration: 2, tags: ['aimed'] },
            // Beside a drummer. A march goes at the middle speed of all in it,
            // so every drummer that falls slows the whole band.
            { id: 'lively', duration: 2, speed: 1.6 },
            {
                id: 'dented',
                duration: 2 * TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            // One cork more to each side.
            {
                id: 'wound',
                duration: 9 * TICKS_PER_SECOND,
                carries: [{ kind: 'sideLeft' }, { kind: 'sideRight' }],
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
                id: 'cannon',
                radius: 0.9,
                movement: [{ type: 'pointer', speed: 0.55, axis: 'x' }],
                emitter: {
                    kind: 'cork',
                    cooldown: 17,
                    velocity: { x: 0, y: -0.62 },
                    near: { target: 'aimed', range: 40 },
                },
            },
            ...(['sideLeft', 'sideRight'] as const).map(
                (id): EntityKind => ({
                    id,
                    radius: 0.1,
                    movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
                    emitter: {
                        kind: 'cork',
                        cooldown: 17,
                        velocity: {
                            x: id === 'sideLeft' ? -0.13 : 0.13,
                            y: -0.6,
                        },
                        near: { target: 'aimed', range: 40 },
                    },
                }),
            ),
            // As wide as the cannon, so it slides just as far.
            {
                id: 'sight',
                radius: 0.1,
                box: { width: 1.8, height: 23 },
                movement: [{ type: 'pointer', speed: 0.55, axis: 'x' }],
            },
            { id: 'cork', radius: 0.25, lifetime: 42 },
            ...toy('drummer', 1, 20, 0.05, {
                carries: [{ kind: 'beat' }],
            }),
            ...toy('trumpeter', 1, 10, -0.05, blows('note', 45, 0.2)),
            ...toy('tuba', 2, 30, 0, blows('boom', 60, 0.13)),
            {
                id: 'beat',
                radius: 2.4,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            { id: 'note', radius: 0.35, tags: ['music'] },
            { id: 'boom', radius: 0.75, tags: ['music'] },
            {
                id: 'block',
                radius: 0.08,
                box: { width: 0.9, height: 0.7 },
            },
            // A tin bird that flies over with a key.
            {
                id: 'bird',
                radius: 0.8,
                health: 1,
                tags: ['prize'],
                lifetime: 12 * TICKS_PER_SECOND,
                movement: [{ type: 'patrol', axis: 'x', speed: 0.1 }],
                drops: [
                    { on: 'defeat', counter: 'score', amount: 100 },
                    { on: 'defeat', kind: 'key', velocity: { x: 0, y: 0.1 } },
                ],
            },
            { id: 'key', radius: 0.7, gravity: { x: 0, y: 0.002 } },
            {
                id: 'line',
                radius: 0.1,
                box: { width: 19.8, height: 0.4 },
            },
            {
                id: 'shelf',
                radius: 0.1,
                box: { width: 19.8, height: 0.4 },
            },
        ],
        spawns: [
            { kind: 'cannon', tick: 0, at: { x: WIDTH / 2, y: FLOOR } },
            { kind: 'sight', tick: 0, at: { x: WIDTH / 2, y: 13.5 } },
            { kind: 'line', tick: 0, at: { x: WIDTH / 2, y: LINE } },
            { kind: 'shelf', tick: 0, at: { x: WIDTH / 2, y: HEIGHT - 0.21 } },
            ...spawns,
            ...blocks,
            { kind: 'bird', tick: 240, at: { x: 1, y: 2.2 } },
            { kind: 'bird', tick: 1100, at: { x: 19, y: 2.2 } },
        ],
        contacts: [
            ...['toy', 'bird'].map(
                (second): Contact => ({
                    first: 'sight',
                    second,
                    effects: [
                        { type: 'apply', side: 'second', status: 'aimed' },
                    ],
                }),
            ),
            {
                first: 'beat',
                second: 'toy',
                effects: [{ type: 'apply', side: 'second', status: 'lively' }],
            },
            ...['toy', 'bird'].map(
                (second): Contact => ({
                    first: 'cork',
                    second,
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'damage', side: 'second', amount: 1 },
                    ],
                }),
            ),
            // Corks stop music, but a big note takes the cork and flies on.
            {
                first: 'cork',
                second: 'note',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 5 },
                ],
            },
            {
                first: 'music',
                second: 'cannon',
                effects: [
                    { type: 'apply', side: 'second', status: 'dented' },
                    { type: 'remove', side: 'first' },
                ],
            },
            {
                first: 'note',
                second: 'block',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            // It breaks all that it meets.
            ...['boom', 'toy'].map(
                (first): Contact => ({
                    first,
                    second: 'block',
                    effects: [{ type: 'remove', side: 'second' }],
                }),
            ),
            {
                first: 'cannon',
                second: 'loose',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 50 },
                ],
            },
            {
                first: 'cannon',
                second: 'key',
                effects: [
                    { type: 'apply', side: 'first', status: 'wound' },
                    { type: 'remove', side: 'second' },
                ],
            },
            {
                first: 'line',
                second: 'toy',
                effects: [{ type: 'set', counter: 'lives', to: 0 }],
            },
            falls('music'),
            falls('loose'),
            falls('key'),
        ],
        proximity: [
            // Once for each one that it meets on its way up and down.
            {
                first: 'loose',
                second: 'toy',
                range: 1.55,
                enter: [
                    {
                        type: 'damage',
                        side: 'second',
                        amount: 1,
                        chance: 0.17,
                    },
                ],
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
                    of: 'toy',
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
        // Each band sent home brings a life back.
        const lives = Math.min(LIVES, (carried.lives ?? LIVES) + 1);
        return rules({ ...start, carried: { ...carried, lives } });
    },
};
