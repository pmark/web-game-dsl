/**
 * Ring Out: bump everyone off the ice, and be the last one on it.
 *
 * Nobody has health. Everybody slides, so a shove travels from one to the next, and
 * a whole row can go in at once. Whoever falls in leaves a fish on the ice, and
 * whoever eats it grows. The rivals live by the same rules as the player.
 * Speeds are arena units per tick and durations are ticks, at 20 per second.
 */
import { randomFrom } from '../../src/gamespec/random';
import type {
    Contact,
    ContactEffect,
    Drop,
    GameSpec,
    Point,
    Spawn,
    Status,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 20;
/** How much of the sea the page shows, with the ice in its middle. */
export const SIZE = 22;
/** Wider than that, or its edge would hold up someone who has grown before they fall in. */
export const WORLD = 40;
export const MIDDLE: Point = { x: WORLD / 2, y: WORLD / 2 };
/** How near the middle of someone can come to a piece of open water before they fall in. */
export const REACH = 1.3;
/** How many times someone can eat and grow. */
export const MEALS = 4;
/** What one push on the ice adds to a skater's speed. */
export const THRUST = 0.075;
export const HERO_TOP = 0.4;
/** How the page flies the player's kind. */
export const pilot = {
    kind: 'hero',
    command: 'skate',
    top: HERO_TOP,
    thrust: THRUST,
};
export const LIVES = 3;
export const LEVELS = 10;

/** Places all the way round, `far` from the middle, close enough to leave no gap. */
export function around(far: number): Point[] {
    const count = Math.max(1, Math.ceil((2 * Math.PI * far) / 1.7));
    return Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * 2 * Math.PI - Math.PI / 2;
        return {
            x: MIDDLE.x + far * Math.cos(angle),
            y: MIDDLE.y + far * Math.sin(angle),
        };
    });
}
/** The sea around the ice. */
export const SEA = around(SIZE / 2 - 0.12);

type Rival = 'pup' | 'bull' | 'sly' | 'boss';
type Gift = 'star' | 'horn' | 'snow';
type Level = Readonly<{
    /** Which way from the middle each bunch of four seals waits, in turns. Down is 0.25. */
    bunches: readonly number[];
    rivals: readonly Rival[];
    gifts: readonly Gift[];
    /** Holes in the ice, as angles in turns and how far from the middle. */
    holes?: readonly (readonly [number, number])[];
    seed: number;
}>;

/** Each level brings one new thing, or puts two that are known together. */
const PLAN: readonly Level[] = [
    { bunches: [0.42, 0.75, 0.08], rivals: ['pup', 'pup'], gifts: [], seed: 1 },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['pup', 'pup', 'pup'],
        gifts: ['star'],
        seed: 2,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['bull', 'pup'],
        gifts: ['star', 'star'],
        seed: 3,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['bull', 'bull'],
        gifts: ['horn', 'star'],
        seed: 4,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['sly', 'pup'],
        gifts: ['snow', 'horn'],
        seed: 5,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['bull', 'pup'],
        gifts: ['star', 'snow'],
        holes: [[0, 0]],
        seed: 6,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['sly', 'bull'],
        gifts: ['horn', 'star'],
        seed: 7,
    },
    {
        bunches: [0.4, 0.9, 0.75],
        rivals: ['sly', 'pup', 'pup'],
        gifts: ['snow', 'horn', 'star'],
        holes: [
            [0.125, 5],
            [0.625, 5],
        ],
        seed: 8,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['sly', 'sly'],
        gifts: ['star', 'horn', 'snow'],
        seed: 9,
    },
    {
        bunches: [0.42, 0.75, 0.08],
        rivals: ['boss', 'pup'],
        gifts: ['star', 'snow', 'horn', 'star'],
        seed: 10,
    },
];

/** The ice melts from the edge, so that no round goes on for ever. */
const MELTS = [
    { from: 700, far: 9 },
    { from: 1000, far: 7.2 },
    { from: 1250, far: 5.4 },
    { from: 1450, far: 3.6 },
    { from: 1600, far: 1.8 },
    { from: 1700, far: 0 },
] as const;
/** The player shoves rivals harder than they shove back, a little less on each level. */
const strength = (level: number) => 0.2 - 0.013 * level;
export const CRACKS_FOR = 60;

function layout(level: number, seed: number): Spawn[] {
    const { bunches, rivals, gifts, holes = [] } = PLAN[level - 1];
    const random = randomFrom(seed, 'ice');
    const at = (turn: number, far: number): Point => ({
        x: MIDDLE.x + far * Math.cos(turn * 2 * Math.PI),
        y: MIDDLE.y + far * Math.sin(turn * 2 * Math.PI),
    });
    return [
        {
            kind: 'pole',
            tick: 0,
            // The view keeps what it follows a little under its middle.
            at: { x: MIDDLE.x, y: MIDDLE.y + 0.12 * SIZE },
        },
        ...SEA.map((place) => ({ kind: 'sea', tick: 0, at: place })),
        ...holes.map(([turn, far]) => ({
            kind: 'hole',
            tick: 0,
            at: at(turn, far),
        })),
        ...MELTS.flatMap(({ from, far }) =>
            around(far).map((place, i) => ({
                kind: 'crack',
                tick: from + i * 5,
                at: place,
            })),
        ),
        // Racked like pool balls, so that one good shove sends them everywhere.
        ...bunches.flatMap((turn) => {
            const middle = at(turn, 5.3);
            const lean = random.next();
            return [0, 0.25, 0.5, 0.75].map((part) => {
                const { x, y } = at(lean + part, part % 0.5 ? 1.85 : 1.08);
                return {
                    kind: 'seal',
                    tick: 0,
                    at: {
                        x: middle.x + x - MIDDLE.x,
                        y: middle.y + y - MIDDLE.y,
                    },
                };
            });
        }),
        ...rivals.map((kind, i) => ({
            kind,
            tick: 0,
            at: at(0.75 + (i - (rivals.length - 1) / 2) * 0.25, 2.4),
        })),
        ...gifts.map((kind, i) => ({
            kind,
            tick: 160 + i * 240,
            at: at(random.next(), 2.5 + 3 * random.next()),
        })),
        { kind: 'hero', tick: 0, at: at(0.25, 6.2) },
        // Back on the ice after a swim, with a bang that makes room.
        ...['second', 'third'].flatMap((state) =>
            ['hero', 'blast'].map((kind) => ({
                kind,
                state,
                tick: 16,
                at: at(0.25, 3.8),
            })),
        ),
    ];
}

const both = (
    make: (side: 'first' | 'second') => ContactEffect,
): ContactEffect[] => [make('first'), make('second')];
const solid = both((side) => ({ type: 'push', side, share: 0.5 }));
/** Trades speed. `gives` is how much of it the second side takes. */
const trade = (gives: number, keep: number): ContactEffect[] => [
    { type: 'bounce', side: 'first', share: 1 - gives, keep },
    { type: 'bounce', side: 'second', share: gives, keep },
];
/** Sends the second side off a little faster, on top of what the bump gave it. */
const pop = (first: string, second: string, speed: number): Contact => ({
    first,
    second,
    speed: { above: 0.16 },
    effects: [{ type: 'launch', side: 'second', speed, adds: true }],
});

/** Unseen. What a bump leaves for a moment, so that the page can show and sound it. */
const noise = (first: string, second: string): Contact[] => [
    {
        first,
        second,
        speed: { above: 0.16, atMost: 0.5 },
        effects: [{ type: 'spawn', side: 'second', kind: 'bump' }],
    },
    {
        first,
        second,
        speed: { above: 0.5 },
        effects: [{ type: 'spawn', side: 'second', kind: 'slam' }],
    },
];

/** Every one that falls in within this time counts for more. */
const COMBO = 34;
/** Falling in while it carries the player's mark scores, and more for each one in a row. */
const scored = (points: number): Drop[] => [
    { on: 'remove', counter: 'chain', amount: 1 },
    { on: 'remove', counter: 'score', amount: points, times: 'chain' },
    { on: 'remove', kind: 'beat' },
];

/** Whoever falls in soon after this counts for the player. */
const marked = (who: string): ContactEffect[] =>
    ['marked', ...(who === 'rival' ? ['beaten'] : [])].map((status) => ({
        type: 'apply',
        side: 'second',
        status,
    }));

const meals = Array.from({ length: MEALS }, (_, i) => i + 1);
const grown: Status[] = meals.map((n) => ({
    id: `grown${n}`,
    size: 1.13,
    tags: [`ate${n}`],
}));

const SKATER = { edge: 'bounce', friction: 0.035 } as const;

export function specFor(level: number, seed = PLAN[level - 1].seed): GameSpec {
    return {
        version: 1,
        seed,
        arena: { width: WORLD, height: WORLD },
        // `chain` is how many the player sank in a row, just now.
        counters: { score: 0, chain: 0, lives: LIVES },
        states: ['first', 'second', 'third'],
        limits: { entities: 160 },
        statuses: [
            ...grown,
            // Whoever the player shoved, and whoever that one ran into.
            {
                id: 'marked',
                duration: 60,
                tags: ['shoved'],
                drops: scored(10),
            },
            // A rival is worth this as well, but only if the player had a part in it.
            {
                id: 'beaten',
                duration: 60,
                drops: [{ on: 'remove', counter: 'score', amount: 50 }],
            },
            { id: 'giant', duration: 150, size: 1.6, tags: ['huge'] },
            {
                id: 'snowy',
                duration: 170,
                carries: [{ kind: 'snowball', count: 2 }],
            },
            {
                id: 'frosty',
                duration: 170,
                carries: [{ kind: 'iceball', count: 2 }],
            },
            // Only seen: a rival that is about to charge, and who the player is.
            { id: 'angry', duration: 6 },
            { id: 'you', duration: 50 },
        ],
        kinds: [
            // Unseen. It keeps the view on the ice.
            { id: 'pole', radius: 0.1 },
            { id: 'sea', radius: 0.1, tags: ['water'] },
            { id: 'melt', radius: REACH, tags: ['water'] },
            { id: 'hole', radius: REACH, tags: ['water'] },
            {
                id: 'crack',
                radius: REACH,
                lifetime: CRACKS_FOR,
                drops: [{ on: 'expire', kind: 'melt' }],
            },
            {
                id: 'fish',
                radius: 0.6,
                lifetime: 260,
                edge: 'bounce',
                friction: 0.025,
            },
            ...(['star', 'horn', 'snow'] as const).map((id) => ({
                id,
                radius: 0.8,
                lifetime: 300,
            })),
            {
                id: 'seal',
                radius: 1.05,
                tags: ['body'],
                edge: 'bounce',
                friction: 0.011,
                drops: [{ on: 'remove', kind: 'fish' }],
            },
            ...(
                [
                    ['pup', 1.1, ['skater', 'light']],
                    ['bull', 1.4, ['skater']],
                    ['sly', 1.25, ['skater']],
                    ['boss', 2.1, ['titan']],
                ] as const
            ).map(([id, radius, tags]) => ({
                id,
                radius,
                tags: ['body', 'rival', 'eater', ...tags],
                ...SKATER,
                drops: [{ on: 'remove', kind: 'fish' } as const],
            })),
            {
                id: 'hero',
                radius: 1.35,
                tags: ['body', 'skater', 'eater'],
                ...SKATER,
            },
            // They circle whoever has them, the player or a rival.
            ...['snowball', 'iceball'].map((id) => ({
                id,
                radius: 0.6,
                movement: [
                    { type: 'orbit', distance: 3.1, period: 26 } as const,
                ],
            })),
            { id: 'bump', radius: 0.1, lifetime: 2 },
            { id: 'slam', radius: 0.1, lifetime: 2 },
            { id: 'blast', radius: 6, lifetime: 2 },
            { id: 'roar', radius: 6, lifetime: 2 },
            // Unseen. It takes one off the chain when its time is up.
            {
                id: 'beat',
                radius: 0.1,
                lifetime: COMBO,
                drops: [{ on: 'expire', counter: 'chain', amount: -1 }],
            },
        ],
        spawns: layout(level, seed),
        contacts: [
            {
                first: 'seal',
                second: 'seal',
                effects: [...solid, ...trade(0.5, 0.95)],
            },
            // Skaters plow on through seals, which fly off.
            {
                first: 'eater',
                second: 'seal',
                effects: [...solid, ...trade(0.85, 0.8)],
            },
            {
                first: 'skater',
                second: 'skater',
                effects: [...solid, ...trade(0.5, 0.9)],
            },
            {
                first: 'titan',
                second: 'skater',
                effects: [...solid, ...trade(0.7, 0.9)],
            },
            pop('eater', 'seal', 0.16),
            pop('skater', 'skater', 0.2),
            pop('skater', 'light', 0.2),
            pop('titan', 'skater', 0.2),
            pop('hero', 'rival', strength(level)),
            ...meals.map((n) => pop(`ate${n}`, 'body', 0.07)),
            pop('huge', 'body', 0.4),
            ...noise('eater', 'seal'),
            ...noise('skater', 'skater'),
            ...noise('titan', 'skater'),
            // The mark goes from one to the next, so that a whole row counts.
            ...(['hero', 'shoved'] as const).flatMap((first) =>
                ['seal', 'rival'].map(
                    (second): Contact => ({
                        first,
                        second,
                        effects: marked(second),
                    }),
                ),
            ),
            // The first meal gives the first size, and only who has that gets the next.
            { first: 'eater', second: 'fish', effects: [eat(1)] },
            ...meals.slice(1).map((n) => ({
                first: `ate${n - 1}`,
                second: 'fish',
                effects: [eat(n)],
            })),
            {
                first: 'eater',
                second: 'fish',
                effects: [{ type: 'remove', side: 'second' }],
            },
            {
                first: 'eater',
                second: 'star',
                effects: [
                    { type: 'apply', side: 'first', status: 'giant' },
                    { type: 'remove', side: 'second' },
                ],
            },
            ...(
                [
                    ['hero', 'snowy', 'blast'],
                    ['rival', 'frosty', 'roar'],
                ] as const
            ).flatMap(([first, status, kind]): Contact[] => [
                {
                    first,
                    second: 'snow',
                    effects: [
                        { type: 'apply', side: 'first', status },
                        { type: 'remove', side: 'second' },
                    ],
                },
                {
                    first,
                    second: 'horn',
                    effects: [
                        { type: 'spawn', side: 'first', kind },
                        { type: 'remove', side: 'second' },
                    ],
                },
            ]),
            // What the player sets off spares the player, and what a rival does, the rivals.
            ...(
                [
                    ['blast', 'snowball', ['seal', 'rival'], true],
                    ['roar', 'iceball', ['seal', 'hero'], false],
                ] as const
            ).flatMap(([wave, ball, hit, marks]) =>
                hit.flatMap((second): Contact[] => {
                    const mark = marks ? marked(second) : [];
                    return [
                        {
                            first: wave,
                            second,
                            effects: [
                                { type: 'launch', side: 'second', speed: 0.62 },
                                ...mark,
                            ],
                        },
                        {
                            first: ball,
                            second,
                            effects: [
                                { type: 'launch', side: 'second', speed: 0.6 },
                                ...mark,
                            ],
                        },
                    ];
                }),
            ),
        ],
        proximity: [
            ...['seal', 'rival'].map((first) => ({
                first,
                second: 'water',
                range: REACH,
                enter: [{ type: 'remove', side: 'first' } as const],
            })),
            {
                first: 'hero',
                second: 'water',
                range: REACH,
                enter: [
                    { type: 'add', counter: 'lives', amount: -1 },
                    { type: 'remove', side: 'first' },
                ],
            },
            // It leaps back onto the ice.
            {
                first: 'fish',
                second: 'water',
                range: REACH + 0.5,
                enter: [{ type: 'launch', side: 'first', speed: 0.4 }],
            },
        ],
        commands: [
            {
                id: 'skate',
                target: 'eater',
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: THRUST,
                        adds: true,
                    },
                ],
            },
            // What a rival gives while it stares and then charges, so that everyone can see it.
            {
                id: 'charge',
                target: 'rival',
                effects: [
                    {
                        type: 'launch',
                        side: 'first',
                        speed: THRUST,
                        adds: true,
                    },
                    { type: 'apply', side: 'first', status: 'angry' },
                ],
            },
        ],
        timers: [
            ...['first', 'second', 'third'].map((state, i) => ({
                at: i ? 17 : 1,
                state,
                target: 'hero',
                effects: [
                    { type: 'apply', side: 'first', status: 'you' } as const,
                ],
            })),
        ],
        transitions: [
            { from: 'first', to: 'second', when: livesAt(LIVES - 1) },
            { from: 'second', to: 'third', when: livesAt(LIVES - 2) },
        ],
        outcomes: [
            {
                result: 'won',
                when: {
                    type: 'count',
                    of: 'rival',
                    comparison: 'at-most',
                    value: 0,
                },
            },
            { result: 'lost', when: livesAt(0) },
        ],
    };
}

function eat(n: number): ContactEffect {
    return { type: 'apply', side: 'first', status: `grown${n}` };
}

function livesAt(value: number) {
    return {
        type: 'counter',
        counter: 'lives',
        comparison: 'at-most',
        value,
    } as const;
}
