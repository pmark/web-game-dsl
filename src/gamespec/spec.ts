export type Point = Readonly<{ x: number; y: number }>;

/** `nearest` (the default) breaks distance ties by spawn order. `first` takes the earliest-spawned eligible entity. */
export type TargetPolicy = 'nearest' | 'first';

export type Movement =
    | Readonly<{ type: 'pointer'; speed: number }>
    | Readonly<{ type: 'patrol'; axis: 'x' | 'y'; speed: number }>
    | Readonly<{
          type: 'flee' | 'seek';
          target: string;
          range: number;
          speed: number;
          select?: TargetPolicy;
      }>;

/**
 * Why an entity left the world: `damage` took its last health, its `lifetime`
 * ran out, or a `remove` effect took it. The first cause in a tick wins.
 */
export type RemovalCause = 'defeat' | 'expire' | 'remove';

/** Spawns `kind` where the entity left the world, when it left because of `on`. */
export type Drop = Readonly<{
    on: RemovalCause;
    kind: string;
    offset?: Point;
    velocity?: Point;
}>;

export type EntityKind = Readonly<{
    id: string;
    radius: number;
    movement?: readonly Movement[];
    lifetime?: number;
    health?: number;
    emitter?: Readonly<{
        kind: string;
        cooldown: number;
        aim?: Readonly<{
            target: string;
            range: number;
            speed: number;
            select?: TargetPolicy;
        }>;
    }>;
    drops?: readonly Drop[];
}>;

export type Spawn = Readonly<{
    tick: number;
    kind: string;
    at: Point;
    velocity?: Point;
}>;

export type Side = 'first' | 'second';

export type CounterEffect = Readonly<{
    type: 'add';
    counter: string;
    amount: number;
}>;

export type ContactEffect =
    | CounterEffect
    | Readonly<{ type: 'remove'; side: Side }>
    | Readonly<{ type: 'damage' | 'heal'; side: Side; amount: number }>
    | Readonly<{ type: 'bounce'; side: Side; axis: 'x' | 'y' }>;

export type Contact = Readonly<{
    first: string;
    second: string;
    state?: string;
    effects: readonly ContactEffect[];
}>;

export type Proximity = Readonly<{
    first: string;
    second: string;
    range: number;
    enter?: readonly ContactEffect[];
    leave?: readonly ContactEffect[];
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

export type GameSpec = Readonly<{
    version: 1;
    arena: Readonly<{ width: number; height: number }>;
    counters: Readonly<Record<string, number>>;
    states?: readonly string[];
    kinds: readonly EntityKind[];
    spawns: readonly Spawn[];
    contacts: readonly Contact[];
    proximity?: readonly Proximity[];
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
            const signedSpeed = number(speed, `${path}.speed`);
            if (signedSpeed === 0) invalid(`${path}.speed`, 'a nonzero speed');
            return {
                type,
                axis: choice(axis, `${path}.axis`, ['x', 'y']),
                speed: signedSpeed,
            };
        }
        case 'flee':
        case 'seek': {
            const { target, range, speed, select } = record(value, path, [
                'type',
                'target',
                'range',
                'speed',
                'select',
            ]);
            return {
                type,
                target: name(target, `${path}.target`),
                range: number(range, `${path}.range`, true),
                speed: number(speed, `${path}.speed`, true),
                ...selection(select, `${path}.select`),
            };
        }
        default:
            return invalid(`${path}.type`, 'pointer, patrol, flee or seek');
    }
}

function readDrop(value: unknown, path: string): Drop {
    const { on, kind, offset, velocity } = record(value, path, [
        'on',
        'kind',
        'offset',
        'velocity',
    ]);
    return {
        on: choice(on, `${path}.on`, ['defeat', 'expire', 'remove']),
        kind: name(kind, `${path}.kind`),
        ...(offset === undefined
            ? {}
            : { offset: point(offset, `${path}.offset`) }),
        ...(velocity === undefined
            ? {}
            : { velocity: point(velocity, `${path}.velocity`) }),
    };
}

/** Validates decoded data and copies the fields the simulation will use. */
export function parseGameSpec(value: unknown): GameSpec {
    const spec = record(value, 'spec', [
        'version',
        'arena',
        'counters',
        'states',
        'kinds',
        'spawns',
        'contacts',
        'proximity',
        'timers',
        'transitions',
        'outcomes',
    ]);
    if (spec.version !== 1) invalid('version', '1');
    const arena = record(spec.arena, 'arena', ['width', 'height']);
    const width = number(arena.width, 'arena.width', true);
    const height = number(arena.height, 'arena.height', true);
    if (Math.max(width, height) > Number.MAX_SAFE_INTEGER)
        invalid('arena', 'dimensions within the safe integer range');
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

    const declared = new Map<string, EntityKind>();
    const kinds = list(spec.kinds, 'kinds', (value, path): EntityKind => {
        const fields = record(value, path, [
            'id',
            'radius',
            'movement',
            'lifetime',
            'health',
            'emitter',
            'drops',
        ]);
        const id = name(fields.id, `${path}.id`);
        if (declared.has(id)) invalid(`${path}.id`, 'a unique kind name');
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
        let kind: EntityKind = { id, radius, movement, ...lifetime, ...health };
        if (fields.emitter !== undefined) {
            const emitterPath = `${path}.emitter`;
            const emitter = record(fields.emitter, emitterPath, [
                'kind',
                'cooldown',
                'aim',
            ]);
            const shot = {
                kind: name(emitter.kind, `${emitterPath}.kind`),
                cooldown: tick(emitter.cooldown, `${emitterPath}.cooldown`, 1),
            };
            if (emitter.aim === undefined) kind = { ...kind, emitter: shot };
            else {
                const aimPath = `${emitterPath}.aim`;
                const aim = record(emitter.aim, aimPath, [
                    'target',
                    'range',
                    'speed',
                    'select',
                ]);
                kind = {
                    ...kind,
                    emitter: {
                        ...shot,
                        aim: {
                            target: name(aim.target, `${aimPath}.target`),
                            range: number(aim.range, `${aimPath}.range`, true),
                            speed: number(aim.speed, `${aimPath}.speed`, true),
                            ...selection(aim.select, `${aimPath}.select`),
                        },
                    },
                };
            }
        }
        if (fields.drops !== undefined)
            kind = {
                ...kind,
                drops: list(fields.drops, `${path}.drops`, readDrop),
            };
        declared.set(id, kind);
        return kind;
    });

    function knownKind(value: unknown, path: string): string {
        const id = name(value, path);
        if (!declared.has(id)) invalid(path, 'a declared kind');
        return id;
    }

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

    kinds.forEach((kind, index) => {
        kind.movement?.forEach((rule, ruleIndex) => {
            if (rule.type === 'seek' || rule.type === 'flee') {
                knownKind(
                    rule.target,
                    `kinds[${index}].movement[${ruleIndex}].target`,
                );
            }
        });
        if (kind.emitter) {
            knownKind(kind.emitter.kind, `kinds[${index}].emitter.kind`);
            if (kind.emitter.aim)
                knownKind(
                    kind.emitter.aim.target,
                    `kinds[${index}].emitter.aim.target`,
                );
        }
        kind.drops?.forEach((drop, dropIndex) => {
            const path = `kinds[${index}].drops[${dropIndex}]`;
            knownKind(drop.kind, `${path}.kind`);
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
        const fields = record(value, path, ['kind', 'tick', 'at', 'velocity']);
        const kind = name(fields.kind, `${path}.kind`);
        const { radius } =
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
        return {
            kind,
            tick: tick(fields.tick, `${path}.tick`, 0),
            at: { x, y },
            ...(fields.velocity === undefined
                ? {}
                : { velocity: point(fields.velocity, `${path}.velocity`) }),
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

    function effectsFor(first: string, second: string) {
        return (value: unknown, path: string): ContactEffect => {
            const { type } = record(value, path);
            if (type === 'add') return readCounterEffect(value, path);
            choice(type, `${path}.type`, [
                'add',
                'remove',
                'damage',
                'heal',
                'bounce',
            ]);
            const keys = ['type', 'side'];
            if (type === 'damage' || type === 'heal') keys.push('amount');
            if (type === 'bounce') keys.push('axis');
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
                        declared.get(side === 'first' ? first : second)
                            ?.health === undefined
                    )
                        invalid(`${path}.side`, 'a kind with health');
                    return {
                        type,
                        side,
                        amount: number(fields.amount, `${path}.amount`, true),
                    };
                case 'bounce':
                    return {
                        type,
                        side,
                        axis: choice(fields.axis, `${path}.axis`, ['x', 'y']),
                    };
                default:
                    return invalid(
                        `${path}.type`,
                        'add, remove, damage, heal or bounce',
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
        const first = knownKind(fields.first, `${path}.first`);
        const second = knownKind(fields.second, `${path}.second`);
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
            const first = knownKind(fields.first, `${path}.first`);
            const second = knownKind(fields.second, `${path}.second`);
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
        if (type === 'state' && allowState) {
            const { state } = record(value, path, ['type', 'state']);
            return { type, state: knownState(state, `${path}.state`) };
        }
        return invalid(
            `${path}.type`,
            allowState ? 'tick, counter or state' : 'tick or counter',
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
        arena: { width, height },
        counters,
        ...(states ? { states } : {}),
        kinds,
        spawns,
        contacts,
        proximity,
        timers,
        transitions,
        outcomes,
    };
}
