/**
 * Honey Hurry: grow a swarm, and carry pollen home before the rain washes it off.
 *
 * Every flower turns out a worker that flies along, and all of them share one load,
 * which only the queen can bring home. Each flower
 * in a load is worth two more than the last, so a big load is worth far more than
 * two small ones, and there is more to lose. Speeds are arena units per tick and
 * durations are ticks, at 20 per second.
 */
import type {
    ContactEffect,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';

/** The clouds come this many ticks before the rain, and the sky darkens until then. */
export const WARNING = 80;
/** The last roll of thunder comes this many ticks before the rain. */
const LAST_CALL = 40;
const FIRST_DROPS = 45;
const POURS_FOR = 30;
/** A golden flower counts as this many. */
export const GOLD = 4;
/** How long royal jelly makes the bees fast, in ticks. */
export const RUSH = 120;

/** Something that stands in a meadow from the start. */
export type Thing = Readonly<{ kind: string; at: Point }>;

/** What makes one meadow differ from another. */
export type Meadow = Readonly<{
    /** Decides where flowers grow. */
    seed: number;
    /** The honey that it takes to win. */
    goal: number;
    /** Ticks from one downpour to the next. There are 20 in a second. */
    rainEvery: number;
    /** How long the day lasts, in ticks. */
    lasts: number;
    /** Ticks between new flowers. */
    blooms: number;
    hive: Point;
    things: readonly Thing[];
}>;

/** From the middle of a gap to the middle of each bramble beside it. */
const APART = 2.2;
/** Two brambles with a tight gap between them, where golden flowers grow. */
export const gap = ({ x, y }: Point, across: boolean): Thing[] => {
    const [dx, dy] = across ? [APART, 0] : [0, APART];
    return [
        { kind: 'bramble', at: { x: x - dx, y: y - dy } },
        { kind: 'bramble', at: { x: x + dx, y: y + dy } },
        { kind: 'crack', at: { x, y } },
    ];
};

/** The first meadow. */
export const FIRST: Meadow = {
    seed: 1,
    goal: 500,
    rainEvery: 240,
    lasts: 1080,
    blooms: 14,
    hive: { x: 12, y: 12 },
    things: [
        { kind: 'stone', at: { x: 5.5, y: 7 } },
        { kind: 'log', at: { x: 11, y: 18.5 } },
        ...gap({ x: 19.5, y: 5 }, true),
    ],
};

export const LEVELS = 5;
/** The same meadow, but each level grows its flowers elsewhere and asks for more honey. */
export const meadowFor = (level: number, seed = level): Meadow => ({
    ...FIRST,
    seed,
    goal: FIRST.goal + 100 * (level - 1),
});

/** Clouds, a few first drops, and then the downpour. They only show what is coming. */
function weather({ rainEvery, lasts }: Meadow): Spawn[] {
    const shown: Spawn[] = [];
    const drop = (tick: number, n: number): Spawn => ({
        kind: 'drop',
        tick,
        // Spread out without looking like a pattern.
        at: { x: 1 + 22 * ((n * 0.7549) % 1), y: 1 + 18 * ((n * 0.5698) % 1) },
        velocity: { x: -0.08, y: 0.6 },
    });
    let n = 0;
    for (let rain = rainEvery; rain < lasts; rain += rainEvery) {
        shown.push({
            kind: 'cloud',
            tick: rain - WARNING,
            at: { x: 12, y: 1 },
            velocity: { x: 0, y: 0.015 },
        });
        for (let tick = rain - FIRST_DROPS; tick < rain; tick += 3)
            shown.push(drop(tick, n++));
        for (let tick = rain; tick < rain + POURS_FOR; tick++)
            for (let i = 0; i < 4; i++) shown.push(drop(tick, n++));
    }
    return shown;
}

/** One flower more in the load: 1 is worth 1, 2 are worth 4, 3 are worth 9. */
const pick: ContactEffect[] = [
    { type: 'add', counter: 'pollen', amount: 1 },
    ...['nectar', 'total'].flatMap((counter): ContactEffect[] => [
        { type: 'add', counter, amount: 2, times: 'pollen' },
        { type: 'add', counter, amount: -1 },
    ]),
];

/** The rules of a meadow. */
export const rules = (meadow: Meadow): GameSpec => ({
    version: 1,
    seed: meadow.seed,
    arena: { width: 24, height: 24 },
    // `sky` is the light that is left before the rain. `lost` counts what it washed away.
    // `total` is the honey there would be if the load were home, and `calls` counts how
    // often the hive has called for a load that is enough.
    counters: {
        honey: 0,
        goal: meadow.goal,
        pollen: 0,
        nectar: 0,
        total: 0,
        calls: 0,
        gold: 0,
        jelly: 0,
        lost: 0,
        shower: 12,
        rumbles: 0,
        time: meadow.lasts / 20,
        sky: meadow.rainEvery,
    },
    limits: { entities: 140 },
    // `enough` as long as bringing the load home would end the level.
    states: ['gather', 'enough'],
    transitions: [
        {
            from: 'gather',
            to: 'enough',
            when: {
                type: 'counter',
                counter: 'total',
                comparison: 'at-least',
                value: meadow.goal,
            },
        },
        // The rain took it.
        {
            from: 'enough',
            to: 'gather',
            when: {
                type: 'counter',
                counter: 'total',
                comparison: 'at-most',
                value: meadow.goal - 1,
            },
        },
    ],
    statuses: [
        { id: 'fast', duration: 3, speed: 1.8 },
        { id: 'asking', duration: 30 },
        // Lasts as long as the daze, and gives it a sound and a burst.
        { id: 'stunned', duration: 60 },
    ],
    kinds: [
        // Shut, until the queen comes near.
        { id: 'hive', radius: 1.6, tags: ['home'] },
        { id: 'openHive', radius: 1.6, tags: ['home'] },
        { id: 'stone', radius: 1.5, tags: ['solid'] },
        { id: 'bramble', radius: 1.3, tags: ['solid', 'thorny'] },
        {
            id: 'log',
            radius: 0.6,
            box: { width: 4.4, height: 1.3 },
            tags: ['solid'],
        },
        { id: 'flower', radius: 0.65, tags: ['bloom'] },
        // Rare, and gone again after a while.
        { id: 'gold', radius: 0.8, lifetime: 160, tags: ['bloom'] },
        { id: 'jelly', radius: 0.8, lifetime: 200, tags: ['bloom'] },
        // Unseen. Things grow from these, anywhere in the meadow.
        {
            id: 'meadow',
            radius: 0.1,
            emitter: {
                kind: 'flower',
                cooldown: meadow.blooms,
                place: 'anywhere',
            },
        },
        {
            id: 'crack',
            radius: 0.1,
            emitter: { kind: 'gold', cooldown: 170, chance: 0.6 },
        },
        {
            id: 'comb',
            radius: 0.1,
            emitter: {
                kind: 'jelly',
                cooldown: 130,
                chance: 0.4,
                place: 'anywhere',
            },
        },
        // Unseen, and as wide as the meadow, so that it reaches every bee.
        { id: 'rush', radius: 11.9, lifetime: RUSH },
        // The queen, and the workers that fly as it does.
        ...['bee', 'worker'].map((id) => ({
            id,
            radius: 0.6,
            tags: ['winged'],
            movement: [{ type: 'pointer', speed: 0.26 } as const],
            ...(id === 'bee' && { carries: [{ kind: 'court' }] }),
        })),
        // Unseen, around the queen. It keeps the swarm off her.
        {
            id: 'court',
            radius: 2.2,
            movement: [{ type: 'orbit', distance: 0.01, period: 20 }],
        },
        // They hit a bramble too fast, and sit there until they can fly again.
        {
            id: 'dazed',
            radius: 0.6,
            lifetime: 60,
            drops: [{ kind: 'worker', on: 'expire' }],
        },
        {
            id: 'dazedBee',
            radius: 0.6,
            lifetime: 60,
            drops: [{ kind: 'bee', on: 'expire' }],
        },
        { id: 'cloud', radius: 1, lifetime: WARNING + POURS_FOR },
        { id: 'drop', radius: 0.3, lifetime: 7 },
    ],
    spawns: [
        {
            kind: 'bee',
            tick: 0,
            at: { x: meadow.hive.x, y: meadow.hive.y + 3 },
        },
        { kind: 'hive', tick: 0, at: meadow.hive },
        ...(['meadow', 'comb'] as const).map((kind) => ({
            kind,
            tick: 0,
            at: { x: 12, y: 12 },
        })),
        ...meadow.things.map((thing) => ({ ...thing, tick: 0 })),
        ...Array.from({ length: 10 }, (_, i) => ({
            kind: 'flower',
            tick: 0,
            at: {
                x:
                    12 +
                    (6 + (i % 2) * 3) *
                        Math.cos((i * Math.PI) / 5 + meadow.seed * 0.1),
                y:
                    12 +
                    (6 + (i % 2) * 3) *
                        Math.sin((i * Math.PI) / 5 + meadow.seed * 0.1),
            },
        })),
        ...weather(meadow),
    ],
    contacts: [
        // Only bees in a rush are this fast.
        ...(
            [
                ['bee', 'dazedBee'],
                ['worker', 'dazed'],
            ] as const
        ).map(([second, kind]) => ({
            first: 'thorny',
            second,
            speed: { above: 0.3 },
            effects: [
                { type: 'apply', side: 'second', status: 'stunned' } as const,
                { type: 'become', side: 'second', kind } as const,
            ],
        })),
        // The swarm parts around whatever is solid, and nothing grows inside it.
        ...(['winged', 'bloom'] as const).map((second) => ({
            first: 'solid',
            second,
            effects: [{ type: 'push', side: 'second' } as const],
        })),
        // The workers leave the queen some room, and each other a little.
        ...(['court', 'worker'] as const).map((first) => ({
            first,
            second: 'worker',
            effects: [{ type: 'push', side: 'second' } as const],
        })),
        {
            first: 'winged',
            second: 'flower',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'spawn', side: 'second', kind: 'worker' },
                ...pick,
            ],
        },
        {
            first: 'winged',
            second: 'gold',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'spawn', side: 'second', kind: 'worker' },
                { type: 'add', counter: 'gold', amount: 1 },
                ...Array.from({ length: GOLD }, () => pick).flat(),
            ],
        },
        {
            first: 'winged',
            second: 'jelly',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'spawn', side: 'second', kind: 'rush' },
                { type: 'add', counter: 'jelly', amount: 1 },
            ],
        },
        {
            first: 'rush',
            second: 'winged',
            effects: [{ type: 'apply', side: 'second', status: 'fast' }],
        },
        {
            first: 'bee',
            second: 'home',
            effects: [
                { type: 'add', counter: 'honey', amount: 1, times: 'nectar' },
                { type: 'set', counter: 'pollen', to: 0 },
                { type: 'set', counter: 'nectar', to: 0 },
            ],
        },
        // Workers without her find it shut, and she is asked for.
        {
            first: 'worker',
            second: 'hive',
            effects: [{ type: 'apply', side: 'second', status: 'asking' }],
        },
    ],
    proximity: [
        // The hive only opens for the queen.
        {
            first: 'bee',
            second: 'home',
            range: 5,
            enter: [{ type: 'become', side: 'second', kind: 'openHive' }],
            leave: [{ type: 'become', side: 'second', kind: 'hive' }],
        },
    ],
    timers: [
        {
            state: 'enough',
            at: 1,
            every: 24,
            effects: [{ type: 'add', counter: 'calls', amount: 1 }],
        },
        {
            at: 1,
            every: 1,
            effects: [{ type: 'add', counter: 'sky', amount: -1 }],
        },
        {
            at: meadow.rainEvery - LAST_CALL,
            every: meadow.rainEvery,
            effects: [{ type: 'add', counter: 'rumbles', amount: 1 }],
        },
        // It clears up once the rain has stopped.
        {
            at: meadow.rainEvery + POURS_FOR,
            every: meadow.rainEvery,
            effects: [
                {
                    type: 'set',
                    counter: 'sky',
                    to: meadow.rainEvery - POURS_FOR,
                },
            ],
        },
        {
            at: 20,
            every: 20,
            effects: [
                { type: 'add', counter: 'shower', amount: -1 },
                { type: 'add', counter: 'time', amount: -1 },
            ],
        },
        {
            at: meadow.rainEvery,
            every: meadow.rainEvery,
            effects: [
                { type: 'add', counter: 'lost', amount: 1, times: 'nectar' },
                { type: 'add', counter: 'total', amount: -1, times: 'nectar' },
                { type: 'set', counter: 'pollen', to: 0 },
                { type: 'set', counter: 'nectar', to: 0 },
                { type: 'set', counter: 'shower', to: 12 },
            ],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'honey',
                comparison: 'at-least',
                value: meadow.goal,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: meadow.lasts } },
    ],
});
