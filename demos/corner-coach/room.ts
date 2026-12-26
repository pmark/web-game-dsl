/**
 * A room of Cinder Keep with pillars, for an agent that you coach. The enemies,
 * upgrades, gold and boss are Cinder Keep's own.
 */
import { randomFrom } from '../../src/gamespec/random.js';
import type {
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec.js';
import { ROOMS, type RoomPlan, WAVES, keepRoom } from '../cinder-keep/game.js';
import { ARENA, PICKUPS } from '../tinderbox/game.js';

export { ROOMS, TICKS_PER_SECOND, WAVES } from '../cinder-keep/game.js';

/**
 * They stop feet and spit. Moths fly over, and so do the shots of the agent and
 * its totems, so a pillar is cover to fight from.
 */
export const PILLARS: readonly Point[] = [
    { x: 5.6, y: 13.6 },
    { x: 12.4, y: 13.8 },
    { x: 11.6, y: 20 },
];
const WALKERS = ['hero', 'fox', 'slime', 'slimelet', 'beetle', 'king'];
/** How long a room may take. Nobody can hide behind a pillar for ever. */
export const TIME_LIMIT = 180 * 12;

/**
 * What is odd about a room. Each one makes another part of the plan matter, and
 * a coach is told which it is before the fight.
 */
export const TWISTS = {
    crowd: {
        name: 'Full house',
        about: 'Far more of them than usual, so it is easy to be surrounded.',
        crowd: 2.1,
        pace: 1.15,
    },
    spitters: {
        name: 'Sharpshooters',
        about: 'Slimes and beetles spit at whoever they can see. Pillars stop it.',
        crowd: 1.1,
        pace: 1.1,
    },
    bonfire: {
        name: 'Two fires',
        about: 'A quick crowd, and two great fires. Moths and slimes that touch one burn.',
        crowd: 5,
        pace: 1.35,
    },
    treasure: {
        name: 'Treasure room',
        about: 'Nowhere to build, but power-ups keep coming. They can take them too.',
        crowd: 2.1,
        pace: 1.25,
    },
    rush: {
        name: 'Quick feet',
        about: 'Nearly twice as quick, so running is no use. One touch flattens a totem.',
        crowd: 1.9,
        pace: 1.9,
    },
    throne: {
        name: 'The throne',
        about: 'The king comes in the last wave.',
        crowd: 1.5,
        pace: 1,
    },
} as const;
export type Twist = keyof typeof TWISTS;

/** The twist of a room. The throne is always last. */
export function twistOf({ seed, room }: RoomPlan): Twist {
    const order = randomFrom(seed, 'twists').some(
        ['crowd', 'spitters', 'bonfire', 'treasure', 'rush'] as const,
        ROOMS - 1,
    );
    return order[room - 1] ?? 'throne';
}

/** Room to stand between them, with a wall of fire on two sides. */
const BONFIRES: readonly Point[] = [
    { x: 9, y: 11.5 },
    { x: 9, y: 16 },
];
/** Early rooms are small, so they get more of their share than late ones. */
const FILL = [1.9, 1.4, 1.1, 0.9, 1] as const;
const FOES = ['moth', 'slime', 'beetle'];
const QUICK = [...FOES, 'slimelet'];

function twisted(kind: EntityKind, twist: Twist): EntityKind {
    const { pace } = TWISTS[twist];
    const walks = WALKERS.includes(kind.id);
    const movement = kind.movement?.map((rule) => {
        const quicker =
            QUICK.includes(kind.id) && rule.type === 'seek'
                ? { ...rule, speed: rule.speed * pace }
                : rule;
        return walks && (quicker.type === 'seek' || quicker.type === 'pointer')
            ? { ...quicker, route: true as const }
            : quicker;
    });
    const spits = twist === 'spitters' && ['slime', 'beetle'].includes(kind.id);
    return {
        ...kind,
        ...(movement && { movement }),
        ...(walks && { tags: [...(kind.tags ?? []), 'walker'] }),
        ...(spits && {
            emitter: {
                kind: 'spit',
                cooldown: 15,
                aim: { target: 'friend', range: 12, speed: 0.4 },
            },
        }),
    };
}

/** Another place on the same wall, so that nobody appears inside the room. */
function beside({ x, y }: Point, away: number): Point {
    const { width, height } = ARENA;
    const isAtSide = x < 1.5 || x > width - 1.5;
    // Towards the middle of the wall, because the corners are the ends of it.
    return isAtSide
        ? { x, y: y + (y > height / 2 ? -away : away) }
        : { x: x + (x > width / 2 ? -away : away), y };
}

/** What quick feet do to anything that was built. */
const FLATTEN = {
    first: 'enemy',
    second: 'built',
    range: 2,
    enter: [{ type: 'damage', side: 'second', amount: 30 }],
} as const;

/** Adds copies of a room's enemies, or leaves some out. */
function crowded(spawns: readonly Spawn[], twist: Twist, run: RoomPlan) {
    const crowd = TWISTS[twist].crowd * FILL[run.room - 1];
    const random = randomFrom(run.seed, 'crowd', run.room);
    return spawns.flatMap((spawn) => {
        if (!FOES.includes(spawn.kind)) return [spawn];
        const count = Math.floor(crowd + random.next());
        return Array.from({ length: count }, (_, i) => ({
            ...spawn,
            tick: spawn.tick + i * 5,
            at: beside(spawn.at, (i % 5) * 1.5),
        }));
    });
}

/** Somewhere that a pillar doesn't cover. */
function openSpot(random: ReturnType<typeof randomFrom>): Point {
    while (true) {
        const at = { x: 2 + 14 * random.next(), y: 5 + 16 * random.next() };
        const isOpen = PILLARS.every(
            ({ x, y }) => (x - at.x) ** 2 + (y - at.y) ** 2 > 2 ** 2,
        );
        if (isOpen) return at;
    }
}

/** Moves the fires, takes the pads away or adds power-ups, as the twist says. */
function furnished(
    spawns: readonly Spawn[],
    twist: Twist,
    run: RoomPlan,
): readonly Spawn[] {
    if (twist === 'bonfire')
        return [
            ...spawns.filter(({ kind }) => kind !== 'brazier'),
            ...BONFIRES.map((at) => ({ kind: 'brazier', tick: 0, at })),
        ];
    if (twist !== 'treasure') return spawns;
    const random = randomFrom(run.seed, 'treasure', run.room);
    return [
        ...spawns.filter(({ kind }) => kind !== 'pad'),
        ...WAVES.flatMap((state) =>
            [30, 130, 230].map((tick) => ({
                kind: random.pick(PICKUPS),
                state,
                tick,
                at: openSpot(random),
            })),
        ),
    ];
}

/** The same run and room always give the same spec. */
export function coachRoom(run: RoomPlan): GameSpec {
    const twist = twistOf(run);
    const room = keepRoom(run);
    const spawns = furnished(crowded(room.spawns, twist, run), twist, run);
    return {
        ...room,
        kinds: [
            { id: 'pillar', radius: 1.1 },
            ...room.kinds.map((kind) => twisted(kind, twist)),
        ],
        spawns: [
            ...PILLARS.map((at) => ({ kind: 'pillar', tick: 0, at })),
            ...spawns,
        ],
        contacts: [
            {
                first: 'walker',
                second: 'pillar',
                effects: [{ type: 'push', side: 'first' }],
            },
            {
                first: 'spit',
                second: 'pillar',
                effects: [{ type: 'remove', side: 'first' }],
            },
            ...room.contacts,
        ],
        proximity: [
            ...(room.proximity ?? []),
            ...(twist === 'rush' ? [FLATTEN] : []),
        ],
        outcomes: [
            ...room.outcomes,
            { result: 'lost', when: { type: 'tick', atLeast: TIME_LIMIT } },
        ],
    };
}

export const ENEMIES = ['moth', 'slime', 'beetle', 'king'] as const;
export type Enemy = (typeof ENEMIES)[number];

/** What a coach is told about each enemy. */
export const FACTS: Readonly<Record<Enemy, string>> = {
    moth: 'Quick and frail. Flies over pillars and into any flame near it.',
    slime: 'Slow. Splits into two quicker halves.',
    beetle: 'Very slow, very tough, and fire does nothing to it.',
    king: 'Huge. Spits from afar and has burning coals circling him.',
};

export type Wave = Readonly<{
    enemies: readonly Readonly<{ kind: Enemy; count: number }>[];
    /** Where most of them come in, such as `top left`. */
    side: string;
    /** The middle of where they come in. */
    at: Point;
}>;

/** Names the part of the room that a point is in. */
function sideOf({ x, y }: Point): string {
    const { width, height } = ARENA;
    const down = y < height * 0.35 ? 'top' : y > height * 0.65 ? 'bottom' : '';
    const across = x < width * 0.35 ? 'left' : x > width * 0.65 ? 'right' : '';
    return `${down} ${across}`.trim() || 'middle';
}

/** What a coach sees before the fight: who comes in each wave, and where. */
export function scout({ spawns }: GameSpec): Wave[] {
    return WAVES.map((wave) => {
        const coming = spawns.filter(
            ({ kind, state }) =>
                state === wave && (ENEMIES as readonly string[]).includes(kind),
        );
        const middle = (axis: 'x' | 'y') =>
            coming.reduce((sum, { at }) => sum + at[axis], 0) /
            Math.max(1, coming.length);
        const at = { x: middle('x'), y: middle('y') };
        return {
            at,
            enemies: ENEMIES.map((kind) => ({
                kind,
                count: coming.filter((spawn) => spawn.kind === kind).length,
            })).filter(({ count }) => count > 0),
            side: sideOf(at),
        };
    });
}

/** What stands in the room before anyone comes. */
export const furniture = ({ spawns }: GameSpec) =>
    spawns.filter(
        ({ kind, tick, state }) =>
            tick === 0 && state === undefined && kind !== 'hero',
    );
