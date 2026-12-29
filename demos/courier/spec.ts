/**
 * Courier Run: look for as long as you like, then dash. Rules only.
 * `streets.ts` thinks up the streets and `route.ts` proves that each can be won.
 *
 * Speeds are arena units per tick and durations are ticks, at 30 per second.
 */
import type {
    Contact,
    ContactEffect,
    EntityKind,
    GameSpec,
    Point,
    Spawn,
    Transition,
} from '../../src/gamespec/spec';

export const TICKS_PER_SECOND = 30;
export const WIDTH = 15;
export const HEIGHT = 21;
/** Seconds from leaving the doorstep to the letterbox. */
export const SECONDS = 5;
/** Everything on a street comes round again after this long, so a plan stays good. */
export const LOOP = 4 * TICKS_PER_SECOND;
export const COURIER = { radius: 0.5, speed: 0.27 } as const;
/** How far from the middle of the doorstep the clock starts. */
export const STEP = 1.4;
export const DOOR_Y = 2.3;
export const START_Y = HEIGHT - 1.5;
/** How many things there are of each sort that a street can set in its own way. */
export const LANES = 6;
export const WHEELS = 2;
/** Tries that a run starts with, and the most it can have. */
const TRIES = 3;
const MOST_TRIES = 5;
/** How wide the arches are that hide what drives in and out. */
const ARCH = 2;

export type Ride = 'scooter' | 'car' | 'truck' | 'train';
/** One way across, with the ticks of the loop at which something drives out. */
export type Lane = Readonly<{
    y: number;
    ride: Ride;
    /** Negative drives to the left. */
    speed: number;
    leaves: readonly number[];
}>;
/** Arms of balls that turn about a hub, or with one ball in each, carts on a roundabout. */
export type Wheel = Readonly<{
    at: Point;
    arms: number;
    /** Whether the arms are whole, or only their far ends turn. */
    whole: boolean;
    /** Ticks for a turn. Negative turns the other way. */
    period: number;
}>;
/** What a street is made of. */
export type Street = Readonly<{
    lanes: readonly Lane[];
    wheels: readonly Wheel[];
    /** A ball that rolls between two stones. `half` starts it at the other one, and `big` makes it a boulder. `quick` makes it cross twice as often. */
    rollers: readonly Readonly<{
        from: Point;
        to: Point;
        half: boolean;
        big?: boolean;
        quick?: boolean;
    }>[];
    /** Grates, and the tick of the loop at which each hisses before it blows. */
    vents: readonly Readonly<{ at: Point; hiss: number }>[];
    /** Wires, and the tick of the loop at which each sparks before it is live. */
    beams: readonly Readonly<{ at: Point; hiss: number }>[];
    hedges: readonly Point[];
    parcels: readonly Point[];
    /** Gives a try back, if it gets home. */
    heart?: Point;
    /** Where the letterbox is. */
    door: number;
    start: number;
    /** Which colors the town has. */
    district: number;
}>;

/** Half the length of each ride. */
export const LONG: Readonly<Record<Ride, number>> = {
    scooter: 0.55,
    car: 1.05,
    truck: 1.2,
    train: 1.2,
};
const laneNames = Array.from({ length: LANES }, (_, i) => `gate${i + 1}`);
const wheelNames = Array.from({ length: WHEELS }, (_, i) => `hub${i + 1}`);
const REACH = [1, 1.8, 2.6];
const ROLL = 0.6;
const BOULDER = 1.1;
/** How long a wire is. */
export const BEAM = 4.8;
const STONE = 0.45;

const add = (counter: string, amount: number) =>
    ({ type: 'add', counter, amount }) as const;
const set = (counter: string, to: number) =>
    ({ type: 'set', counter, to }) as const;
const removeFirst = { type: 'remove', side: 'first' } as const;
const removeSecond = { type: 'remove', side: 'second' } as const;
const counts = (counter: string, value: number) =>
    ({ type: 'counter', counter, comparison: 'at-least', value }) as const;

function kindsOf({ lanes, wheels }: Street): EntityKind[] {
    return [
        { id: 'step', radius: 1.2 },
        { id: 'shut', radius: 0.8, tags: ['door'] },
        { id: 'open', radius: 0.8, tags: ['door'] },
        {
            id: 'houses',
            radius: 0.05,
            box: { width: WIDTH - 0.02, height: 1.5 },
            tags: ['solid'],
        },
        {
            id: 'hedge',
            radius: 0.35,
            box: { width: 1.9, height: 0.9 },
            tags: ['solid'],
        },
        { id: 'stone', radius: STONE, tags: ['solid'] },
        { id: 'vent', radius: 0.9 },
        { id: 'parcel', radius: 0.6 },
        { id: 'heart', radius: 0.55 },
        // Every way across has a gate of its own, because each drives its own way.
        ...laneNames.map((id, i): EntityKind => {
            const lane = lanes[i];
            return {
                id,
                radius: 0.3,
                emitter: {
                    kind: lane?.ride ?? 'car',
                    cooldown: LOOP,
                    velocity: { x: lane?.speed ?? 0.1, y: 0 },
                },
            };
        }),
        {
            id: 'jet',
            radius: 0.3,
            emitter: { kind: 'hiss', cooldown: LOOP },
        },
        // A hiss does no harm. It says where the steam comes next.
        {
            id: 'hiss',
            radius: 0.8,
            lifetime: 18,
            drops: [{ on: 'expire', kind: 'steam' }],
        },
        { id: 'steam', radius: 1, lifetime: 36, tags: ['hot'] },
        {
            id: 'coil',
            radius: 0.3,
            emitter: { kind: 'spark', cooldown: LOOP },
        },
        // Sparks do no harm either. They say that the wire is about to be live.
        {
            id: 'spark',
            radius: 0.2,
            box: { width: BEAM, height: 0.4 },
            lifetime: 18,
            drops: [{ on: 'expire', kind: 'beam' }],
        },
        {
            id: 'beam',
            radius: 0.2,
            box: { width: BEAM, height: 0.4 },
            lifetime: 40,
            tags: ['hot'],
        },
        { id: 'roller', radius: ROLL, tags: ['hot'] },
        { id: 'boulder', radius: BOULDER, tags: ['hot'] },
        ...wheelNames.flatMap((id, i): EntityKind[] => {
            const { arms, whole, period } = wheels[i] ?? {
                arms: 1,
                whole: true,
                period: LOOP,
            };
            const balls = REACH.map((_, far) => `ball${i + 1}${far + 1}`);
            return [
                {
                    id,
                    radius: 0.6,
                    tags: ['solid'],
                    carries: balls
                        .slice(whole ? 0 : -1)
                        .map((kind) => ({ kind, count: arms })),
                },
                ...balls.map(
                    (ball, far): EntityKind => ({
                        id: ball,
                        radius: 0.45,
                        tags: ['hot'],
                        // Only one that its hub carries can go round it.
                        ...(whole || far === REACH.length - 1
                            ? {
                                  movement: [
                                      {
                                          type: 'orbit',
                                          distance: REACH[far],
                                          period,
                                      },
                                  ],
                              }
                            : {}),
                    }),
                ),
            ];
        }),
        ...(['scooter', 'car', 'truck', 'train'] as const).map(
            (id): EntityKind => ({
                id,
                radius: id === 'scooter' ? LONG[id] : 0.3,
                ...(id === 'scooter'
                    ? {}
                    : { box: { width: LONG[id] * 2, height: 1.15 } }),
                // By then it has long left at the other side.
                lifetime: 2 * LOOP,
                tags: ['hot'],
            }),
        ),
        {
            id: 'arch',
            radius: 0.2,
            box: { width: ARCH, height: 1.9 },
            tags: ['solid'],
        },
        {
            id: 'courier',
            radius: COURIER.radius,
            movement: [{ type: 'pointer', speed: COURIER.speed }],
        },
    ];
}

/** Everything as it is at the start of a loop, also what is halfway across. */
function placesOf(street: Street): Spawn[] {
    const { lanes, wheels, rollers, vents, beams, hedges, parcels, heart } =
        street;
    const still = (kind: string, at: Point): Spawn => ({ kind, tick: 0, at });
    /** What comes back to its place whenever the courier looks again. */
    const fresh = (kind: string, at: Point): Spawn => ({
        ...still(kind, at),
        state: 'look',
    });
    return [
        still('houses', { x: WIDTH / 2, y: 0.76 }),
        still('step', { x: street.start, y: START_Y }),
        fresh('shut', { x: street.door, y: DOOR_Y }),
        ...hedges.map((at) => still('hedge', at)),
        ...wheels.map(({ at }, i) => still(wheelNames[i], at)),
        ...lanes.flatMap(({ y, ride, speed, leaves }, i): Spawn[] => {
            const gate = speed > 0 ? LONG[ride] : WIDTH - LONG[ride];
            return [
                still('arch', { x: ARCH / 2 + 0.01, y }),
                still('arch', { x: WIDTH - ARCH / 2 - 0.01, y }),
                ...leaves.flatMap((tick) => {
                    const at = { x: gate, y };
                    const out = { kind: ride, velocity: { x: speed, y: 0 } };
                    // Those that left before the start are already on their way.
                    const before = [1, 2, 3]
                        .map((loops) => gate + speed * (LOOP * loops - tick))
                        .filter((x) => x > LONG[ride] && x < WIDTH - LONG[ride])
                        .map((x) => ({ ...out, tick: 0, at: { x, y } }));
                    return [
                        ...before,
                        // One that comes later has moved by the time it is seen.
                        { ...out, tick: tick + 1, at },
                        // From here on, one leaves by itself in every loop.
                        { kind: laneNames[i], tick, at },
                    ];
                }),
            ];
        }),
        ...rollers.flatMap(({ from, to, half, big, quick }): Spawn[] => {
            const [a, b] = half ? [to, from] : [from, to];
            const long = Math.hypot(b.x - a.x, b.y - a.y);
            const way = { x: (b.x - a.x) / long, y: (b.y - a.y) / long };
            const touch = STONE + (big ? BOULDER : ROLL);
            // It turns back half a step inside each stone, so that a loop comes out even.
            const speed = (long - 2 * touch) / (LOOP / (quick ? 4 : 2) - 1);
            const off = touch - speed / 2;
            return [
                still('stone', from),
                still('stone', to),
                {
                    kind: big ? 'boulder' : 'roller',
                    tick: 0,
                    at: { x: a.x + way.x * off, y: a.y + way.y * off },
                    velocity: { x: way.x * speed, y: way.y * speed },
                },
            ];
        }),
        ...vents.flatMap(({ at, hiss }): Spawn[] => [
            still('vent', at),
            { kind: 'hiss', tick: hiss, at },
            { kind: 'jet', tick: hiss, at },
        ]),
        ...beams.flatMap(({ at, hiss }): Spawn[] => [
            { kind: 'spark', tick: hiss, at },
            { kind: 'coil', tick: hiss, at },
        ]),
        ...parcels.map((at) => fresh('parcel', at)),
        ...(heart ? [fresh('heart', heart)] : []),
        fresh('courier', { x: street.start, y: START_Y }),
    ];
}

/** Seconds that are left when the clock starts to tick. */
export const HURRY = 1.5;
/** Ticks to see what went wrong before the next try. */
const OOPS = 24;
const running = ['look', 'dash', 'home'] as const;

export function rules(street: Street): GameSpec {
    const { parcels } = street;
    const bump: ContactEffect[] = [
        { type: 'spawn', side: 'first', kind: 'bump' },
        removeFirst,
        set('bumped', 1),
    ];
    return {
        version: 1,
        arena: { width: WIDTH, height: HEIGHT },
        counters: {
            homes: 0,
            tries: TRIES,
            time: SECONDS,
            parcels: 0,
            out: 0,
            bumped: 0,
            held: 0,
            done: 0,
            again: 0,
            // Nothing counts it. The picture of the town goes by it.
            district: street.district,
        },
        // A clock that nobody sees goes along, and ticks when little time is left.
        statuses: [{ id: 'dashing', carries: [{ kind: 'clock' }] }],
        states: ['look', 'dash', 'home', 'oops'],
        kinds: [
            ...kindsOf(street),
            { id: 'bump', radius: 0.5, lifetime: OOPS },
            {
                id: 'clock',
                radius: 0.1,
                lifetime: (SECONDS - HURRY) * TICKS_PER_SECOND,
                drops: [{ on: 'expire', kind: 'tick' }],
            },
            { id: 'tick', radius: 0.1, lifetime: 2 },
        ],
        spawns: placesOf(street),
        contacts: [
            {
                first: 'courier',
                second: 'solid',
                effects: [{ type: 'push', side: 'first' }],
            },
            { first: 'courier', second: 'hot', effects: bump },
            {
                first: 'courier',
                second: 'parcel',
                effects: [removeSecond, add('parcels', 1)],
            },
            {
                first: 'courier',
                second: 'heart',
                effects: [removeSecond, add('held', 1)],
            },
            {
                first: 'courier',
                second: 'open',
                state: 'home',
                effects: [
                    removeFirst,
                    add('homes', 1),
                    { type: 'add', counter: 'tries', amount: 1, times: 'held' },
                    set('done', 1),
                ],
            },
            ...['roller', 'boulder'].map(
                (first): Contact => ({
                    first,
                    second: 'stone',
                    // Straight back, one axis at a time. Off a round stone, a ball that is
                    // off by a hair goes farther astray with every bounce.
                    effects: [
                        { type: 'bounce', side: 'first', axis: 'x' },
                        { type: 'bounce', side: 'first', axis: 'y' },
                    ],
                }),
            ),
        ] satisfies Contact[],
        // The clock waits until the courier has left the doorstep.
        proximity: [
            {
                first: 'courier',
                second: 'step',
                range: STEP,
                leave: [
                    set('out', 1),
                    { type: 'apply', side: 'first', status: 'dashing' },
                ],
            },
        ],
        timers: [
            ...(['dash', 'home'] as const).map((state) => ({
                at: 3,
                every: 3,
                state,
                effects: [add('time', -0.1)],
            })),
            {
                at: 1,
                state: 'home',
                target: 'shut',
                effects: [{ type: 'become', side: 'first', kind: 'open' }],
            },
            // A courier who ran out of time stops where they are.
            { at: 1, state: 'oops', target: 'courier', effects: bump },
            // Everything goes back to where it was, just before the next look.
            ...['parcel', 'heart', 'door'].map((target) => ({
                at: OOPS - 1,
                state: 'oops',
                target,
                effects: [removeFirst],
            })),
            {
                at: OOPS - 1,
                state: 'oops',
                effects: [
                    add('tries', -1),
                    set('time', SECONDS),
                    set('bumped', 0),
                    set('parcels', 0),
                    set('held', 0),
                    set('out', 0),
                    set('again', 1),
                ],
            },
            { at: 1, state: 'look', effects: [set('again', 0)] },
        ],
        transitions: [
            ...running.map(
                (from): Transition => ({
                    from,
                    to: 'oops',
                    when: counts('bumped', 1),
                }),
            ),
            { from: 'look', to: 'dash', when: counts('out', 1) },
            {
                from: 'dash',
                to: 'home',
                when: counts('parcels', parcels.length),
            },
            ...(['dash', 'home'] as const).map(
                (from): Transition => ({
                    from,
                    to: 'oops',
                    when: {
                        type: 'counter',
                        counter: 'time',
                        comparison: 'at-most',
                        value: 0.05,
                    },
                }),
            ),
            { from: 'oops', to: 'look', when: counts('again', 1) },
        ],
        outcomes: [
            { result: 'won', when: counts('done', 1) },
            {
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'tries',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
    };
}

/** The rules of a street in a run that has come this far. */
export function rulesFor(
    street: Street,
    carried: Readonly<Record<string, number>>,
): GameSpec {
    const spec = rules(street);
    return {
        ...spec,
        counters: {
            ...spec.counters,
            ...carried,
            tries: Math.min(MOST_TRIES, carried.tries ?? TRIES),
        },
    };
}
