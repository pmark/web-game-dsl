/** How every flight looks and sounds. A game adds its own on top. */
import type { GameDefinition } from '../../../scaffold/definition';
import type { BurstTable } from '../../../src/gamespec/bursts';
import {
    type Model,
    type Scene3DOptions,
    createScene3D,
} from '../../../src/gamespec/scene3d';
import type { SoundTable } from '../../../src/gamespec/sound';
import type { GameSpec } from '../../../src/gamespec/spec';
import { type SpriteTable, svgPicture } from '../../../src/gamespec/sprites';
import { models as shared } from '../models';
import type { FlightPlan } from './plan';
import { type Extra, SOFT_KEYS, TICKS, thingsOf } from './rules';

const BURSTS: BurstTable = {
    bursts: {
        hoop: {
            colors: ['#ffd23e', '#fff6e6', '#ff8fb0', '#6fd8c4'],
            count: 24,
            speed: 13,
            falls: 9,
            size: 0.55,
            seconds: 0.9,
        },
        star: {
            colors: ['#fff3b0', '#ffd23e'],
            count: 9,
            speed: 7,
            falls: 4,
            size: 0.35,
            seconds: 0.5,
        },
        pop: {
            colors: ['#c65fb0', '#ff8fb0', '#22b8a6', '#ffffff'],
            says: '+3',
            count: 26,
            speed: 12,
            falls: 16,
            size: 0.5,
            seconds: 0.8,
        },
        // The afterburners shake the camera and leave clouds that it flies through.
        rush: {
            colors: ['#fff3dc', '#ffbf3f', '#f26a3d', '#e3a3c4'],
            count: 26,
            speed: 9,
            falls: -1,
            size: 1.5,
            seconds: 1.1,
            puffs: true,
            shake: 0.5,
        },
        burner: {
            colors: ['#fff3dc', '#f0dcd8', '#e3a3c4', '#ffbf3f', '#f26a3d'],
            count: 9,
            speed: 3.5,
            falls: -0.5,
            size: 1.15,
            seconds: 0.85,
            puffs: true,
        },
        crash: {
            colors: ['#ef4d3a', '#ffbf3f', '#fff3dc', '#84508f'],
            // Few and short, so that the pieces can be seen.
            count: 22,
            speed: 15,
            falls: 2,
            size: 1.4,
            seconds: 0.7,
            puffs: true,
            shake: 1.2,
        },
        fire: {
            colors: ['#33305e', '#5d5380', '#f26a3d'],
            count: 5,
            speed: 1.6,
            falls: -7,
            size: 1.1,
            seconds: 1.4,
            puffs: true,
        },
        // Where the wheels meet the ground.
        dust: {
            colors: ['#fff3dc', '#e8d5dc'],
            count: 8,
            speed: 4,
            falls: -0.5,
            size: 0.5,
            puffs: true,
            seconds: 0.5,
        },
        won: {
            colors: ['#ffd23e', '#ff5647', '#6fd8c4', '#c65fb0', '#ffffff'],
            count: 160,
            speed: 22,
            falls: 8,
            size: 0.7,
            seconds: 2.4,
        },
    },
    cues: [
        { on: 'counter', counter: 'go', at: 'flyer', burst: 'rush' },
        { on: 'counter', counter: 'burn', at: 'flyer', burst: 'burner' },
        { on: 'state', state: 'rolling', at: 'flyer', burst: 'dust' },
        { on: 'state', state: 'crashed', at: 'flyer', burst: 'crash' },
        { on: 'counter', counter: 'fire', at: 'flyer', burst: 'fire' },
        { on: 'counter', counter: 'hoops', at: 'flyer', burst: 'hoop' },
        { on: 'counter', counter: 'balloons', at: 'flyer', burst: 'pop' },
        { on: 'remove', who: 'star', burst: 'star' },
        { on: 'won', at: 'flyer', burst: 'won' },
    ],
};

const ringPicture = (color: string, wide = 44) =>
    svgPicture(
        60,
        60,
        `<ellipse cx="30" cy="30" rx="${
            wide / 2
        }" ry="25" fill="none" stroke="#fff6e6" stroke-width="8"/><ellipse cx="30" cy="30" rx="${
            wide / 2
        }" ry="25" fill="none" stroke="${color}" stroke-width="8" stroke-dasharray="14 13"/>`,
    );
const starPicture = svgPicture(
    40,
    40,
    '<path d="m20 2 5 12 13 1-10 8 4 13-12-7-12 7 4-13L2 15l13-1Z" fill="#ffd23e" stroke="#b5761a" stroke-width="2" stroke-linejoin="round"/>',
);
const balloonPicture = svgPicture(
    40,
    60,
    '<path d="M20 38v20" stroke="#fff6e6" stroke-width="2"/><ellipse cx="20" cy="20" rx="17" ry="19" fill="#c65fb0"/><path d="m15 42 5-5 5 5Z" fill="#c65fb0"/><ellipse cx="14" cy="13" rx="4" ry="6" fill="#fff" opacity=".6"/>',
);
const PICTURES: SpriteTable['pictures'] = {
    jet: svgPicture(
        80,
        60,
        '<path d="m30 34-16 20h12l22-18Z" fill="#fff6e6" stroke="#27406e" stroke-width="2"/><path d="M8 12h10l12 14H12Z" fill="#27406e"/><path d="M8 24h44c14 0 22 6 24 9-3 5-12 8-24 8H14Z" fill="#ff5647" stroke="#27406e" stroke-width="2"/><path d="M42 24c4-8 16-7 20 1Z" fill="#7fd8ff" stroke="#27406e" stroke-width="2"/>',
    ),
    wreck: svgPicture(
        80,
        60,
        '<path d="m4 54 20-14 10 14Z" fill="#fff6e6" stroke="#27406e" stroke-width="2"/><path d="M26 54V40l8-6 6 8 8-6 4 18Z" fill="#33305e"/><path d="m56 54 2-14c10 0 16 6 18 10l-4 4Z" fill="#ff5647" stroke="#27406e" stroke-width="2"/><path d="M30 38c-4-12 6-14 6-26 8 8 14 16 8 26Z" fill="#ffbf3f"/>',
    ),
    hoop: ringPicture('#ff5647', 16),
    hoopWon: ringPicture('#ffd23e', 16),
    ground: svgPicture(
        190,
        190,
        '<path d="M0 90h190v10H0Z" fill="#4f4768"/><path d="M4 95h182" stroke="#fff3dc" stroke-width="1.6" stroke-dasharray="12 8"/>',
    ),
    sink: svgPicture(
        60,
        60,
        '<path d="M30 54 52 28H39V6H21v22H8Z" fill="#ffc93a" stroke="#143a5c" stroke-width="3" stroke-linejoin="round"/>',
    ),
    lever: svgPicture(
        60,
        60,
        '<g transform="translate(21 30) scale(.3)"><path d="M30 6 52 32H39v22H21V32H8Z" fill="#ffc93a" stroke="#143a5c" stroke-width="3" stroke-linejoin="round"/></g>',
    ),
    star: starPicture,
    balloon: balloonPicture,
};

const SOUND: SoundTable = {
    sounds: {
        hoop: [
            {
                wave: 'triangle',
                notes: [523, 659, 784, 1047],
                seconds: 0.34,
                volume: 0.3,
            },
            {
                wave: 'noise',
                notes: [900],
                slide: 3,
                seconds: 0.35,
                volume: 0.08,
            },
        ],
        star: {
            wave: 'sine',
            notes: [880, 1320],
            seconds: 0.11,
            volume: 0.18,
        },
        pop: [
            {
                wave: 'noise',
                notes: [1500],
                slide: 0.2,
                seconds: 0.08,
                volume: 0.25,
            },
            {
                wave: 'sine',
                notes: [420],
                slide: 2,
                seconds: 0.14,
                volume: 0.2,
            },
        ],
        // The engine, louder and higher as it rolls.
        go: [
            {
                wave: 'sawtooth',
                notes: [60],
                slide: 5,
                seconds: 1.5,
                volume: 0.14,
            },
            {
                wave: 'noise',
                notes: [500],
                slide: 4,
                seconds: 1.8,
                volume: 0.4,
            },
            {
                wave: 'noise',
                notes: [140],
                slide: 0.6,
                seconds: 1.1,
                volume: 0.45,
            },
        ],
        hurry: {
            wave: 'square',
            notes: [660, 520, 660],
            seconds: 0.12,
            volume: 0.07,
        },
        crash: [
            {
                wave: 'noise',
                notes: [900],
                slide: 0.12,
                seconds: 1,
                volume: 0.45,
            },
            {
                wave: 'triangle',
                notes: [130],
                slide: 0.3,
                seconds: 0.7,
                volume: 0.3,
            },
        ],
        gear: [
            {
                wave: 'square',
                notes: [150],
                slide: 1.5,
                seconds: 1.2,
                volume: 0.05,
            },
            { wave: 'noise', notes: [700], seconds: 0.09, volume: 0.2 },
        ],
        stops: {
            wave: 'sawtooth',
            notes: [190],
            slide: 0.3,
            seconds: 1.4,
            volume: 0.07,
        },
        // The wreck crackles.
        fire: {
            wave: 'noise',
            notes: [900, 2400, 1300],
            seconds: 0.22,
            volume: 0.07,
        },
        touch: {
            wave: 'noise',
            notes: [1700],
            slide: 0.6,
            seconds: 0.32,
            volume: 0.22,
        },
        lost: {
            wave: 'triangle',
            notes: [523, 440, 392],
            seconds: 0.6,
            volume: 0.22,
        },
        won: {
            wave: 'triangle',
            notes: [523, 659, 784, 1047, 784, 1047, 1319],
            seconds: 1.1,
            volume: 0.32,
        },
    },
    cues: [
        { on: 'counter', counter: 'go', sound: 'go' },
        { on: 'counter', counter: 'gear', sound: 'gear' },
        { on: 'state', state: 'rolling', sound: 'touch' },
        { on: 'counter', counter: 'hurry', sound: 'hurry' },
        { on: 'state', state: 'crashed', sound: 'crash' },
        { on: 'counter', counter: 'fire', sound: 'fire' },
        { on: 'counter', counter: 'home', sound: 'stops' },
        { on: 'counter', counter: 'hoops', sound: 'hoop' },
        { on: 'counter', counter: 'balloons', sound: 'pop' },
        { on: 'counter', counter: 'stars', sound: 'star' },
        { on: 'won', sound: 'won' },
        { on: 'lost', sound: 'lost' },
    ],
};
/** What only the rules know. */
const UNSEEN = /^(edge|floor|floorUp|lid|lidDown|settler|clock)$/;
/** The same in every view, for a device that can't draw in 3D. */
const flatLooks = (spec: GameSpec, unseen: readonly string[]) =>
    Object.fromEntries(
        spec.kinds
            .filter(({ id }) => !/^(jet|wreck)/.test(id))
            .map(({ id }) => {
                // What has gone past can't be touched, so it isn't there.
                if (
                    UNSEEN.test(id) ||
                    unseen.includes(id) ||
                    id.endsWith('Past')
                )
                    return [id, null];
                const picture = id.replace('Far', '');
                // What is still far away is small.
                const size =
                    (picture === 'star' ? 1.2 : 1.3) *
                    (/Far/.test(id) ? 0.5 : 1);
                return [id, { pictures: [picture], size }];
            }),
    );

/** What a flight looks and sounds like beyond what all of them do. */
export type Looks = Readonly<{
    models?: Readonly<Record<string, Model>>;
    /** What shows on whoever has a status. */
    statuses?: Readonly<Record<string, Model>>;
    bursts?: BurstTable;
    sound?: SoundTable;
    /** Flat pictures by the name of their kind. */
    pictures?: SpriteTable['pictures'];
    /** Kinds that no flat picture shows. */
    unseen?: readonly string[];
}>;

/** One flight of a game. */
export type Flight = Readonly<{
    plan: FlightPlan;
    /** Its rules, for a light and a goal that change with the level. */
    specFor: (level: number) => GameSpec;
    extras?: readonly Extra[];
    setting: Scene3DOptions['setting'];
    looks?: readonly Looks[];
}>;

const isFlyer = ({ tags }: GameSpec['kinds'][number]) =>
    tags?.includes('flyer') === true;
const merged = <T>(
    looks: readonly Looks[],
    pick: (one: Looks) => Readonly<Record<string, T>> | undefined,
): Record<string, T> => Object.assign({}, ...looks.map(pick));

/** How a flight looks in 3D. */
export function optionsOf({
    plan,
    specFor,
    extras,
    setting,
    looks = [],
}: Flight): Scene3DOptions {
    return {
        camera: { follows: 'jet', distance: 62, wide: 25 },
        models: { ...shared, ...merged(looks, ({ models }) => models) },
        statuses: merged(looks, ({ statuses }) => statuses),
        flight: {
            ...plan.flight,
            follows: specFor(1)
                .kinds.filter(isFlyer)
                .map(({ id }) => id),
            // It hits hard, and skids no farther than this.
            stops: { state: 'crashed', ticks: 24 },
            sights: {},
            things: thingsOf(extras),
            rolls: 'hoops',
            smoke: {
                from: [
                    [-1.2, 2.2, -0.1],
                    [-1.2, -2.2, -0.1],
                ],
                colors: [
                    '#ffffff',
                    '#ff8fb0',
                    '#ffd23e',
                    '#6fd8c4',
                    '#8fb4ff',
                    '#ffab6b',
                ],
                counter: 'hoops',
                seconds: 4.2,
                size: 0.42,
            },
        },
        bursts: {
            bursts: {
                ...BURSTS.bursts,
                ...merged(looks, ({ bursts }) => bursts?.bursts),
            },
            cues: [
                ...BURSTS.cues,
                ...looks.flatMap(({ bursts }) => bursts?.cues ?? []),
            ],
        },
        setting,
    };
}

/** Tells the page which flight the rules of a level are for. */
const WHICH = 'flight';

/**
 * Makes one game of several flights, one for each level. A page needs the same kinds and counters in
 * every level, so each flight also gets those of the others, which it never uses.
 */
export function defineFlights({
    levels,
    goal,
    extra = { label: 'Stars', counter: 'stars' },
    ...own
}: Readonly<{
    /** The flight of each level, and which of its own levels that is. */
    levels: readonly (readonly [Flight, number])[];
    /** What the counter that wins is called. */
    goal: Readonly<{ label: string; counter: string }>;
    /** What else is counted, and makes a best score. */
    extra?: Readonly<{ label: string; counter: string }>;
}> &
    Pick<GameDefinition, 'title' | 'instructions' | 'bot' | 'keeps'>) {
    const flights = [...new Set(levels.map(([flight]) => flight))];
    const looks = [...new Set(flights.flatMap(({ looks = [] }) => looks))];
    const specs = flights.map(({ specFor }) => specFor(1));
    const kinds = new Map(
        specs.flatMap(({ kinds }) => kinds.map((kind) => [kind.id, kind])),
    );
    /** The jet comes last, so that nothing in a flat picture covers it. */
    const ids = [...kinds.values()]
        .sort((a, b) => Number(isFlyer(a)) - Number(isFlyer(b)))
        .map(({ id }) => id);
    const statuses = new Map(
        specs.flatMap(({ statuses = [] }) =>
            statuses.map((status) => [status.id, status]),
        ),
    );
    const counters: GameSpec['counters'] = Object.assign(
        {},
        ...specs.map(({ counters }) =>
            Object.fromEntries(Object.keys(counters).map((name) => [name, 0])),
        ),
    );
    /** The rules of a level, from 1. */
    const specOf = (level: number): GameSpec => {
        const [flight, at] = levels[level - 1];
        const spec = flight.specFor(at);
        if (flights.length === 1) return spec;
        const mine = new Map(spec.kinds.map((kind) => [kind.id, kind]));
        return {
            ...spec,
            counters: {
                ...counters,
                ...spec.counters,
                [WHICH]: flights.indexOf(flight),
            },
            statuses: [...statuses.values()],
            kinds: ids.flatMap((id) => mine.get(id) ?? kinds.get(id) ?? []),
        };
    };
    const all = flights.map(optionsOf);
    const optionsFor = (spec: GameSpec) => all[spec.counters[WHICH] ?? 0];
    const first = specOf(1);
    const game: GameDefinition = {
        ...own,
        ticksPerSecond: TICKS,
        // A key held down lands gently. Only a thumb can slam the jet down.
        softKeys: { landing: SOFT_KEYS },
        cabinet: {
            panel: '#2f8d92',
            trim: '#33305e',
            marquee: '#ffbf3f',
            buttons: ['#ef4d3a', '#ffbf3f'],
        },
        floor: '#6d9fd6',
        scene(g, u) {
            g.fillStyle = '#ffffff70';
            for (let i = 0; i < 9; i++) {
                const [x, y] = [(i * 7.3) % 20, (i * 11.9) % 28];
                g.beginPath();
                g.ellipse(x * u, y * u, 2.4 * u, 0.8 * u, 0, 0, Math.PI * 2);
                g.fill();
            }
        },
        sprites: {
            pictures: {
                ...PICTURES,
                ...merged(looks, ({ pictures }) => pictures),
            },
            kinds: {
                ...flatLooks(
                    first,
                    looks.flatMap(({ unseen = [] }) => unseen),
                ),
                ...Object.fromEntries(
                    first.kinds.filter(isFlyer).map(({ id }) => [
                        id,
                        {
                            pictures: [id === 'wreck' ? 'wreck' : 'jet'],
                            size: 1.6,
                        },
                    ]),
                ),
            },
        },
        scene3d: (canvas, force) => createScene3D(canvas, optionsFor, force),
        tally: [
            { ...goal, goal: 'goal', color: '#ff5647' },
            { ...extra, color: '#ffd23e' },
        ],
        score: extra.counter,
        sound: {
            sounds: {
                ...SOUND.sounds,
                ...merged(looks, ({ sound }) => sound?.sounds),
            },
            cues: [
                ...SOUND.cues,
                ...looks.flatMap(({ sound }) => sound?.cues ?? []),
            ],
        },
        spec: first,
        next: (level) => (level <= levels.length ? specOf(level) : undefined),
    };
    return { optionsFor, specOf, game };
}

/** Makes a game of one flight, whose levels differ in their light and in where things are. */
export function defineFlight({
    plan,
    specFor,
    levels,
    extras,
    setting,
    looks,
    ...own
}: Flight &
    Readonly<{ levels: number }> &
    Omit<Parameters<typeof defineFlights>[0], 'levels'>) {
    const flight = { plan, specFor, extras, setting, looks };
    const { game, optionsFor } = defineFlights({
        ...own,
        levels: Array.from(
            { length: levels },
            (_, i) => [flight, i + 1] as const,
        ),
    });
    return { game, options: optionsFor(game.spec) };
}
