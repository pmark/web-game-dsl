/**
 * Moth Hour: gather all the pollen in a hedge maze at night. Spiders hunt the
 * moth, but they can't stand light. A lamp only helps inside its glow, so lead
 * them there. Rules only.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type { LevelStart, Levels } from '../../src/gamespec/arcade';
import { type MapSpec, readMap } from '../../src/gamespec/map';
import type { PilotOptions } from '../../src/gamespec/pilot';
import type {
    Contact,
    EntityKind,
    GameSpec,
    Spawn,
    Timer,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const CELL = 2;
export const LIVES = 3;
/** How far a lamp shines. */
export const GLOW = 5;
const SPEED = 0.2;

export const pilot: PilotOptions = {
    kind: 'moth',
    command: 'fly',
    top: SPEED,
    thrust: SPEED,
    lanes: { cell: CELL, walls: 'hedge' },
};

/** Without dead ends, and with a hedge or a path in the same places as the letters below. */
const MAZES = [
    [
        '#############',
        '#L.........L#',
        '#.###.#.###.#',
        '#.#...#...#.#',
        '#.#.#####.#.#',
        '#.....#.....#',
        '#.###.#.###.#',
        '#....D.D....#',
        '#.###.#.###.#',
        '#.....#.....#',
        '#####.#.#####',
        '#.....#.....#',
        '#.###.#.###.#',
        '#L..#...#..L#',
        '#.#.#.#.#.#.#',
        '#....P#.....#',
        '#############',
    ],
    [
        '#############',
        '#L....#....L#',
        '#.#.#.#.#.#.#',
        '#...#...#...#',
        '#.###.#.###.#',
        '#.....#.....#',
        '#.###.#.###.#',
        '#.#..D.D..#.#',
        '#.#.#####.#.#',
        '#.....#.....#',
        '#####.#.#####',
        '#...#.#.#...#',
        '#.#.#.#.#.#.#',
        '#L..#.#.#..L#',
        '#.#.#.#.#.#.#',
        '#....P......#',
        '#############',
    ],
    [
        '#############',
        '#L....#....L#',
        '#.#.#.#.#.#.#',
        '#...#...#...#',
        '#.###.#.###.#',
        '#...#.#.#...#',
        '#.#.#.#.#.#.#',
        '#...#D.D#...#',
        '###.#.#.#.###',
        '#.....#.....#',
        '#.#########.#',
        '#.....#.....#',
        '#.#.#.#.#.#.#',
        '#L#.......#L#',
        '#.#.#.#.#.#.#',
        '#....P#.....#',
        '#############',
    ],
];
/** The maze of a level. Three drawings, each also upside down, so that six nights differ. */
export const mazeOf = (seed: number): MapSpec => ({
    rows:
        seed % 2
            ? [...MAZES[seed % MAZES.length]].reverse()
            : MAZES[seed % MAZES.length],
    cell: CELL,
    legend: { '#': 'hedge', '.': 'pollen', L: 'lamp', D: 'web', P: 'moth' },
});

/**
 * The four spiders, in the order they come out. They follow the ghosts of
 * Ms. Pac-Man. Its maze is about twice as many tiles wide as this one is cells, and
 * the moth crosses this one in the same time, so distances are half as many
 * and times are the same.
 */
export const SPIDERS = ['hunter', 'ambusher', 'flanker', 'loner'] as const;
type SpiderName = (typeof SPIDERS)[number];

/** How fast spiders are, next to the moth. The arcade starts at 0.94, and here that takes until level 8. */
export const paceIn = (level: number) => Math.min(0.95, 0.5 + 0.06 * level);

/** Of 220 dots in the arcade, how many are eaten before the third and the fourth come out. */
const waits = (level: number) =>
    level === 1 ? [30, 90] : level === 2 ? [6, 56] : [6, 12];
/** Of 220 dots, how many are left when the hunter gets faster. */
const hurries = (level: number) =>
    Math.min(
        120,
        20 + 10 * Math.min(2, level - 1) + 10 * Math.floor(level / 6),
    );

export function rules({ level, seed, carried }: LevelStart): GameSpec {
    const { arena, spawns, at } = readMap(mazeOf(seed));
    const speed = SPEED * paceIn(level);
    const pollen = spawns.filter(({ kind }) => kind === 'pollen').length;
    /** As large a part of this maze's pollen as so many dots are of the arcade's. */
    const dots = (count: number) => Math.round((count / 220) * pollen);
    /** They wander off to the corners first, and then turn back to hunt. */
    const dusk = (level < 5 ? 7 : 5) * TICKS_PER_SECOND;
    const lanes = { type: 'prowl', speed, cell: CELL, walls: 'hedge' } as const;
    const corners = {
        topLeft: { x: 1, y: 1 },
        topRight: { x: arena.width - 1, y: 1 },
        bottomLeft: { x: 1, y: arena.height - 1 },
        bottomRight: { x: arena.width - 1, y: arena.height - 1 },
    };
    const anywhere = { ...lanes, corners: Object.values(corners) };
    const after = { ...lanes, target: 'moth' };
    const hunts: Record<SpiderName, EntityKind['movement']> = {
        // Straight for the moth.
        hunter: [after],
        // To where the moth will be.
        ambusher: [{ ...after, ahead: 2 }],
        // To the other side of the moth from the hunter.
        flanker: [{ ...after, ahead: 1, mirror: 'hunter' }, after],
        // Straight for the moth, but loses heart close by and goes to its corner.
        loner: [
            { ...after, beyond: 4 },
            { ...lanes, corners: [corners.bottomLeft] },
        ],
    };
    const spider = (
        id: SpiderName,
        movement: EntityKind['movement'],
    ): EntityKind[] => [
        {
            id,
            radius: 0.65,
            tags: [
                'spider',
                ...(id === 'hunter' || id === 'ambusher' ? ['stray'] : []),
            ],
            movement,
            drops: [{ on: 'remove', kind: `${id}Husk` }],
        },
        // What is left of an eaten one hurries home, and wakes up in the web.
        {
            id: `${id}Husk`,
            radius: 0.5,
            tags: ['walker'],
            movement: [
                {
                    type: 'seek',
                    target: 'web',
                    range: 100,
                    speed: 0.32,
                    route: true,
                },
            ],
        },
    ];
    const wakes = (id: SpiderName): Contact => ({
        first: 'web',
        second: `${id}Husk`,
        effects: [{ type: 'become', side: 'second', kind: id }],
    });
    const [third, fourth] = waits(level).map(dots);
    const eaten = (count: number) =>
        ({
            type: 'count',
            of: 'pollen',
            comparison: 'at-most',
            value: pollen - count,
        }) as const;
    /** The moth has found nothing for a while. */
    const hungry = {
        type: 'count',
        of: 'fed',
        comparison: 'at-most',
        value: 0,
    } as const;
    /** They come out of the webs one after another. */
    const comes = (kind: SpiderName, state: string): Spawn => ({
        kind,
        tick: 0,
        state,
        at: at.D[SPIDERS.indexOf(kind) % at.D.length],
    });
    const faster = (state: string, status: string): Timer => ({
        at: 1,
        every: 15,
        state,
        target: 'hunter',
        effects: [{ type: 'apply', side: 'first', status }],
    });
    return {
        version: 1,
        seed,
        arena,
        counters: { score: 0, lives: LIVES, ...carried, row: 0 },
        limits: { entities: 400 },
        states: ['first', 'second', 'third', 'fourth', 'late', 'last'],
        transitions: [
            {
                from: 'late',
                to: 'last',
                when: eaten(pollen - dots(hurries(level) / 2)),
            },
            {
                from: 'fourth',
                to: 'late',
                when: eaten(pollen - dots(hurries(level))),
            },
            {
                from: 'first',
                to: 'second',
                when: { type: 'tick', atLeast: 30 },
            },
            { from: 'second', to: 'third', when: eaten(third) },
            { from: 'second', to: 'third', when: hungry },
            { from: 'third', to: 'fourth', when: eaten(fourth) },
            { from: 'third', to: 'fourth', when: hungry },
        ],
        statuses: [
            // It brings one knock, however often it is renewed, so one bite costs
            // one life. The seconds after it are safe.
            {
                id: 'bitten',
                duration: 2 * TICKS_PER_SECOND,
                carries: [{ kind: 'knock' }],
            },
            // After a bite, a spider wanders off for a while.
            { id: 'sated', duration: 80, reverses: true, movement: [anywhere] },
            // In the light, a spider turns back and then runs about at random.
            {
                id: 'dazzled',
                duration: 6,
                tags: ['dazzled'],
                speed: 0.65,
                reverses: true,
                movement: [lanes],
            },
            {
                id: 'fed',
                duration: (level < 5 ? 4 : 3) * TICKS_PER_SECOND,
                tags: ['fed'],
            },
            // At dusk, two of them can't decide on a corner and the others go to their own.
            { id: 'straying', duration: 2, movement: [anywhere] },
            {
                id: 'east',
                duration: 2,
                movement: [{ ...lanes, corners: [corners.bottomRight] }],
            },
            {
                id: 'west',
                duration: 2,
                movement: [{ ...lanes, corners: [corners.bottomLeft] }],
            },
            // All of them turn back twice in a level, when dusk ends and later.
            { id: 'about', duration: 1, reverses: true },
            { id: 'fast', speed: 1.067 },
            { id: 'faster', speed: 1.062 },
        ],
        kinds: [
            {
                id: 'knock',
                radius: 0.1,
                lifetime: 1,
                drops: [{ on: 'expire', counter: 'lives', amount: -1 }],
            },
            { id: 'hedge', radius: CELL / 2 },
            { id: 'pollen', radius: 0.3 },
            {
                id: 'moth',
                radius: 0.6,
                edge: 'bounce',
                friction: 1,
            },
            { id: 'lamp', radius: 0.7, tags: ['post'] },
            {
                id: 'lit',
                radius: 0.7,
                tags: ['post'],
                lifetime: 9 * TICKS_PER_SECOND,
                carries: [{ kind: 'glow' }],
                drops: [{ on: 'expire', kind: 'spent' }],
            },
            { id: 'spent', radius: 0.7, tags: ['post'] },
            {
                id: 'glow',
                radius: GLOW,
                movement: [{ type: 'orbit', distance: 0.01, period: 60 }],
            },
            { id: 'web', radius: 0.8 },
            // Lies over the whole garden while it is dusk.
            {
                id: 'dusk',
                radius: 1,
                box: { width: arena.width - 0.2, height: arena.height - 0.2 },
                lifetime: dusk,
            },
            ...SPIDERS.flatMap((id) => spider(id, hunts[id])),
            { id: 'bloom', radius: 0.8, lifetime: 12 * TICKS_PER_SECOND },
        ],
        spawns: [
            ...spawns,
            {
                kind: 'dusk',
                tick: 0,
                at: { x: arena.width / 2, y: arena.height / 2 },
            },
            comes('hunter', 'first'),
            comes('ambusher', 'second'),
            comes('flanker', 'third'),
            comes('loner', 'fourth'),
            { kind: 'bloom', tick: 600, at: at.D[1] },
            { kind: 'bloom', tick: 1500, at: at.D[0] },
        ],
        commands: [
            {
                id: 'fly',
                target: 'moth',
                effects: [{ type: 'launch', side: 'first', speed: SPEED }],
            },
        ],
        contacts: [
            {
                first: 'hedge',
                second: 'walker',
                effects: [{ type: 'push', side: 'second' }],
            },
            {
                first: 'moth',
                second: 'pollen',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 10 },
                    { type: 'apply', side: 'first', status: 'fed' },
                ],
            },
            {
                first: 'moth',
                second: 'lamp',
                effects: [
                    { type: 'become', side: 'second', kind: 'lit' },
                    { type: 'set', counter: 'row', to: 0 },
                ],
            },
            {
                first: 'glow',
                second: 'spider',
                effects: [{ type: 'apply', side: 'second', status: 'dazzled' }],
            },
            // First, so that a dazzled one is gone before it could bite.
            {
                first: 'moth',
                second: 'dazzled',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'row', amount: 1 },
                    {
                        type: 'add',
                        counter: 'score',
                        amount: 200,
                        times: 'row',
                    },
                ],
            },
            {
                first: 'moth',
                second: 'spider',
                effects: [
                    { type: 'apply', side: 'first', status: 'bitten' },
                    { type: 'apply', side: 'second', status: 'sated' },
                ],
            },
            {
                first: 'moth',
                second: 'bloom',
                effects: [
                    { type: 'remove', side: 'second' },
                    { type: 'add', counter: 'score', amount: 300 },
                ],
            },
            ...SPIDERS.map(wakes),
            ...(
                [
                    ['stray', 'straying'],
                    ['flanker', 'east'],
                    ['loner', 'west'],
                ] as const
            ).map(
                ([second, status]): Contact => ({
                    first: 'dusk',
                    second,
                    effects: [{ type: 'apply', side: 'second', status }],
                }),
            ),
        ],
        timers: [
            ...[dusk, dusk + 20 * TICKS_PER_SECOND].map(
                (at): Timer => ({
                    at,
                    target: 'spider',
                    effects: [
                        { type: 'apply', side: 'first', status: 'about' },
                    ],
                }),
            ),
            ...['first', 'second', 'third'].map(
                (state): Timer => ({
                    at: 1,
                    state,
                    target: 'moth',
                    effects: [{ type: 'apply', side: 'first', status: 'fed' }],
                }),
            ),
            faster('late', 'fast'),
            faster('last', 'fast'),
            faster('last', 'faster'),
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
                    of: 'pollen',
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
        // Each night brings a life back.
        const lives = Math.min(LIVES, (carried.lives ?? LIVES) + 1);
        return rules({ ...start, carried: { ...carried, lives } });
    },
};
