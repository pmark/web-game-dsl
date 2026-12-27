/**
 * Wrong Foot: dancing machines learn how you move and dance to where you are
 * about to be. Teach them a habit, then break it. Rules only: what the machine
 * learns is in `mind.ts`, which moves the `light`.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import { randomFrom } from '../../src/gamespec/random';
import type {
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 32;
export const HEIGHT = 36;
export const HEARTS = 3;
/** How sure the machine has to be before a feint counts. */
export const SURE = 60;
/** The most that one feint after another multiplies the score. */
export const MOST_FLAIR = 9;

export const pilot: PilotOptions = {
    kind: 'hero',
    command: 'step',
    top: 0.27,
    thrust: 0.09,
};

const MIDDLE = { x: WIDTH / 2, y: HEIGHT / 2 };

export const waltzersIn = (level: number) => Math.min(84, 30 + 6 * level);
export const doormenIn = (level: number) =>
    level < 2 ? 0 : Math.min(5, Math.floor(level / 2));
export const boxesIn = (level: number) =>
    level < 3 ? 0 : Math.min(4, Math.floor(level / 3));
/** Every fourth ball is theirs. */
export const windersIn = (level: number) =>
    level < 4
        ? 0
        : level % 4 === 0
          ? Math.min(6, 2 + level / 4)
          : level > 6
              ? 1
              : 0;
export const guestsIn = (level: number) => Math.min(9, 4 + level);
export const candlesIn = (level: number) =>
    Math.min(8, 4 + Math.floor(level / 2));

/** The waltzers of a level come in this many groups, this far apart. */
const GROUPS = 3;
export const GROUP_TICKS = 8 * TICKS_PER_SECOND;

/** Ways to line up on the floor, all away from the middle where you start. */
const FIGURES: readonly ((part: number, i: number) => Point)[] = [
    // A ring.
    (part) => ({
        x: MIDDLE.x + 13.5 * Math.cos(part * Math.PI * 2),
        y: MIDDLE.y + 14 * Math.sin(part * Math.PI * 2),
    }),
    // Two lines, one along each short wall.
    (part, i) => ({
        x: 2 + (WIDTH - 4) * part,
        y: i % 2 ? 2 + (i % 4) : HEIGHT - 2 - (i % 4),
    }),
    // Two lines, one along each long wall.
    (part, i) => ({
        x: i % 2 ? 1.5 + (i % 4) / 2 : WIDTH - 1.5 - (i % 4) / 2,
        y: 2 + (HEIGHT - 4) * part,
    }),
    // Four corners.
    (part, i) => {
        const turn = part * 9;
        const far = 1 + 3 * part;
        return {
            x: (i % 2 ? 5 : WIDTH - 5) + far * Math.cos(turn),
            y: (i % 4 < 2 ? 5 : HEIGHT - 5) + far * Math.sin(turn),
        };
    },
];

export function rules({ level, seed, carried }: LevelStart): GameSpec {
    const random = randomFrom(seed, 'ball');
    const pace = Math.min(0.17, 0.085 + 0.008 * level);
    const taken: Point[] = [];
    /** Somewhere on the floor, away from the middle and from what stands there. */
    const spot = (room: number, off: number): Point => {
        let best = MIDDLE;
        let most = -1;
        for (let i = 0; i < 16; i++) {
            const at = {
                x: 2 + random.next() * (WIDTH - 4),
                y: 2 + random.next() * (HEIGHT - 4),
            };
            const away = (from: Point) =>
                Math.sqrt((from.x - at.x) ** 2 + (from.y - at.y) ** 2);
            const score = Math.min(
                1,
                away(MIDDLE) / off,
                ...taken.map((other) => away(other) / room),
            );
            if (score > most) [best, most] = [at, score];
        }
        taken.push(best);
        return best;
    };
    const candles = Array.from({ length: candlesIn(level) }, () => ({
        kind: 'candle',
        tick: 0,
        at: spot(6, 6),
    }));
    const drift = (speed: number) => {
        const x = random.next() - 0.5;
        const y = random.next() - 0.5;
        const long = Math.sqrt(x * x + y * y) || 1;
        return { x: (x / long) * speed, y: (y / long) * speed };
    };
    const several = (
        kind: string,
        count: number,
        off: number,
        speed?: number,
    ): Spawn[] =>
        Array.from({ length: count }, () => ({
            kind,
            tick: 0,
            at: spot(4, off),
            ...(speed && { velocity: drift(speed) }),
        }));
    /** Each group lines up in another figure, and the last ones wait for the band. */
    const count = waltzersIn(level);
    const waltzers = Array.from({ length: GROUPS }, (_, group) => {
        const figure =
            FIGURES[level + group === 1 ? 0 : Math.floor(random.next() * 4)];
        const size = Math.floor((count + group) / GROUPS);
        return Array.from({ length: size }, (_, i): Spawn => {
            const { x, y } = figure(i / size, i);
            return {
                kind: group ? 'curtain' : 'waltzer',
                tick: group * GROUP_TICKS,
                at: {
                    x: Math.max(1, Math.min(WIDTH - 1, x)),
                    y: Math.max(1, Math.min(HEIGHT - 1, y)),
                },
            };
        });
    }).flat();
    /** Goes for you up close, and otherwise to where the machine expects you. */
    const dances = (speed: number): EntityKind['movement'] => [
        { type: 'seek', target: 'hero', range: 4, speed },
        { type: 'seek', target: 'light', range: 100, speed },
    ];
    /** Keeps something on its owner. */
    const stays = { type: 'orbit', distance: 0.01, period: 60 } as const;
    const caught = { type: 'apply', side: 'second', status: 'dizzy' } as const;
    const hurt = [
        { type: 'apply', side: 'second', status: 'bumped' },
        { type: 'set', counter: 'flair', to: 1 },
    ] as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            score: 0,
            hearts: HEARTS,
            flair: 1,
            ...carried,
            read: 0,
            cork: 1,
            saved: 0,
        },
        limits: { entities: 320 },
        statuses: [
            // Only someone who is open can be bumped. A bump takes that away, and it
            // comes back when `bumped` ends, so a crowd can't keep you safe.
            { id: 'open', tags: ['open'] },
            {
                id: 'bumped',
                duration: 40,
                carries: [{ kind: 'knock' }, { kind: 'rest' }],
                clears: ['open'],
            },
            {
                id: 'burning',
                duration: 40,
                damage: { amount: 1, every: 11 },
                carries: [{ kind: 'flame' }],
            },
            // What a feint does to every machine that fell for it.
            // Fool a waltzer twice and it falls over by itself.
            {
                id: 'dizzy',
                duration: 60,
                speed: 0.1,
                damage: { amount: 1, every: 45 },
            },
            // The machine is sure of you, so a feint counts now.
            { id: 'sure' },
            {
                id: 'baffled',
                duration: 36,
                carries: [{ kind: 'missed' }],
                clears: ['sure'],
            },
            { id: 'hurried', speed: 1.35 },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'hearts', amount: -1 }],
            },
            {
                id: 'rest',
                radius: 0.1,
                movement: [stays],
                drops: [{ on: 'remove', kind: 'ready' }],
            },
            { id: 'ready', radius: 1, lifetime: 2 },
            // The machine's guess. Everyone who dances goes there.
            {
                id: 'light',
                radius: 3.4,
                movement: [{ type: 'pointer', speed: 1.1 }],
            },
            // They all share one mind, so when it is wrong the whole floor stumbles.
            { id: 'missed', radius: 0.1, movement: [stays] },
            { id: 'candle', radius: 0.55, tags: ['hot'] },
            {
                id: 'flame',
                radius: 1.05,
                tags: ['hot'],
                movement: [stays],
            },
            {
                id: 'guest',
                radius: 0.75,
                edge: 'bounce',
            },
            {
                id: 'waltzer',
                radius: 0.75,
                health: 2,
                tags: ['machine', 'party', 'foe', 'flammable', 'crowd'],
                movement: dances(pace),
                drops: [
                    {
                        on: 'defeat',
                        counter: 'score',
                        amount: 10,
                        times: 'flair',
                    },
                ],
            },
            // Shows where a waltzer is about to come in.
            {
                id: 'curtain',
                radius: 0.75,
                lifetime: 36,
                tags: ['party'],
                drops: [{ on: 'expire', kind: 'waltzer' }],
            },
            // A guest that a winder got hold of. It is quicker than the others.
            {
                id: 'puppet',
                radius: 0.75,
                health: 2,
                tags: ['machine', 'party', 'foe', 'flammable', 'crowd'],
                movement: dances(pace * 1.35),
                drops: [
                    {
                        on: 'defeat',
                        counter: 'score',
                        amount: 20,
                        times: 'flair',
                    },
                ],
            },
            {
                id: 'winder',
                radius: 0.9,
                health: 6,
                tags: ['machine', 'party', 'foe', 'flammable', 'crowd'],
                movement: [
                    { type: 'seek', target: 'guest', range: 100, speed: 0.07 },
                    ...(dances(0.09) ?? []),
                ],
                drops: [
                    {
                        on: 'defeat',
                        counter: 'score',
                        amount: 50,
                        times: 'flair',
                    },
                ],
            },
            // Plays notes at where you are about to be.
            {
                id: 'musicbox',
                radius: 1.05,
                health: 12,
                tags: ['machine', 'party', 'foe'],
                edge: 'bounce',
                emitter: {
                    kind: 'note',
                    cooldown: Math.max(45, 90 - 4 * level),
                    aim: { target: 'light', range: 100, speed: 0.2 },
                },
                drops: [
                    {
                        on: 'defeat',
                        counter: 'score',
                        amount: 100,
                        times: 'flair',
                    },
                ],
            },
            { id: 'note', radius: 0.4, lifetime: 170 },
            // Can't be broken, only shoved. Shows guests out.
            {
                id: 'doorman',
                radius: 1.2,
                tags: ['foe'],
                movement: [
                    { type: 'seek', target: 'guest', range: 100, speed: 0.05 },
                    ...(dances(0.05) ?? []),
                ],
            },
            {
                id: 'hero',
                radius: 0.7,
                edge: 'bounce',
                friction: 0.06,
                carries: [{ kind: 'bottle' }],
            },
            // Pops by itself at what comes close. A second thumb aims it.
            {
                id: 'bottle',
                radius: 0.1,
                movement: [stays],
                emitter: {
                    kind: 'cork',
                    cooldown: 11,
                    aim: { target: 'machine', range: 5.5, speed: 0.7 },
                },
            },
            { id: 'cork', radius: 0.28, lifetime: 45, tags: ['flammable'] },
        ],
        spawns: [
            { kind: 'light', tick: 0, at: MIDDLE },
            ...candles,
            ...several('guest', guestsIn(level), 5, 0.045),
            ...waltzers,
            ...several('winder', windersIn(level), 11),
            ...several('musicbox', boxesIn(level), 11, 0.07),
            ...several('doorman', doormenIn(level), 10),
            { kind: 'hero', tick: 0, at: MIDDLE },
            { kind: 'ready', tick: 0, at: MIDDLE },
        ],
        commands: [
            {
                id: 'step',
                target: 'hero',
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: pilot.thrust,
                        adds: true,
                    },
                ],
            },
            {
                id: 'pop',
                target: 'bottle',
                cost: { counter: 'cork', amount: 1 },
                effects: [
                    { type: 'spawn', side: 'first', kind: 'cork', speed: 0.8 },
                ],
            },
            // What the machine makes of you, which `mind.ts` says.
            {
                id: 'warmer',
                target: 'light',
                effects: [{ type: 'add', counter: 'read', amount: 2 }],
            },
            {
                id: 'colder',
                target: 'light',
                effects: [{ type: 'add', counter: 'read', amount: -1 }],
            },
            {
                id: 'certain',
                target: 'light',
                effects: [{ type: 'apply', side: 'first', status: 'sure' }],
            },
            ...['fooled', 'fooledAgain'].map((id) => ({
                id,
                target: 'light',
                effects: [
                    // The multiplier stops at its most.
                    ...(id === 'fooled'
                        ? [
                              {
                                  type: 'add',
                                  counter: 'flair',
                                  amount: 1,
                              } as const,
                          ]
                        : []),
                    { type: 'set', counter: 'read', to: 0 } as const,
                    {
                        type: 'apply',
                        side: 'first',
                        status: 'baffled',
                    } as const,
                ],
            })),
        ],
        contacts: [
            {
                first: 'hero',
                second: 'guest',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'saved', amount: 1 },
                    {
                        type: 'add',
                        counter: 'score',
                        amount: 100,
                        times: 'flair',
                    },
                ],
            },
            {
                first: 'winder',
                second: 'guest',
                effects: [{ type: 'become', side: 'second', kind: 'puppet' }],
            },
            {
                first: 'doorman',
                second: 'guest',
                effects: [{ type: 'remove', side: 'second' }],
            },
            // One rule for candles, burning machines and burning corks.
            {
                first: 'hot',
                second: 'flammable',
                effects: [{ type: 'apply', side: 'second', status: 'burning' }],
            },
            {
                first: 'cork',
                second: 'machine',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 2 },
                ],
            },
            {
                first: 'cork',
                second: 'doorman',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'push', side: 'second', distance: 0.7 },
                ],
            },
            {
                first: 'cork',
                second: 'note',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'remove', side: 'second' },
                ],
            },
            // Dancers keep their distance.
            {
                first: 'crowd',
                second: 'crowd',
                effects: [
                    { type: 'push', side: 'first', share: 0.4 },
                    { type: 'push', side: 'second', share: 0.4 },
                ],
            },
            {
                first: 'ready',
                second: 'hero',
                effects: [{ type: 'apply', side: 'second', status: 'open' }],
            },
            ...['foe', 'note', 'hot'].map((first) => ({
                first,
                second: 'open',
                effects: hurt,
            })),
            {
                first: 'foe',
                second: 'hero',
                effects: [{ type: 'push', side: 'first', distance: 3 }],
            },
            {
                first: 'note',
                second: 'hero',
                effects: [{ type: 'remove', side: 'first' }],
            },
            {
                first: 'hot',
                second: 'hero',
                effects: [{ type: 'launch', side: 'second', speed: 0.3 }],
            },
        ],
        proximity: [
            {
                first: 'missed',
                second: 'foe',
                range: WIDTH + HEIGHT,
                enter: [caught],
            },
        ],
        timers: [
            {
                at: 5,
                every: 5,
                effects: [{ type: 'set', counter: 'cork', to: 1 }],
            },
            // The band speeds up, so that nobody waits for long.
            {
                at: 30 * TICKS_PER_SECOND,
                every: 5 * TICKS_PER_SECOND,
                target: 'machine',
                effects: [{ type: 'apply', side: 'first', status: 'hurried' }],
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
                when: {
                    type: 'count',
                    of: 'party',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
    };
}

export const levels: Levels = {
    carries: ['score', 'hearts', 'flair', 'saved'],
    score: 'score',
    spec(start) {
        const { level, carried } = start;
        const { saved = 0, hearts = HEARTS, ...rest } = carried;
        // Everyone home safe mends a heart.
        const all = level > 1 && saved >= guestsIn(level - 1);
        return rules({
            ...start,
            carried: {
                ...rest,
                hearts: Math.min(HEARTS + 2, hearts + (all ? 1 : 0)),
            },
        });
    },
};
