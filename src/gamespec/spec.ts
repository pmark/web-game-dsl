export type Point = Readonly<{ x: number; y: number }>;

/** `nearest` (the default) breaks distance ties by spawn order. `first` takes the earliest-spawned eligible entity. */
export type TargetPolicy = 'nearest' | 'first';

export type Movement =
    | Readonly<{ type: 'pointer'; speed: number }>
    | Readonly<{ type: 'patrol'; axis: 'x' | 'y'; speed: number }>
    | Readonly<{
          type: 'flee' | 'seek';
          target: Selector;
          range: number;
          speed: number;
          select?: TargetPolicy;
          /** Measures `range` from the owner, to guard it instead of itself. */
          around?: 'owner';
      }>
    /** Applies while the owner is farther away than `distance`. */
    | Readonly<{ type: 'follow'; distance: number; speed: number }>
    /** Circles the owner, one turn per `period` ticks. Negative turns the other way. */
    | Readonly<{ type: 'orbit'; distance: number; period: number }>;

/**
 * Entities linked to their owner: born with it, able to `follow` or `orbit`
 * it, and removed with it.
 */
export type Carry = Readonly<{
    kind: string;
    /** How many, spaced evenly when they orbit. Defaults to 1. */
    count?: number;
    /** Ticks until a lost one is replaced. Omit it to never replace one. */
    return?: number;
}>;

/**
 * Why an entity left the world: `damage` took its last health, its `lifetime`
 * ran out, or a `remove` effect took it. The first cause in a tick wins.
 */
export type RemovalCause = 'defeat' | 'expire' | 'remove';

/** What an entity leaves behind when it leaves the world because of `on`. */
export type Drop =
    /** Spawns `kind` where the entity was. */
    | Readonly<{
          on: RemovalCause;
          kind: string;
          offset?: Point;
          velocity?: Point;
          chance?: Chance;
      }>
    /** Adds `amount` to a counter, such as a reward for a defeat. */
    | Readonly<{
          on: RemovalCause;
          counter: string;
          amount: number;
          chance?: Chance;
      }>;

/**
 * A kind's name, or a tag. A tag matches every entity whose kind lists it and
 * every entity with a status that grants it. The tag `launched` matches
 * whatever has a launch velocity now, so counting it tells when all lie still.
 */
export type Selector = string;

/**
 * How often something happens when it could, from 0 to 1. Leave it out for
 * always. The spec's `seed` decides which times, so a run can be repeated.
 *
 * @ideas loot chance, critical hits, lucky pickups, unpredictable waves
 * @example 0.25
 */
export type Chance = number;

/** Places `kind` every `cooldown` ticks, launched at a target if it has an `aim`. */
export type Emitter = Readonly<{
    kind: string;
    cooldown: number;
    /** Rolled each time it is ready. A miss waits for another `cooldown`. */
    chance?: Chance;
    /**
     * Places what it makes at a random spot along the arena's edge, or
     * `anywhere` in it, instead of where the emitter is.
     */
    place?: 'edge' | 'anywhere';
    aim?: Readonly<{
        target: Selector;
        range: number;
        speed: number;
        select?: TargetPolicy;
    }>;
}>;

export type EntityKind = Readonly<{
    id: string;
    radius: number;
    /** Traits that rules can name instead of this kind. */
    tags?: readonly string[];
    movement?: readonly Movement[];
    lifetime?: number;
    health?: number;
    emitter?: Emitter;
    drops?: readonly Drop[];
    carries?: readonly Carry[];
    /**
     * Speed that a launched one loses each tick until it lies still. Needs an
     * `edge`, so that nothing comes to rest outside the arena.
     */
    friction?: number;
    /** A launched one turns back at the arena's edge, where others fly out. */
    edge?: 'bounce';
}>;

/**
 * A condition one entity can have for a while, such as burning or chilled. It
 * can also grant abilities, which makes it a power-up.
 */
export type Status = Readonly<{
    id: string;
    /** Ticks it lasts. Applying it again restarts this. Omit it to last until cleared. */
    duration?: number;
    /** Tags the entity has while the status lasts. */
    tags?: readonly string[];
    /** Multiplies the speed of movement rules, from 0 to 10. Launch velocity is unaffected. */
    speed?: number;
    /** Takes `amount` health every `every` ticks, from entities that have health. */
    damage?: Readonly<{ amount: number; every: number }>;
    /** Statuses that this one ends when it is applied. */
    clears?: readonly string[];
    /** Placed, after the kind's own drops, when an entity leaves with this status. */
    drops?: readonly Drop[];
    /**
     * Rules tried before the kind's own, newest status first. If none applies,
     * the kind's rules do.
     */
    movement?: readonly Movement[];
    /**
     * Fires as well as the kind's emitter, on its own cooldown, which starts
     * with the status. Applying the status again doesn't restart it.
     */
    emitter?: Emitter;
    /**
     * Entities it carries as well as the kind's own. They arrive with the
     * status and are removed when it ends.
     */
    carries?: readonly Carry[];
}>;

export type Spawn = Readonly<{
    /** When it appears, counted from the start of `state` if it has one. */
    tick: number;
    kind: string;
    at: Point;
    velocity?: Point;
    /**
     * Appears only while the run is in this state, each time it begins. One
     * that is still to come when the state ends is called off.
     */
    state?: string;
    /** Starts with less than the kind's full health, such as from the last room. */
    health?: number;
}>;

export type Side = 'first' | 'second';

export type CounterEffect = Readonly<{
    type: 'add';
    counter: string;
    amount: number;
}>;

/** An effect with a `chance` rolls by itself, every time its rule applies. */
export type ContactEffect =
    | Readonly<{
          type: 'add';
          counter: string;
          amount: number;
          chance?: Chance;
      }>
    | Readonly<{ type: 'remove'; side: Side; chance?: Chance }>
    | Readonly<{
          type: 'damage' | 'heal';
          side: Side;
          amount: number;
          chance?: Chance;
      }>
    | Bounce
    | Launch
    | Readonly<{ type: 'apply'; side: Side; status: string; chance?: Chance }>
    /** Places `kind` where that side is, at the end of the tick. */
    | Readonly<{ type: 'spawn'; side: Side; kind: string; chance?: Chance }>
    /**
     * Turns that side into another kind at the end of the tick. It keeps its
     * place, statuses, owner and any damage it has taken.
     */
    | Readonly<{ type: 'become'; side: Side; kind: string; chance?: Chance }>
    | Push;

/**
 * Turns a launch velocity around where two things meet. Only things that come
 * closer bounce, so a touch that lasts doesn't turn them back again.
 *
 * @ideas pool balls, pinball, brick breakers, ricochets, air hockey, bumper cars
 * @example { type: 'bounce', side: 'second', keep: 0.8 }
 */
export type Bounce = Readonly<{
    type: 'bounce';
    side: Side;
    chance?: Chance;
    /**
     * Only flips the velocity along this axis. Omit it to bounce off the round
     * shape, at the angle where they met.
     */
    axis?: 'x' | 'y';
    /**
     * How much of the bounce this side takes, from 0 to 1. Defaults to 1,
     * which makes the other side a wall. Give both sides 0.5 and they trade
     * speed as equal balls do. More than 1 in all is scaled down. Not with an
     * `axis`.
     */
    share?: number;
    /**
     * How much of the speed at which they met is kept, from 0 to 1. Defaults
     * to 1. At 0 it stops dead against a wall. Not with an `axis`.
     */
    keep?: number;
}>;

/**
 * Sends a side off with a launch velocity of `speed`, in place of any it had.
 * In a command it goes where the order aims, as strongly as the aim is long.
 * Elsewhere it goes straight away from the other side.
 *
 * @ideas flick, slingshot, golf putt, pool cue, pinball bumper, spring, trampoline
 * @example { type: 'launch', side: 'first', speed: 2 }
 */
export type Launch = Readonly<{
    type: 'launch';
    side: Side;
    speed: number;
    chance?: Chance;
}>;

/**
 * Moves one side straight away from the other at the end of the tick, so
 * things can be solid, crowd together and be knocked back. It moves a thing
 * once and leaves its launch velocity alone.
 *
 * @ideas walls, obstacles, solid enemies, crowds, shoving, knockback, blast waves, magnets, black holes
 * @example { type: 'push', side: 'second', distance: 1.5 }
 */
export type Push = Readonly<{
    type: 'push';
    side: Side;
    chance?: Chance;
    /**
     * How much of the overlap this side gives way by, from 0 to 1. Defaults
     * to 1, which makes the other side a wall. Give both sides 0.5 to share
     * it. Less than 1 in all is softer, and more than 1 is scaled down.
     */
    share?: number;
    /**
     * Moves it this much farther, for knockback. A negative distance pulls it
     * instead, never past the other's center. Defaults to 0.
     */
    distance?: number;
}>;

export type Contact = Readonly<{
    first: Selector;
    second: Selector;
    state?: string;
    effects: readonly ContactEffect[];
}>;

export type Proximity = Readonly<{
    first: Selector;
    second: Selector;
    range: number;
    enter?: readonly ContactEffect[];
    leave?: readonly ContactEffect[];
}>;

/**
 * Something the player can order an entity to do, such as build, upgrade or
 * sell. Give one with the simulation's `order`.
 */
export type Command = Readonly<{
    id: string;
    /** What the order can be given to. */
    target: Selector;
    /** Only works in this state. */
    state?: string;
    /** Taken from a counter. The order does nothing if there isn't enough. */
    cost?: Readonly<{ counter: string; amount: number }>;
    /** Run on the target, which is side `first`. There is no other side. */
    effects: readonly ContactEffect[];
}>;

export type Timer = Readonly<{
    at: number;
    every?: number;
    effects: readonly CounterEffect[];
}>;

export type Condition =
    | Readonly<{ type: 'tick'; atLeast: number }>
    | Readonly<{
          type: 'counter';
          counter: string;
          comparison: 'at-least' | 'at-most';
          value: number;
      }>
    /**
     * Counts living entities that match `of`, and spawns still to come, so
     * `at-most` 0 means a wave is cleared and not that it hasn't begun.
     */
    | Readonly<{
          type: 'count';
          of: Selector;
          comparison: 'at-least' | 'at-most';
          value: number;
      }>;

export type Transition = Readonly<{
    from?: string;
    to: string;
    when: Condition;
}>;

export type Outcome = Readonly<{
    result: 'won' | 'lost';
    when: Condition | Readonly<{ type: 'state'; state: string }>;
}>;

/**
 * Stops combined rules from growing without end. Births past a limit are
 * skipped. Scheduled spawns are always placed.
 */
export type Limits = Readonly<{
    /** Most entities alive at once. Defaults to 1000. */
    entities?: number;
    /** Most births in a row that each came from the one before. */
    chain?: number;
}>;

export type GameSpec = Readonly<{
    version: 1;
    /**
     * Decides every `chance` and random `place`. The same seed gives the same
     * run, so change it for a new one. Defaults to 0.
     */
    seed?: number;
    arena: Readonly<{ width: number; height: number }>;
    counters: Readonly<Record<string, number>>;
    states?: readonly string[];
    limits?: Limits;
    statuses?: readonly Status[];
    kinds: readonly EntityKind[];
    spawns: readonly Spawn[];
    contacts: readonly Contact[];
    proximity?: readonly Proximity[];
    commands?: readonly Command[];
    timers?: readonly Timer[];
    transitions?: readonly Transition[];
    outcomes: readonly Outcome[];
}>;

function invalid(path: string, expected: string): never {
    throw new TypeError(`Invalid GameSpec at ${path}: expected ${expected}`);
}

function record(
    value: unknown,
    path: string,
    keys?: readonly string[],
): Record<string, unknown> {
    if (value === null || typeof value !== 'object')
        invalid(path, 'a plain object');
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null)
        invalid(path, 'a plain object');
    for (const key of Reflect.ownKeys(value)) {
        const property = Object.getOwnPropertyDescriptor(value, key);
        if (
            typeof key !== 'string' ||
            !property?.enumerable ||
            !('value' in property)
        ) {
            invalid(path, 'plain data properties');
        }
        if (keys && !keys.includes(key))
            invalid(`${path}.${key}`, 'a known field');
    }
    return Object.assign(Object.create(null), value);
}

function list<T>(
    value: unknown,
    path: string,
    read: (item: unknown, path: string) => T,
): T[] {
    if (
        !Array.isArray(value) ||
        Object.getPrototypeOf(value) !== Array.prototype
    )
        invalid(path, 'a plain array');
    if (Reflect.ownKeys(value).length !== value.length + 1)
        invalid(path, 'a dense array with only indexed entries');
    return Array.from({ length: value.length }, (_, index) => {
        const itemPath = `${path}[${index}]`;
        const entry = Object.getOwnPropertyDescriptor(value, index);
        if (!entry?.enumerable || !('value' in entry))
            invalid(itemPath, 'a plain data entry');
        return read(entry.value, itemPath);
    });
}

function optionalList<T>(
    value: unknown,
    path: string,
    read: (item: unknown, path: string) => T,
): T[] {
    return value === undefined ? [] : list(value, path, read);
}

function number(value: unknown, path: string, positive = false): number {
    if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        (positive && value <= 0)
    ) {
        invalid(
            path,
            positive ? 'a positive finite number' : 'a finite number',
        );
    }
    // Larger values could overflow during play into positions that aren't numbers.
    if (Math.abs(value) > Number.MAX_SAFE_INTEGER)
        invalid(path, 'a number within the safe integer range');
    return value;
}

function tick(value: unknown, path: string, minimum: number): number {
    if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < minimum
    ) {
        invalid(path, `an integer >= ${minimum}`);
    }
    return value;
}

function name(value: unknown, path: string): string {
    if (typeof value !== 'string' || value.trim() === '')
        invalid(path, 'a nonempty name');
    return value;
}

function choice<T extends string>(
    value: unknown,
    path: string,
    choices: readonly T[],
): T {
    return (
        choices.find((candidate) => candidate === value) ??
        invalid(path, choices.join(' or '))
    );
}

function point(value: unknown, path: string): Point {
    const { x, y } = record(value, path, ['x', 'y']);
    return { x: number(x, `${path}.x`), y: number(y, `${path}.y`) };
}

/** A signed value that sets a direction, so zero means nothing. */
function nonzero(value: unknown, path: string, expected: string): number {
    const result = number(value, path);
    if (result === 0) invalid(path, expected);
    return result;
}

/** Bounded because extreme values would overflow into positions that aren't numbers. */
function readOrbit(distance: unknown, period: unknown, path: string) {
    const orbit = {
        distance: number(distance, `${path}.distance`, true),
        period: number(period, `${path}.period`),
    };
    if (orbit.distance > 1_000_000)
        invalid(`${path}.distance`, 'at most 1000000');
    if (Math.abs(orbit.period) < 1)
        invalid(`${path}.period`, 'at least 1 tick, or at most -1');
    return orbit;
}

function selection(value: unknown, path: string) {
    return value === undefined
        ? {}
        : { select: choice(value, path, ['nearest', 'first'] as const) };
}

function readMovement(value: unknown, path: string): Movement {
    const { type } = record(value, path);
    switch (type) {
        case 'pointer': {
            const { speed } = record(value, path, ['type', 'speed']);
            return { type, speed: number(speed, `${path}.speed`, true) };
        }
        case 'patrol': {
            const { axis, speed } = record(value, path, [
                'type',
                'axis',
                'speed',
            ]);
            return {
                type,
                axis: choice(axis, `${path}.axis`, ['x', 'y']),
                speed: nonzero(speed, `${path}.speed`, 'a nonzero speed'),
            };
        }
        case 'flee':
        case 'seek': {
            const { target, range, speed, select, around } = record(
                value,
                path,
                ['type', 'target', 'range', 'speed', 'select', 'around'],
            );
            return {
                type,
                target: name(target, `${path}.target`),
                range: number(range, `${path}.range`, true),
                speed: number(speed, `${path}.speed`, true),
                ...selection(select, `${path}.select`),
                ...(around === undefined
                    ? {}
                    : {
                          around: choice(around, `${path}.around`, [
                              'owner',
                          ] as const),
                      }),
            };
        }
        case 'follow': {
            const { distance, speed } = record(value, path, [
                'type',
                'distance',
                'speed',
            ]);
            return {
                type,
                distance: number(distance, `${path}.distance`, true),
                speed: number(speed, `${path}.speed`, true),
            };
        }
        case 'orbit': {
            const { distance, period } = record(value, path, [
                'type',
                'distance',
                'period',
            ]);
            return { type, ...readOrbit(distance, period, path) };
        }
        default:
            return invalid(
                `${path}.type`,
                'pointer, patrol, flee, seek, follow or orbit',
            );
    }
}

function readChance(value: unknown, path: string): { chance?: Chance } {
    if (value === undefined) return {};
    const chance = number(value, path);
    if (chance < 0 || chance > 1) invalid(path, 'a chance from 0 to 1');
    return { chance };
}

function readDrop(value: unknown, path: string): Drop {
    const reward = Object.hasOwn(record(value, path), 'counter');
    const { on, kind, offset, velocity, counter, amount, chance } = record(
        value,
        path,
        reward
            ? ['on', 'counter', 'amount', 'chance']
            : ['on', 'kind', 'offset', 'velocity', 'chance'],
    );
    const cause = choice(on, `${path}.on`, ['defeat', 'expire', 'remove']);
    if (reward)
        return {
            on: cause,
            counter: name(counter, `${path}.counter`),
            amount: number(amount, `${path}.amount`),
            ...readChance(chance, `${path}.chance`),
        };
    return {
        on: cause,
        kind: name(kind, `${path}.kind`),
        ...(offset === undefined
            ? {}
            : { offset: point(offset, `${path}.offset`) }),
        ...(velocity === undefined
            ? {}
            : { velocity: point(velocity, `${path}.velocity`) }),
        ...readChance(chance, `${path}.chance`),
    };
}

function readCarry(value: unknown, path: string): Carry {
    const fields = record(value, path, ['kind', 'count', 'return']);
    if (typeof fields.count === 'number' && fields.count > 100)
        invalid(`${path}.count`, 'at most 100');
    return {
        kind: name(fields.kind, `${path}.kind`),
        ...(fields.count === undefined
            ? {}
            : { count: tick(fields.count, `${path}.count`, 1) }),
        ...(fields.return === undefined
            ? {}
            : { return: tick(fields.return, `${path}.return`, 1) }),
    };
}

function readEmitter(value: unknown, path: string): Emitter {
    const { kind, cooldown, chance, place, aim } = record(value, path, [
        'kind',
        'cooldown',
        'chance',
        'place',
        'aim',
    ]);
    const emitter = {
        kind: name(kind, `${path}.kind`),
        cooldown: tick(cooldown, `${path}.cooldown`, 1),
        ...readChance(chance, `${path}.chance`),
        ...(place === undefined
            ? {}
            : {
                  place: choice(place, `${path}.place`, [
                      'edge',
                      'anywhere',
                  ] as const),
              }),
    };
    if (aim === undefined) return emitter;
    const { target, range, speed, select } = record(aim, `${path}.aim`, [
        'target',
        'range',
        'speed',
        'select',
    ]);
    return {
        ...emitter,
        aim: {
            target: name(target, `${path}.aim.target`),
            range: number(range, `${path}.aim.range`, true),
            speed: number(speed, `${path}.aim.speed`, true),
            ...selection(select, `${path}.aim.select`),
        },
    };
}

/** The tag that the engine gives to whatever has a launch velocity. */
export const LAUNCHED = 'launched';

/** A name that a spec gives, which can't be one the engine uses. */
function ownName(value: unknown, path: string): string {
    if (value === LAUNCHED)
        invalid(path, 'a name other than launched, which the engine gives');
    return name(value, path);
}

function readBounce(
    fields: Record<string, unknown>,
    side: Side,
    path: string,
): Bounce {
    const part = (key: 'share' | 'keep') => {
        if (fields[key] === undefined) return {};
        if (fields.axis !== undefined)
            invalid(`${path}.${key}`, 'a bounce without an axis');
        const value = number(fields[key], `${path}.${key}`);
        if (value < 0 || value > 1) invalid(`${path}.${key}`, 'from 0 to 1');
        return { [key]: value };
    };
    return {
        type: 'bounce',
        side,
        ...(fields.axis === undefined
            ? {}
            : {
                  axis: choice(fields.axis, `${path}.axis`, [
                      'x',
                      'y',
                  ] as const),
              }),
        ...part('share'),
        ...part('keep'),
    };
}

function readPush(
    { share = 1, distance = 0 }: Record<string, unknown>,
    side: Side,
    path: string,
): Push {
    const push = {
        type: 'push',
        side,
        share: number(share, `${path}.share`),
        distance: number(distance, `${path}.distance`),
    } as const;
    if (push.share < 0 || push.share > 1)
        invalid(`${path}.share`, 'a share of the overlap from 0 to 1');
    if (Math.abs(push.distance) > 1_000_000)
        invalid(`${path}.distance`, 'at most 1000000 either way');
    if (push.share === 0 && push.distance === 0)
        invalid(path, 'a push that moves something');
    return push;
}

/** Validates decoded data and copies the fields the simulation will use. */
export function parseGameSpec(value: unknown): GameSpec {
    const spec = record(value, 'spec', [
        'version',
        'seed',
        'arena',
        'counters',
        'states',
        'limits',
        'statuses',
        'kinds',
        'spawns',
        'contacts',
        'proximity',
        'commands',
        'timers',
        'transitions',
        'outcomes',
    ]);
    if (spec.version !== 1) invalid('version', '1');
    const seed =
        spec.seed === undefined ? {} : { seed: tick(spec.seed, 'seed', 0) };
    const arena = record(spec.arena, 'arena', ['width', 'height']);
    const width = number(arena.width, 'arena.width', true);
    const height = number(arena.height, 'arena.height', true);
    const counters = Object.fromEntries(
        Object.entries(record(spec.counters, 'counters')).map(
            ([key, value]) => [
                name(key, 'counters'),
                number(value, `counters.${key}`),
            ],
        ),
    );
    const states =
        spec.states === undefined
            ? undefined
            : list(spec.states, 'states', (value, path) => name(value, path));
    if (states?.length === 0) invalid('states', 'at least one state');
    states?.forEach((state, index) => {
        if (states.indexOf(state) !== index)
            invalid(`states[${index}]`, 'a unique state name');
    });

    const limitFields =
        spec.limits === undefined
            ? undefined
            : record(spec.limits, 'limits', ['entities', 'chain']);
    const limits: Limits = {
        ...(limitFields?.entities === undefined
            ? {}
            : { entities: tick(limitFields.entities, 'limits.entities', 1) }),
        ...(limitFields?.chain === undefined
            ? {}
            : { chain: tick(limitFields.chain, 'limits.chain', 1) }),
    };

    const statusNames = new Set<string>();
    const statuses = optionalList(
        spec.statuses,
        'statuses',
        (value, path): Status => {
            const fields = record(value, path, [
                'id',
                'duration',
                'tags',
                'speed',
                'damage',
                'clears',
                'drops',
                'movement',
                'emitter',
                'carries',
            ]);
            const id = name(fields.id, `${path}.id`);
            if (statusNames.has(id))
                invalid(`${path}.id`, 'a unique status name');
            statusNames.add(id);
            const speed =
                fields.speed === undefined
                    ? 1
                    : number(fields.speed, `${path}.speed`);
            if (speed < 0 || speed > 10)
                invalid(`${path}.speed`, 'a multiplier from 0 to 10');
            const damage =
                fields.damage === undefined
                    ? undefined
                    : record(fields.damage, `${path}.damage`, [
                          'amount',
                          'every',
                      ]);
            return {
                id,
                ...(fields.duration === undefined
                    ? {}
                    : {
                          duration: tick(
                              fields.duration,
                              `${path}.duration`,
                              1,
                          ),
                      }),
                tags: optionalList(fields.tags, `${path}.tags`, ownName),
                speed,
                ...(damage && {
                    damage: {
                        amount: number(
                            damage.amount,
                            `${path}.damage.amount`,
                            true,
                        ),
                        every: tick(damage.every, `${path}.damage.every`, 1),
                    },
                }),
                clears: optionalList(fields.clears, `${path}.clears`, name),
                drops: optionalList(fields.drops, `${path}.drops`, readDrop),
                ...(fields.movement === undefined
                    ? {}
                    : {
                          movement: list(
                              fields.movement,
                              `${path}.movement`,
                              readMovement,
                          ),
                      }),
                ...(fields.emitter === undefined
                    ? {}
                    : {
                          emitter: readEmitter(
                              fields.emitter,
                              `${path}.emitter`,
                          ),
                      }),
                ...(fields.carries === undefined
                    ? {}
                    : {
                          carries: list(
                              fields.carries,
                              `${path}.carries`,
                              readCarry,
                          ),
                      }),
            };
        },
    );

    const declared = new Map<string, EntityKind>();
    const kinds = list(spec.kinds, 'kinds', (value, path): EntityKind => {
        const fields = record(value, path, [
            'id',
            'radius',
            'tags',
            'movement',
            'lifetime',
            'health',
            'emitter',
            'drops',
            'carries',
            'friction',
            'edge',
        ]);
        const id = ownName(fields.id, `${path}.id`);
        if (declared.has(id)) invalid(`${path}.id`, 'a unique kind name');
        if (fields.friction !== undefined && fields.edge === undefined)
            invalid(`${path}.edge`, 'an edge, because friction needs one');
        const radius = number(fields.radius, `${path}.radius`, true);
        if (radius * 2 >= Math.min(width, height))
            invalid(`${path}.radius`, 'room to move in the arena');
        const movement = optionalList(
            fields.movement,
            `${path}.movement`,
            readMovement,
        );
        const lifetime =
            fields.lifetime === undefined
                ? {}
                : { lifetime: tick(fields.lifetime, `${path}.lifetime`, 1) };
        const health =
            fields.health === undefined
                ? {}
                : { health: number(fields.health, `${path}.health`, true) };
        const tags = optionalList(fields.tags, `${path}.tags`, ownName);
        let kind: EntityKind = {
            id,
            radius,
            tags,
            movement,
            ...lifetime,
            ...health,
        };
        if (fields.friction !== undefined)
            kind = {
                ...kind,
                friction: number(fields.friction, `${path}.friction`, true),
            };
        if (fields.edge !== undefined)
            kind = {
                ...kind,
                edge: choice(fields.edge, `${path}.edge`, ['bounce'] as const),
            };
        if (fields.emitter !== undefined)
            kind = {
                ...kind,
                emitter: readEmitter(fields.emitter, `${path}.emitter`),
            };
        if (fields.drops !== undefined)
            kind = {
                ...kind,
                drops: list(fields.drops, `${path}.drops`, readDrop),
            };
        if (fields.carries !== undefined)
            kind = {
                ...kind,
                carries: list(fields.carries, `${path}.carries`, readCarry),
            };
        declared.set(id, kind);
        return kind;
    });

    function knownKind(value: unknown, path: string): string {
        const id = name(value, path);
        if (!declared.has(id)) invalid(path, 'a declared kind');
        return id;
    }

    const grantedTags = new Set(statuses.flatMap(({ tags }) => tags ?? []));
    function checkTags(tags: readonly string[] | undefined, path: string) {
        tags?.forEach((tag, index) => {
            if (declared.has(tag))
                invalid(`${path}[${index}]`, 'a tag that is not a kind name');
        });
    }

    /** The kinds a selector can match, now or while they have some status. */
    function selected(value: unknown, path: string): readonly EntityKind[] {
        const id = name(value, path);
        const kind = declared.get(id);
        if (kind) return [kind];
        const matches =
            grantedTags.has(id) || id === LAUNCHED
                ? kinds
                : kinds.filter(({ tags }) => tags?.includes(id));
        if (matches.length === 0) invalid(path, 'a declared kind or tag');
        return matches;
    }

    function knownSelector(value: unknown, path: string): Selector {
        selected(value, path);
        return name(value, path);
    }

    function knownStatus(value: unknown, path: string): string {
        const id = name(value, path);
        if (!statusNames.has(id)) invalid(path, 'a declared status');
        return id;
    }

    function checkDrop(drop: Drop, path: string) {
        if ('kind' in drop) knownKind(drop.kind, `${path}.kind`);
        else knownCounter(drop.counter, `${path}.counter`);
    }

    statuses.forEach((status, index) => {
        const path = `statuses[${index}]`;
        checkTags(status.tags, `${path}.tags`);
        status.clears?.forEach((id, clearIndex) =>
            knownStatus(id, `${path}.clears[${clearIndex}]`),
        );
        status.drops?.forEach((drop, dropIndex) =>
            checkDrop(drop, `${path}.drops[${dropIndex}]`),
        );
    });

    function knownCounter(value: unknown, path: string): string {
        const id = name(value, path);
        if (!Object.hasOwn(counters, id)) invalid(path, 'a declared counter');
        return id;
    }

    function knownState(value: unknown, path: string): string {
        const id = name(value, path);
        if (!states?.includes(id)) invalid(path, 'a declared state');
        return id;
    }

    const carried = new Set(
        [...kinds, ...statuses].flatMap(
            ({ carries }) => carries?.map(({ kind }) => kind) ?? [],
        ),
    );
    /** A kind that carried itself, even through others, would never finish being born. */
    const loopFree = new Set<string>();
    function checkCarries(id: string, path: string, owners: readonly string[]) {
        if (owners.includes(id))
            invalid(path, 'a kind that does not carry itself');
        if (loopFree.has(id)) return;
        for (const { kind } of declared.get(id)?.carries ?? [])
            checkCarries(kind, path, [...owners, id]);
        loopFree.add(id);
    }

    /** Checks the names in abilities, whether a kind has them or a status grants them. */
    function checkTargets(
        { movement, emitter }: Pick<EntityKind, 'movement' | 'emitter'>,
        path: string,
    ) {
        movement?.forEach((rule, index) => {
            if (rule.type === 'seek' || rule.type === 'flee')
                knownSelector(rule.target, `${path}.movement[${index}].target`);
        });
        if (!emitter) return;
        knownKind(emitter.kind, `${path}.emitter.kind`);
        if (emitter.aim)
            knownSelector(emitter.aim.target, `${path}.emitter.aim.target`);
    }

    statuses.forEach((status, index) => {
        checkTargets(status, `statuses[${index}]`);
        status.carries?.forEach(({ kind }, carryIndex) =>
            knownKind(kind, `statuses[${index}].carries[${carryIndex}].kind`),
        );
    });

    kinds.forEach((kind, index) => {
        kind.carries?.forEach((carry, carryIndex) => {
            const path = `kinds[${index}].carries[${carryIndex}].kind`;
            knownKind(carry.kind, path);
            checkCarries(carry.kind, path, [kind.id]);
        });
        checkTags(kind.tags, `kinds[${index}].tags`);
        checkTargets(kind, `kinds[${index}]`);
        kind.drops?.forEach((drop, dropIndex) => {
            const path = `kinds[${index}].drops[${dropIndex}]`;
            checkDrop(drop, path);
            if (drop.on === 'defeat' && kind.health === undefined)
                invalid(
                    `${path}.on`,
                    'a cause other than defeat without health',
                );
            if (drop.on === 'expire' && kind.lifetime === undefined)
                invalid(
                    `${path}.on`,
                    'a cause other than expire without a lifetime',
                );
        });
    });

    const spawns = list(spec.spawns, 'spawns', (value, path): Spawn => {
        const fields = record(value, path, [
            'kind',
            'tick',
            'at',
            'velocity',
            'state',
            'health',
        ]);
        const kind = name(fields.kind, `${path}.kind`);
        const { radius, health: full } =
            declared.get(kind) ?? invalid(`${path}.kind`, 'a declared kind');
        const { x, y } = point(fields.at, `${path}.at`);
        if (
            x < radius ||
            x > width - radius ||
            y < radius ||
            y > height - radius
        ) {
            invalid(`${path}.at`, 'a circle inside the arena');
        }
        const health =
            fields.health === undefined
                ? undefined
                : number(fields.health, `${path}.health`, true);
        if (health !== undefined && health > (full ?? 0))
            invalid(`${path}.health`, "at most the kind's own health");
        return {
            kind,
            tick: tick(fields.tick, `${path}.tick`, 0),
            at: { x, y },
            ...(fields.velocity === undefined
                ? {}
                : { velocity: point(fields.velocity, `${path}.velocity`) }),
            ...(fields.state === undefined
                ? {}
                : { state: knownState(fields.state, `${path}.state`) }),
            ...(health === undefined ? {} : { health }),
        };
    });

    function readCounterEffect(value: unknown, path: string): CounterEffect {
        if (record(value, path).type !== 'add') invalid(`${path}.type`, 'add');
        const { counter, amount } = record(value, path, [
            'type',
            'counter',
            'amount',
        ]);
        return {
            type: 'add',
            counter: knownCounter(counter, `${path}.counter`),
            amount: number(amount, `${path}.amount`),
        };
    }

    /** Kinds that something turns into, so they can have an owner too. */
    const becomes = new Set<string>();
    function effectsFor(first: string, second: string) {
        const read = readEffectFor(first, second);
        return (value: unknown, path: string): ContactEffect => {
            // Every effect can have a chance, so it is taken off before the rest.
            const { chance, ...effect } = record(value, path);
            return {
                ...read(effect, path),
                ...readChance(chance, `${path}.chance`),
            };
        };
    }

    function readEffectFor(first: string, second: string) {
        return (value: unknown, path: string): ContactEffect => {
            const { type } = record(value, path);
            if (type === 'add') return readCounterEffect(value, path);
            choice(type, `${path}.type`, [
                'add',
                'remove',
                'damage',
                'heal',
                'bounce',
                'launch',
                'apply',
                'spawn',
                'become',
                'push',
            ]);
            const keys = ['type', 'side'];
            if (type === 'damage' || type === 'heal') keys.push('amount');
            if (type === 'bounce') keys.push('axis', 'share', 'keep');
            if (type === 'launch') keys.push('speed');
            if (type === 'apply') keys.push('status');
            if (type === 'spawn' || type === 'become') keys.push('kind');
            if (type === 'push') keys.push('share', 'distance');
            const fields = record(value, path, keys);
            const side = choice(fields.side, `${path}.side`, [
                'first',
                'second',
            ] as const);
            switch (type) {
                case 'remove':
                    return { type, side };
                case 'damage':
                case 'heal':
                    if (
                        selected(
                            side === 'first' ? first : second,
                            `${path}.side`,
                        ).every(({ health }) => health === undefined)
                    )
                        invalid(`${path}.side`, 'a kind with health');
                    return {
                        type,
                        side,
                        amount: number(fields.amount, `${path}.amount`, true),
                    };
                case 'bounce':
                    return readBounce(fields, side, path);
                case 'launch':
                    return {
                        type,
                        side,
                        speed: number(fields.speed, `${path}.speed`, true),
                    };
                case 'apply':
                    return {
                        type,
                        side,
                        status: knownStatus(fields.status, `${path}.status`),
                    };
                case 'spawn':
                    return {
                        type,
                        side,
                        kind: knownKind(fields.kind, `${path}.kind`),
                    };
                case 'become': {
                    const kind = knownKind(fields.kind, `${path}.kind`);
                    becomes.add(kind);
                    return { type, side, kind };
                }
                case 'push':
                    return readPush(fields, side, path);
                default:
                    return invalid(
                        `${path}.type`,
                        'add, remove, damage, heal, bounce, launch, apply, spawn, become or push',
                    );
            }
        };
    }

    const contacts = list(spec.contacts, 'contacts', (value, path): Contact => {
        const fields = record(value, path, [
            'first',
            'second',
            'state',
            'effects',
        ]);
        const first = knownSelector(fields.first, `${path}.first`);
        const second = knownSelector(fields.second, `${path}.second`);
        return {
            first,
            second,
            ...(fields.state === undefined
                ? {}
                : { state: knownState(fields.state, `${path}.state`) }),
            effects: list(
                fields.effects,
                `${path}.effects`,
                effectsFor(first, second),
            ),
        };
    });

    const proximity = optionalList(
        spec.proximity,
        'proximity',
        (value, path): Proximity => {
            const fields = record(value, path, [
                'first',
                'second',
                'range',
                'enter',
                'leave',
            ]);
            const first = knownSelector(fields.first, `${path}.first`);
            const second = knownSelector(fields.second, `${path}.second`);
            const read = effectsFor(first, second);
            return {
                first,
                second,
                range: number(fields.range, `${path}.range`, true),
                enter: optionalList(fields.enter, `${path}.enter`, read),
                leave: optionalList(fields.leave, `${path}.leave`, read),
            };
        },
    );

    const commandNames = new Set<string>();
    const commands = optionalList(
        spec.commands,
        'commands',
        (value, path): Command => {
            const fields = record(value, path, [
                'id',
                'target',
                'state',
                'cost',
                'effects',
            ]);
            const id = name(fields.id, `${path}.id`);
            if (commandNames.has(id))
                invalid(`${path}.id`, 'a unique command name');
            commandNames.add(id);
            const target = knownSelector(fields.target, `${path}.target`);
            const cost =
                fields.cost === undefined
                    ? undefined
                    : record(fields.cost, `${path}.cost`, [
                          'counter',
                          'amount',
                      ]);
            const effects = list(
                fields.effects,
                `${path}.effects`,
                effectsFor(target, target),
            );
            effects.forEach((effect, index) => {
                if (effect.type === 'add') return;
                const effectPath = `${path}.effects[${index}]`;
                if (effect.side !== 'first')
                    invalid(`${effectPath}.side`, 'first, the target');
                if (effect.type === 'bounce' || effect.type === 'push')
                    invalid(`${effectPath}.type`, 'an effect on one entity');
            });
            return {
                id,
                target,
                ...(fields.state === undefined
                    ? {}
                    : { state: knownState(fields.state, `${path}.state`) }),
                ...(cost && {
                    cost: {
                        counter: knownCounter(
                            cost.counter,
                            `${path}.cost.counter`,
                        ),
                        amount: number(
                            cost.amount,
                            `${path}.cost.amount`,
                            true,
                        ),
                    },
                }),
                effects,
            };
        },
    );

    kinds.forEach(({ id, movement }, index) => {
        movement?.forEach((rule, ruleIndex) => {
            const linked =
                rule.type === 'follow' ||
                rule.type === 'orbit' ||
                ('around' in rule && rule.around !== undefined);
            const owned =
                carried.has(id) || (carried.size > 0 && becomes.has(id));
            if (linked && !owned)
                invalid(
                    `kinds[${index}].movement[${ruleIndex}]`,
                    'a rule without an owner, because no kind carries this one',
                );
        });
    });

    const timers = optionalList(spec.timers, 'timers', (value, path): Timer => {
        const fields = record(value, path, ['at', 'every', 'effects']);
        return {
            at: tick(fields.at, `${path}.at`, 1),
            ...(fields.every === undefined
                ? {}
                : { every: tick(fields.every, `${path}.every`, 1) }),
            effects: list(fields.effects, `${path}.effects`, readCounterEffect),
        };
    });

    function readCondition(
        value: unknown,
        path: string,
        allowState: boolean,
    ): Outcome['when'] {
        const { type } = record(value, path);
        if (type === 'tick') {
            const { atLeast } = record(value, path, ['type', 'atLeast']);
            return { type, atLeast: tick(atLeast, `${path}.atLeast`, 1) };
        }
        if (type === 'counter') {
            const {
                counter,
                comparison,
                value: limit,
            } = record(value, path, ['type', 'counter', 'comparison', 'value']);
            return {
                type,
                counter: knownCounter(counter, `${path}.counter`),
                comparison: choice(comparison, `${path}.comparison`, [
                    'at-least',
                    'at-most',
                ]),
                value: number(limit, `${path}.value`),
            };
        }
        if (type === 'count') {
            const fields = record(value, path, [
                'type',
                'of',
                'comparison',
                'value',
            ]);
            return {
                type,
                of: knownSelector(fields.of, `${path}.of`),
                comparison: choice(fields.comparison, `${path}.comparison`, [
                    'at-least',
                    'at-most',
                ]),
                value: tick(fields.value, `${path}.value`, 0),
            };
        }
        if (type === 'state' && allowState) {
            const { state } = record(value, path, ['type', 'state']);
            return { type, state: knownState(state, `${path}.state`) };
        }
        return invalid(
            `${path}.type`,
            allowState
                ? 'tick, counter, count or state'
                : 'tick, counter or count',
        );
    }

    const transitions = optionalList(
        spec.transitions,
        'transitions',
        (value, path): Transition => {
            const fields = record(value, path, ['from', 'to', 'when']);
            const when = readCondition(fields.when, `${path}.when`, false);
            if (when.type === 'state') return invalid(path, 'a condition');
            return {
                ...(fields.from === undefined
                    ? {}
                    : { from: knownState(fields.from, `${path}.from`) }),
                to: knownState(fields.to, `${path}.to`),
                when,
            };
        },
    );

    const outcomes = list(spec.outcomes, 'outcomes', (value, path): Outcome => {
        const fields = record(value, path, ['result', 'when']);
        return {
            result: choice(fields.result, `${path}.result`, [
                'won',
                'lost',
            ] as const),
            when: readCondition(fields.when, `${path}.when`, true),
        };
    });

    return {
        version: 1,
        ...seed,
        arena: { width, height },
        counters,
        ...(states ? { states } : {}),
        limits,
        statuses,
        kinds,
        spawns,
        contacts,
        proximity,
        commands,
        timers,
        transitions,
        outcomes,
    };
}
