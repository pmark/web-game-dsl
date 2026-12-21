export type Point = Readonly<{ x: number; y: number }>;

export type Movement =
    | Readonly<{ type: 'pointer'; speed: number }>
    | Readonly<{ type: 'patrol'; axis: 'x' | 'y'; speed: number }>
    | Readonly<{
          type: 'flee' | 'seek';
          target: string;
          range: number;
          speed: number;
      }>;

export type EntityKind = Readonly<{
    id: string;
    radius: number;
    movement?: readonly Movement[];
    lifetime?: number;
    emitter?: Readonly<{
        kind: string;
        cooldown: number;
        aim?: Readonly<{ target: string; range: number; speed: number }>;
    }>;
}>;

export type Spawn = Readonly<{ tick: number; kind: string; at: Point }>;

export type ContactEffect =
    | Readonly<{ type: 'remove'; side: 'first' | 'second' }>
    | Readonly<{ type: 'add'; counter: string; amount: number }>;

export type Contact = Readonly<{
    first: string;
    second: string;
    effects: readonly ContactEffect[];
}>;

export type Outcome = Readonly<{
    result: 'won' | 'lost';
    when:
        | Readonly<{ type: 'tick'; atLeast: number }>
        | Readonly<{
              type: 'counter';
              counter: string;
              comparison: 'at-least' | 'at-most';
              value: number;
          }>;
}>;

export type GameSpec = Readonly<{
    version: 1;
    arena: Readonly<{ width: number; height: number }>;
    counters: Readonly<Record<string, number>>;
    kinds: readonly EntityKind[];
    spawns: readonly Spawn[];
    contacts: readonly Contact[];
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
            const { target, range, speed } = record(value, path, [
                'type',
                'target',
                'range',
                'speed',
            ]);
            return {
                type,
                target: name(target, `${path}.target`),
                range: number(range, `${path}.range`, true),
                speed: number(speed, `${path}.speed`, true),
            };
        }
        default:
            return invalid(`${path}.type`, 'pointer, patrol, flee or seek');
    }
}

/** Validates decoded data and copies the fields the simulation will use. */
export function parseGameSpec(value: unknown): GameSpec {
    const spec = record(value, 'spec', [
        'version',
        'arena',
        'counters',
        'kinds',
        'spawns',
        'contacts',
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
    const radii = new Map<string, number>();
    const kinds = list(spec.kinds, 'kinds', (value, path): EntityKind => {
        const fields = record(value, path, [
            'id',
            'radius',
            'movement',
            'lifetime',
            'emitter',
        ]);
        const id = name(fields.id, `${path}.id`);
        if (radii.has(id)) invalid(`${path}.id`, 'a unique kind name');
        const radius = number(fields.radius, `${path}.radius`, true);
        if (radius * 2 >= Math.min(width, height))
            invalid(`${path}.radius`, 'room to move in the arena');
        radii.set(id, radius);
        const movement =
            fields.movement === undefined
                ? []
                : list(fields.movement, `${path}.movement`, readMovement);
        const lifetime =
            fields.lifetime === undefined
                ? {}
                : { lifetime: tick(fields.lifetime, `${path}.lifetime`, 1) };
        const base = { id, radius, movement, ...lifetime };
        if (fields.emitter === undefined) return base;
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
        if (emitter.aim === undefined) return { ...base, emitter: shot };
        const aimPath = `${emitterPath}.aim`;
        const aim = record(emitter.aim, aimPath, ['target', 'range', 'speed']);
        return {
            ...base,
            emitter: {
                ...shot,
                aim: {
                    target: name(aim.target, `${aimPath}.target`),
                    range: number(aim.range, `${aimPath}.range`, true),
                    speed: number(aim.speed, `${aimPath}.speed`, true),
                },
            },
        };
    });

    function knownKind(value: unknown, path: string): string {
        const id = name(value, path);
        if (!radii.has(id)) invalid(path, 'a declared kind');
        return id;
    }

    function knownCounter(value: unknown, path: string): string {
        const id = name(value, path);
        if (!Object.hasOwn(counters, id)) invalid(path, 'a declared counter');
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
    });

    const spawns = list(spec.spawns, 'spawns', (value, path): Spawn => {
        const fields = record(value, path, ['kind', 'tick', 'at']);
        const kind = name(fields.kind, `${path}.kind`);
        const radius =
            radii.get(kind) ?? invalid(`${path}.kind`, 'a declared kind');
        const at = record(fields.at, `${path}.at`, ['x', 'y']);
        const x = number(at.x, `${path}.at.x`);
        const y = number(at.y, `${path}.at.y`);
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
        };
    });

    const contacts = list(spec.contacts, 'contacts', (value, path): Contact => {
        const fields = record(value, path, ['first', 'second', 'effects']);
        const effects = list(
            fields.effects,
            `${path}.effects`,
            (value, path): ContactEffect => {
                const { type } = record(value, path);
                if (type === 'remove') {
                    const { side } = record(value, path, ['type', 'side']);
                    return {
                        type,
                        side: choice(side, `${path}.side`, ['first', 'second']),
                    };
                }
                if (type === 'add') {
                    const { counter, amount } = record(value, path, [
                        'type',
                        'counter',
                        'amount',
                    ]);
                    return {
                        type,
                        counter: knownCounter(counter, `${path}.counter`),
                        amount: number(amount, `${path}.amount`),
                    };
                }
                return invalid(`${path}.type`, 'remove or add');
            },
        );
        return {
            first: knownKind(fields.first, `${path}.first`),
            second: knownKind(fields.second, `${path}.second`),
            effects,
        };
    });

    const outcomes = list(spec.outcomes, 'outcomes', (value, path): Outcome => {
        const fields = record(value, path, ['result', 'when']);
        const result = choice(fields.result, `${path}.result`, [
            'won',
            'lost',
        ] as const);
        const whenPath = `${path}.when`;
        const { type } = record(fields.when, whenPath);
        if (type === 'tick') {
            const { atLeast } = record(fields.when, whenPath, [
                'type',
                'atLeast',
            ]);
            return {
                result,
                when: {
                    type,
                    atLeast: tick(atLeast, `${whenPath}.atLeast`, 1),
                },
            };
        }
        if (type === 'counter') {
            const { counter, comparison, value } = record(
                fields.when,
                whenPath,
                ['type', 'counter', 'comparison', 'value'],
            );
            return {
                result,
                when: {
                    type,
                    counter: knownCounter(counter, `${whenPath}.counter`),
                    comparison: choice(comparison, `${whenPath}.comparison`, [
                        'at-least',
                        'at-most',
                    ]),
                    value: number(value, `${whenPath}.value`),
                },
            };
        }
        return invalid(`${whenPath}.type`, 'tick or counter');
    });

    return {
        version: 1,
        arena: { width, height },
        counters,
        kinds,
        spawns,
        contacts,
        outcomes,
    };
}
