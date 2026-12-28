import type {
    Contact,
    EntityKind,
    GameSpec,
    Spawn,
} from '../../src/gamespec/spec';

/** Radius of each size. Two of one size that touch become one of the next. */
const SIZES = [0.7, 0.95, 1.25, 1.6, 2, 2.5];
const last = SIZES.length;
const half = { type: 'push', share: 0.5 } as const;

/** Newcomers of the first sizes appear at random spots. */
const ARRIVALS = [
    { size: 1, cooldown: 9, chance: 0.7 },
    { size: 2, cooldown: 20, chance: 0.5 },
    { size: 3, cooldown: 48, chance: 0.4 },
];

const drops = SIZES.map(
    (radius, index): EntityKind => ({
        id: `size${index + 1}`,
        radius,
        tags: ['solid', 'sweet'],
        // Left alone too long, it goes hard and never merges again.
        ...(index + 1 < last && {
            lifetime: 330,
            drops: [{ on: 'expire', kind: 'stone' }],
        }),
    }),
);

const merges = SIZES.slice(1).map(
    (_, index): Contact => ({
        first: `size${index + 1}`,
        second: `size${index + 1}`,
        effects: [
            { type: 'spawn', side: 'first', kind: `size${index + 2}` },
            // Big merges break stones nearby and pull sweets in, so one can
            // set off the next.
            ...(index >= 2
                ? [{ type: 'spawn', side: 'first', kind: 'gulp' } as const]
                : []),
            { type: 'add', counter: 'merges', amount: 1 },
            { type: 'remove', side: 'first' },
            { type: 'remove', side: 'second' },
        ],
    }),
);

export const huddle: GameSpec = {
    version: 1,
    seed: 1,
    arena: { width: 18, height: 26 },
    counters: { merges: 0, stones: 0, biggest: 0 },
    limits: { entities: 90 },
    kinds: [
        ...ARRIVALS.map(({ size, cooldown, chance }) => ({
            id: `door${size}`,
            radius: 0.1,
            emitter: {
                kind: `size${size}`,
                cooldown,
                chance,
                place: 'anywhere' as const,
            },
        })),
        { id: 'gulp', radius: 5, lifetime: 2 },
        ...drops,
        {
            id: 'stone',
            radius: 0.8,
            tags: ['solid'],
        },
        {
            id: 'spoon',
            radius: 1,
            movement: [{ type: 'pointer', speed: 0.6 }],
        },
    ],
    spawns: [
        ...ARRIVALS.map(
            ({ size }): Spawn => ({
                kind: `door${size}`,
                tick: 0,
                at: { x: 9, y: 13 },
            }),
        ),
        { kind: 'spoon', tick: 0, at: { x: 9, y: 21 } },
    ],
    contacts: [
        ...merges,
        {
            first: 'solid',
            second: 'solid',
            effects: [
                { ...half, side: 'first' },
                { ...half, side: 'second' },
            ],
        },
        // The spoon is never pushed back, so it can dig into the pile.
        {
            first: 'spoon',
            second: 'solid',
            effects: [{ type: 'push', side: 'second' }],
        },
        {
            first: 'gulp',
            second: 'stone',
            effects: [
                { type: 'remove', side: 'second' },
                { type: 'add', counter: 'stones', amount: 1 },
            ],
        },
        {
            first: 'gulp',
            second: 'sweet',
            effects: [
                { type: 'push', side: 'second', share: 0, distance: -0.7 },
            ],
        },
    ],
    proximity: [
        {
            first: `size${last}`,
            second: 'spoon',
            range: 60,
            enter: [{ type: 'add', counter: 'biggest', amount: 1 }],
        },
    ],
    outcomes: [
        {
            result: 'won',
            when: {
                type: 'counter',
                counter: 'biggest',
                comparison: 'at-least',
                value: 1,
            },
        },
        { result: 'lost', when: { type: 'tick', atLeast: 1080 } },
    ],
};

export const game = {
    title: 'Huddle',
    cabinet: {
        panel: '#7cc4d8',
        trim: '#142a3a',
        marquee: '#f4fbff',
        buttons: ['#e5483a', '#ffc91f'],
    },
    instructions:
        'Slide your thumb to push the white spoon. Two of the same color merge into the next size. Make the big gold one within 90 seconds. Any left too long turn to stone, and only a big merge breaks stones.',
    colors: {
        door1: '#0000',
        door2: '#0000',
        door3: '#0000',
        gulp: '#ffffff33',
        size1: '#ff7a90',
        size2: '#ff9f43',
        size3: '#7ddc6f',
        size4: '#3cc8e0',
        size5: '#a57bff',
        size6: '#ffd84a',
        stone: '#6d7788',
        spoon: '#f4f6fa',
    } as Record<string, string>,
    // A new run each time the page loads. Start over plays the same one again.
    spec: { ...huddle, seed: Date.now() % 100_000 } satisfies GameSpec,
};
