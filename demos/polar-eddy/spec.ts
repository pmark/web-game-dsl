/**
 * Polar Eddy: clear a polar sea that goes on in every direction. Ice splits
 * when it is hit, whirlpools drag everything around, and seals wait on the
 * largest pieces. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import type { PilotOptions } from '../../src/gamespec/pilot';
import { randomFrom } from '../../src/gamespec/random';
import type {
    Contact,
    Drop,
    EntityKind,
    GameSpec,
    Point,
    Spawn,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 64;
export const HEIGHT = 84;
export const HULL = 4;
/** How far a whirlpool reaches. */
export const REACH = 9;

/**
 * What a whirlpool does to ice. Its water drags 14 times as much, and the spin is
 * just weaker than that drag. A stronger spin would fling ice out, and a much
 * weaker one would draw it straight in.
 */
const FRICTION = 0.0006;
const DRAG = 14;
const PULL = 0.7 * DRAG * FRICTION;
const SPIN = 0.95 * DRAG * FRICTION;

/** The guns only reach what is this many degrees to either side of the bow. */
export const CONE = 25;

export const pilot: PilotOptions = {
    kind: 'ship',
    command: 'sail',
    top: 0.42,
    thrust: 0.024,
};

/** Three pieces fly apart from where one broke. */
const pieces = (kind: string, speed: number, turn: number): Drop[] =>
    (
        [
            [0.9, 0.43],
            [-0.82, 0.57],
            [-0.08, -1],
        ] as const
    ).map(([x, y]) => ({
        on: 'defeat',
        kind,
        // The second kind of berg breaks the other way round.
        velocity: { x: x * turn * speed, y: y * turn * speed },
    }));

export const poolsIn = (level: number) =>
    level === 1 ? 1 : Math.min(4, 1 + Math.floor(level / 2));
export const bergsIn = (level: number) => Math.min(9, 2 + level);

export function rules({ level, seed, carried }: LevelStart): GameSpec {
    const random = randomFrom(seed, 'sea');
    const drift = Math.min(0.16, 0.05 + 0.01 * level);
    const middle = { x: WIDTH / 2, y: HEIGHT / 2 };
    const taken: Point[] = [middle];
    /** Somewhere away from the start and from each other. */
    const spot = (room: number): Point => {
        let best = middle;
        let most = -1;
        for (let i = 0; i < 12; i++) {
            const at = {
                x: 4 + random.next() * (WIDTH - 8),
                y: 4 + random.next() * (HEIGHT - 8),
            };
            const nearest = Math.min(
                ...taken.map(({ x, y }) => (x - at.x) ** 2 + (y - at.y) ** 2),
            );
            if (nearest > most) [best, most] = [at, nearest];
            if (nearest > room * room) break;
        }
        taken.push(best);
        return best;
    };
    const pools = Array.from({ length: poolsIn(level) }, () => ({
        kind: 'eye',
        tick: 0,
        at: spot(20),
    }));
    const bergs = Array.from({ length: bergsIn(level) }, (_, i): Spawn => {
        const x = random.next() - 0.5;
        const y = random.next() - 0.5;
        const far = Math.sqrt(x * x + y * y) || 1;
        return {
            kind: i % 2 ? 'berg' : 'nest',
            tick: 0,
            at: spot(15),
            velocity: { x: (x / far) * drift, y: (y / far) * drift },
        };
    });
    /** A piece of ice. It slows down, so whirlpools can't speed it up forever. */
    const ice = (
        id: string,
        radius: number,
        health: number,
        score: number,
        drops: readonly Drop[],
    ): EntityKind => ({
        id,
        radius,
        health,
        tags: ['ice', 'afloat', 'target'],
        edge: 'bounce',
        friction: FRICTION,
        drops: [{ on: 'defeat', counter: 'score', amount: score }, ...drops],
    });
    const swirl = (second: string, pull: number, spin: number): Contact => ({
        first: 'pool',
        second,
        effects: [
            { type: 'launch', side: 'second', speed: -pull, adds: true },
            {
                type: 'launch',
                side: 'second',
                speed: spin,
                adds: true,
                around: true,
            },
        ],
    });
    const hurt = { type: 'apply', side: 'second', status: 'jolted' } as const;
    return {
        version: 1,
        seed,
        arena: { width: WIDTH, height: HEIGHT, loops: 'ship', loopsY: true },
        counters: { score: 0, hull: HULL, ...carried, row: 0, over: 0 },
        states: ['sea', 'clear'],
        limits: { entities: 400 },
        // It brings one knock, however often it is renewed, so one crash costs
        // one hull. The second after it is safe.
        statuses: [
            {
                id: 'jolted',
                duration: TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            // Thick water, so that ice spirals in and isn't flung out.
            { id: 'swept', duration: 2, friction: DRAG },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'hull', amount: -1 }],
            },
            {
                id: 'ship',
                radius: 1,
                edge: 'bounce',
                friction: 0.005,
                emitter: {
                    kind: 'bolt',
                    cooldown: 6,
                    aim: {
                        target: 'target',
                        range: 13,
                        speed: 0.85,
                        within: CONE,
                    },
                },
            },
            { id: 'bolt', radius: 0.3, lifetime: 19 },
            // Two that break the opposite way, one with a seal on it.
            ice('berg', 3, 5, 20, pieces('floe', 0.1 + drift, 1)),
            ice('nest', 3, 5, 20, [
                ...pieces('floe', 0.1 + drift, -1),
                { on: 'defeat', kind: 'seal' },
            ]),
            ice('floe', 1.8, 3, 30, pieces('chip', 0.13 + drift, -1)),
            ice('chip', 1, 1, 50, []),
            // Paddles toward a ship that comes close.
            {
                id: 'seal',
                radius: 0.8,
                tags: ['afloat'],
                edge: 'bounce',
                friction: 0.004,
                movement: [
                    { type: 'seek', target: 'ship', range: 5, speed: 0.12 },
                ],
            },
            // The middle of a whirlpool crushes what it draws in.
            {
                id: 'eye',
                radius: 1.1,
                carries: [{ kind: 'pool' }],
            },
            {
                id: 'pool',
                radius: REACH,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            // Unseen. It sends whalers for as long as there is ice left, so that
            // waiting is no way to win.
            {
                id: 'horizon',
                radius: 0.1,
                emitter: {
                    kind: 'whaler',
                    cooldown: 30 * Math.max(13, 42 - 5 * level),
                    place: 'edge',
                },
            },
            // Comes for the ship, and its harpoons bend in a whirlpool too.
            {
                id: 'whaler',
                radius: 1.3,
                health: 6,
                tags: ['target'],
                edge: 'bounce',
                movement: [
                    {
                        type: 'seek',
                        target: 'ship',
                        range: 200,
                        speed: Math.min(0.2, 0.1 + 0.01 * level),
                    },
                ],
                emitter: {
                    kind: 'harpoon',
                    cooldown: Math.max(40, 80 - 4 * level),
                    aim: { target: 'ship', range: 13, speed: 0.34 },
                },
                drops: [{ on: 'defeat', counter: 'score', amount: 200 }],
            },
            { id: 'harpoon', radius: 0.35, lifetime: 50 },
        ],
        spawns: [
            { kind: 'ship', tick: 0, at: middle },
            ...pools,
            ...bergs,
            { kind: 'horizon', tick: 0, at: { x: 1, y: 1 } },
        ],
        commands: [
            {
                id: 'sail',
                target: 'ship',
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
            swirl('afloat', PULL, SPIN),
            {
                first: 'pool',
                second: 'ice',
                effects: [{ type: 'apply', side: 'second', status: 'swept' }],
            },
            swirl('ship', 0.004, 0.006),
            swirl('bolt', 0.03, 0.05),
            swirl('harpoon', 0.012, 0.02),
            {
                first: 'eye',
                second: 'ice',
                effects: [{ type: 'damage', side: 'second', amount: 9 }],
            },
            {
                first: 'eye',
                second: 'ship',
                effects: [hurt, { type: 'launch', side: 'second', speed: 0.5 }],
            },
            {
                first: 'bolt',
                second: 'target',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            {
                first: 'ice',
                second: 'ship',
                effects: [
                    hurt,
                    { type: 'damage', side: 'first', amount: 1 },
                    { type: 'launch', side: 'second', speed: 0.25 },
                ],
            },
            {
                first: 'whaler',
                second: 'ship',
                effects: [hurt, { type: 'launch', side: 'second', speed: 0.3 }],
            },
            {
                first: 'harpoon',
                second: 'ship',
                effects: [{ type: 'remove', side: 'first' }, hurt],
            },
            // Ice can stop a harpoon, and one hits as hard as it does the ship.
            {
                first: 'harpoon',
                second: 'ice',
                effects: [
                    { type: 'remove', side: 'first' },
                    { type: 'damage', side: 'second', amount: 1 },
                ],
            },
            // Each seal in a level is worth more than the one before.
            {
                first: 'ship',
                second: 'seal',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'row', amount: 1 },
                    {
                        type: 'add',
                        counter: 'score',
                        amount: 100,
                        times: 'row',
                    },
                ],
            },
        ],
        transitions: [
            {
                from: 'sea',
                to: 'clear',
                when: {
                    type: 'count',
                    of: 'ice',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        timers: [
            // Time to fetch the last seal.
            {
                at: 90,
                state: 'clear',
                effects: [{ type: 'add', counter: 'over', amount: 1 }],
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
                    counter: 'over',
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
        // Each level mends a little.
        const hull = Math.min(HULL, (carried.hull ?? HULL) + 1);
        return rules({ ...start, carried: { ...carried, hull } });
    },
};
