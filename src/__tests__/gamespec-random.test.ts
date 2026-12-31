import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type {
    Carry,
    Condition,
    ContactEffect,
    Drop,
    Emitter,
    EntityKind,
    GameSpec,
    Movement,
    Outcome,
    Point,
    Status,
    Transition,
} from '../gamespec/spec';
import { compareWithGameSpec } from './specOptions';

/**
 * Plays small random games that mix the engine's options, and checks what must
 * hold in any game. A failure names its seed. To look into one, play
 * `randomSpec(seed)` with `randomInputs(seed)`.
 *
 * When the engine gains an option, a test here fails and names it. Add it to
 * `randomSpec`, usually as one more choice beside similar ones.
 */

const SEEDS = Array.from({ length: 100 }, (_, index) => index + 1);
const TICKS = 60;
const MOST = 40;
const SIZE = { width: 30, height: 20 };

/** Mulberry32: a small generator that gives the same numbers for a seed everywhere. */
function randomFrom(seed: number) {
    let a = seed;
    const next = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const chance = (odds: number) => next() < odds;
    const between = (low: number, high: number) => low + next() * (high - low);
    const whole = (low: number, high: number) =>
        Math.floor(between(low, high + 1));
    const pick = <T>(items: readonly T[]): T =>
        items[whole(0, items.length - 1)];
    const some = <T>(most: number, make: () => T): T[] =>
        Array.from({ length: whole(0, most) }, make);
    /** A list with one item, or none. */
    const maybe = <T>(odds: number, make: () => T): T[] =>
        chance(odds) ? [make()] : [];
    return { chance, between, whole, pick, some, maybe };
}

const kindIds = ['k0', 'k1', 'k2', 'k3', 'k4', 'k5'];
const statusIds = ['s0', 's1', 's2'];
const tags = ['t0', 't1', 't2'];
const pathIds = ['p0', 'p1'];
const commandIds = ['o0', 'o1', 'o2'];

function randomSpec(seed: number): GameSpec {
    const { chance, between, whole, pick, some, maybe } = randomFrom(seed);
    const selectors = [...kindIds, ...tags, 'launched'];
    const select = () =>
        chance(0.5)
            ? {}
            : {
                  select: pick([
                      'nearest',
                      'first',
                      'furthest-along',
                      'strongest',
                      'weakest',
                  ] as const),
              };
    const luck = () => (chance(0.4) ? { chance: 0.5 } : {});
    const loops = chance(0.25);
    const velocity = (): Point => ({ x: between(-2, 2), y: between(-2, 2) });

    const movement = (linked: boolean): Movement => {
        const speed = between(0.2, 2);
        const types = [
            'pointer',
            'patrol',
            'march',
            'prowl',
            'path',
            'chase',
            'chase',
            'link',
        ];
        // Some are refused in a world that goes round.
        const flat = ['path', 'march', 'prowl'];
        switch (pick(types.filter((type) => !(loops && flat.includes(type))))) {
            case 'pointer':
                return {
                    type: 'pointer',
                    speed,
                    ...(!loops && chance(0.4)
                        ? { route: true as const }
                        : chance(0.6) && { axis: pick(['x', 'y']) }),
                };
            case 'patrol':
                return {
                    type: 'patrol',
                    axis: pick(['x', 'y']),
                    speed: chance(0.5) ? speed : -speed,
                };
            case 'march':
                return {
                    type: 'march',
                    speed: chance(0.5) ? speed : -speed,
                    drops: between(0.5, 4),
                    ...(chance(0.5) && { turns: pick(selectors) }),
                    ...(chance(0.5) && {
                        together: pick(selectors),
                        ...(chance(0.5) && { hurry: between(1, 5) }),
                    }),
                };
            case 'prowl': {
                const hunts = chance(0.6);
                return {
                    type: 'prowl',
                    speed,
                    cell: between(1, 4),
                    walls: pick(selectors),
                    ...(hunts && {
                        target: pick(selectors),
                        ...(chance(0.5) && { ahead: whole(0, 4) }),
                        ...(chance(0.4) && { mirror: pick(selectors) }),
                        ...(chance(0.4) && { beyond: between(1, 6) }),
                    }),
                    ...(!hunts &&
                        chance(0.6) && { corners: [velocity(), velocity()] }),
                    ...(chance(0.4) && { apart: pick(selectors) }),
                };
            }
            case 'path':
                return { type: 'path', path: pick(pathIds), speed };
            case 'link':
                if (linked && chance(0.3))
                    return {
                        type: 'mount',
                        ...(chance(0.8) && { ahead: between(-3, 3) }),
                        ...(chance(0.8) && { aside: between(-3, 3) }),
                    };
                if (linked)
                    return chance(0.5)
                        ? {
                              type: 'follow',
                              distance: between(1, 4),
                              speed,
                              ...(chance(0.5) && { trail: true }),
                          }
                        : {
                              type: 'orbit',
                              distance: between(1, 5),
                              period: pick([-1, 1]) * between(4, 30),
                          };
        }
        const type = pick(['seek', 'flee'] as const);
        return {
            type,
            target: pick(selectors),
            range: between(2, 20),
            speed,
            ...select(),
            ...(linked && chance(0.3) ? { around: 'owner' } : {}),
            ...(type === 'seek' && !loops && chance(0.4)
                ? { route: true as const }
                : chance(0.4) && { axis: pick(['x', 'y'] as const) }),
            ...(type === 'seek' &&
                chance(0.15) && {
                    route: undefined,
                    axis: 'x' as const,
                    rolls: between(0.5, 3),
                }),
        };
    };
    const emitter = (): Emitter => ({
        kind: pick(kindIds),
        cooldown: whole(1, 8),
        ...luck(),
        ...(chance(0.3) && { place: pick(['edge', 'anywhere'] as const) }),
        ...(chance(0.6)
            ? {
                  aim: {
                      target: pick(selectors),
                      range: between(3, 20),
                      speed: between(0.5, 3),
                      ...select(),
                      ...(chance(0.4) && { within: between(5, 180) }),
                  },
              }
            : {
                  ...(chance(0.5) && {
                      velocity: velocity(),
                      ...(chance(0.5) && { turns: true as const }),
                  }),
                  ...(chance(0.3) && {
                      near: {
                          target: pick(selectors),
                          range: between(3, 20),
                          ...(chance(0.4) && { within: between(5, 180) }),
                      },
                  }),
              }),
    });
    const drop = (causes: readonly Drop['on'][]): Drop =>
        chance(0.2)
            ? {
                  on: pick(causes),
                  counter: 'c0',
                  amount: whole(-1, 2),
                  ...(chance(0.3) && { times: 'c0' }),
                  ...luck(),
              }
            : place(causes);
    const place = (causes: readonly Drop['on'][]): Drop => ({
        on: pick(causes),
        kind: pick(kindIds),
        ...luck(),
        ...(chance(0.5) && { offset: velocity() }),
        ...(chance(0.5) && { velocity: velocity() }),
    });
    /** Only of later kinds, so that nothing carries itself. */
    const carry = (from: number): Carry => ({
        kind: pick(kindIds.slice(from)),
        ...(chance(0.7) && { count: whole(1, 3) }),
        ...(chance(0.6) && { return: whole(1, 9) }),
    });

    const last = kindIds.length - 1;
    const plain = kindIds.map((id, index): EntityKind => {
        const mortal = chance(0.7);
        const brief = chance(0.4);
        const causes: Drop['on'][] = ['remove'];
        if (mortal) causes.push('defeat');
        if (brief) causes.push('expire');
        const radius = between(0.2, 2);
        const side = () => between(2 * radius, 4);
        return {
            id,
            radius,
            ...(chance(0.3) && { box: { width: side(), height: side() } }),
            // Each tag is on at least one kind, so every selector can match.
            tags: [
                tags[index % tags.length],
                ...(chance(0.3) ? ['extra'] : []),
            ],
            ...(mortal && { health: whole(1, 6) }),
            ...(brief && { lifetime: whole(1, 20) }),
            ...(chance(0.4) && {
                edge: 'bounce',
                ...(chance(0.5) && { friction: between(0.01, 0.5) }),
            }),
            ...(chance(0.3) && {
                gravity: { x: between(-0.1, 0.1), y: between(-0.3, 0.3) },
            }),
            ...(chance(0.3) && {
                turns: {
                    most: between(1, 180),
                    ...(chance(0.5) && {
                        backs: { within: between(1, 90), ticks: whole(1, 9) },
                    }),
                },
            }),
            ...(chance(0.4) && { emitter: emitter() }),
            drops: chance(0.5) ? some(2, () => drop(causes)) : [],
            ...(index < last && chance(0.4) && { carries: [carry(index + 1)] }),
        };
    });
    const statuses = statusIds.map(
        (id): Status => ({
            id,
            ...(chance(0.8) && { duration: whole(1, 15) }),
            ...(chance(0.3) && { reverses: true as const }),
            tags: some(2, () => pick([...tags, 'extra'])),
            ...(chance(0.5) && { speed: pick([0, 0.5, 2]) }),
            ...(chance(0.3) && { friction: pick([0.2, 5]) }),
            ...(chance(0.4) && { size: pick([0.4, 1.7]) }),
            ...(chance(0.4) && {
                damage: { amount: whole(1, 2), every: whole(1, 4) },
            }),
            clears: some(1, () => pick(statusIds)),
            drops: some(1, () => drop(['remove', 'defeat', 'expire'])),
            ...(chance(0.6) && { movement: [movement(true)] }),
            ...(chance(0.4) && { emitter: emitter() }),
            ...(chance(0.4) && { carries: [carry(0)] }),
        }),
    );
    const carried = new Set(
        [...plain, ...statuses].flatMap(
            ({ carries }) => carries?.map(({ kind }) => kind) ?? [],
        ),
    );
    const kinds = plain.map((kind) => ({
        ...kind,
        movement: some(3, () => movement(carried.has(kind.id))),
    }));

    const mortal = (selector: string) =>
        kinds.some(
            ({ id, tags, health }) =>
                health !== undefined &&
                (id === selector || tags?.includes(selector)),
        );
    /** Only half of them, because joining changes the order of entities. */
    const joins = chance(0.5);
    const effect = (first: string, second: string): ContactEffect => {
        const side = pick(['first', 'second'] as const);
        const hurts = mortal(side === 'first' ? first : second);
        const type = pick([
            'add',
            'set',
            'apply',
            'clear',
            'spawn',
            'become',
            'bounce',
            'bounce',
            'launch',
            ...(joins ? (['join', 'join'] as const) : []),
            'push',
            'swap',
            'remove',
            ...(hurts ? (['damage', 'damage', 'heal'] as const) : []),
        ] as const);
        switch (type) {
            case 'add':
                return {
                    type,
                    counter: 'c0',
                    amount: whole(-2, 3),
                    ...(chance(0.3) && { times: 'c0' }),
                };
            case 'set':
                return { type, counter: 'c0', to: whole(-2, 3) };
            case 'apply':
            case 'clear':
                return { type, side, status: pick(statusIds) };
            case 'spawn':
                return {
                    type,
                    side,
                    kind: pick(kindIds),
                    ...(chance(0.3) && { speed: between(0.2, 3) }),
                };
            case 'become':
                return { type, side, kind: pick(kindIds) };
            case 'bounce':
                return chance(0.5)
                    ? { type, side, axis: pick(['x', 'y']) }
                    : {
                          type,
                          side,
                          ...(chance(0.5) && { share: between(0, 1) }),
                          ...(chance(0.5) && { keep: between(0, 1) }),
                      };
            case 'launch':
                return chance(0.5)
                    ? { type, side, speed: between(0.5, 4) }
                    : {
                          type,
                          side,
                          speed: between(-1, 1) || 1,
                          adds: true,
                          ...pick([
                              {},
                              { around: true as const },
                              { way: { x: 1, y: between(-2, 2) } },
                          ]),
                      };
            case 'push': {
                if (chance(0.5))
                    return { type, side, ...(chance(0.5) && { share: 0.5 }) };
                const distance = between(-3, 3);
                return {
                    type,
                    side,
                    share: 0,
                    distance,
                    // Only a push away can have one.
                    ...(distance > 0 && { way: { x: distance - 1, y: 1 } }),
                };
            }
            case 'swap':
                return { type };
            case 'join':
            case 'remove':
                return { type, side };
            default:
                return { type, side, amount: whole(1, 3) };
        }
    };
    const pair = () => {
        const first = pick(selectors);
        const second = pick(selectors);
        const effects = () =>
            some(3, () => ({ ...effect(first, second), ...luck() }));
        return { first, second, effects };
    };

    const spawn = () => {
        const kind = pick(kinds);
        return {
            kind: kind.id,
            tick: chance(0.7) ? 0 : whole(1, 40),
            at: {
                x: between(2, SIZE.width - 2),
                y: between(2, SIZE.height - 2),
            },
            ...(chance(0.4) && { velocity: velocity() }),
            ...(chance(0.3) && { state: pick(['calm', 'busy']) }),
            ...(kind.health !== undefined &&
                chance(0.3) && { health: kind.health / 2 }),
        };
    };
    /** For a command or a timer, which act on one entity, with no other side. */
    const effectsOn = (target: string) =>
        some(3, () => ({ ...effect(target, target), ...luck() })).filter(
            (item) =>
                item.type === 'add' ||
                item.type === 'set' ||
                (item.type !== 'swap' &&
                    item.side === 'first' &&
                    // An order aims it instead.
                    !('way' in item) &&
                    item.type !== 'bounce' &&
                    item.type !== 'join' &&
                    item.type !== 'push'),
        );
    const command = (id: string) => {
        const target = pick(selectors);
        const other = pick(selectors);
        const pairs = chance(0.5);
        return {
            id,
            target,
            ...(pairs && { with: other }),
            ...(chance(0.3) && { state: pick(['calm', 'busy']) }),
            ...(chance(0.5) && {
                cost: { counter: 'c0', amount: whole(1, 3) },
            }),
            effects: pairs
                ? some(3, () => ({ ...effect(target, other), ...luck() }))
                      // An order aims it instead.
                      .filter(
                          (item) => item.type !== 'launch' || !('way' in item),
                      )
                : effectsOn(target),
        };
    };

    const timer = () => {
        const target = pick(selectors);
        return {
            at: whole(1, 30),
            ...(chance(0.6) && { every: whole(2, 20) }),
            ...(chance(0.4) && { state: pick(['calm', 'busy']) }),
            target,
            // Nothing aims a launch or a spawn here.
            effects: effectsOn(target).filter(
                (effect) =>
                    effect.type !== 'launch' &&
                    !('kind' in effect && 'speed' in effect),
            ),
        };
    };

    return {
        version: 1,
        seed,
        arena: loops
            ? {
                  ...SIZE,
                  loops: pick(selectors),
                  ...(chance(0.5) && { loopsY: true as const }),
              }
            : SIZE,
        counters: { c0: 0, clock: 0 },
        states: ['calm', 'busy'],
        limits: { entities: MOST, ...(chance(0.7) && { chain: whole(1, 6) }) },
        statuses,
        kinds,
        paths: pathIds.map((id) => ({
            id,
            // Corners may lie outside the arena.
            points: Array.from({ length: whole(2, 5) }, () => ({
                x: between(-5, SIZE.width + 5),
                y: between(-5, SIZE.height + 5),
            })),
        })),
        spawns: Array.from({ length: 12 }, spawn),
        commands: commandIds.map(command),
        contacts: Array.from({ length: 5 }, () => {
            const { first, second, effects } = pair();
            return {
                first,
                second,
                ...(chance(0.3) && { state: pick(['calm', 'busy']) }),
                ...(chance(0.3) && {
                    speed: pick([
                        { above: 0.5 },
                        { atMost: 1 },
                        { above: 0.2, atMost: 2 },
                    ]),
                }),
                ...(chance(0.3) && {
                    when: pick<Condition>([
                        { type: 'tick', atLeast: 20 },
                        {
                            type: 'counter',
                            counter: 'c0',
                            comparison: pick(['at-least', 'at-most']),
                            value: 2,
                        },
                        {
                            type: 'count',
                            of: 'k0',
                            comparison: pick(['at-least', 'at-most']),
                            value: 2,
                        },
                    ]),
                }),
                effects: effects(),
            };
        }),
        proximity: Array.from({ length: 2 }, () => {
            const { first, second, effects } = pair();
            return {
                first,
                second,
                range: between(1, 8),
                enter: effects(),
                leave: effects(),
            };
        }),
        timers: [
            {
                at: whole(1, 9),
                every: whole(1, 9),
                effects: [{ type: 'add', counter: 'clock', amount: 1 }],
            },
            {
                at: whole(1, 30),
                effects: [
                    {
                        type: 'add',
                        counter: 'c0',
                        amount: whole(-3, 3),
                        ...luck(),
                    },
                ],
            },
            ...Array.from({ length: 5 }, timer),
        ],
        transitions: [
            ...maybe<Transition>(0.3, () => ({
                from: 'calm',
                to: 'busy',
                when: {
                    type: 'count',
                    of: pick(selectors),
                    comparison: pick(['at-least', 'at-most']),
                    value: whole(0, 4),
                },
            })),
            { to: 'busy', when: { type: 'tick', atLeast: whole(40, 90) } },
            {
                from: 'calm',
                to: 'busy',
                when: {
                    type: 'counter',
                    counter: 'c0',
                    comparison: 'at-least',
                    value: whole(1, 6),
                },
            },
            {
                from: 'busy',
                to: 'calm',
                when: {
                    type: 'counter',
                    counter: 'c0',
                    comparison: 'at-most',
                    value: 0,
                },
            },
        ],
        outcomes: [
            ...maybe<Outcome>(0.2, () => ({
                result: 'won',
                when: {
                    type: 'count',
                    of: pick(selectors),
                    comparison: pick(['at-least', 'at-most']),
                    value: pick([0, 15]),
                },
            })),
            ...maybe<Outcome>(0.3, () => ({
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'c0',
                    comparison: 'at-least',
                    value: whole(20, 60),
                },
            })),
            ...maybe<Outcome>(0.3, () => ({
                result: 'won',
                when: { type: 'tick', atLeast: whole(20, 90) },
            })),
            ...maybe<Outcome>(0.1, () => ({
                result: 'won',
                when: { type: 'state', state: 'busy' },
            })),
            ...maybe<Outcome>(0.1, () => ({
                result: 'lost',
                when: {
                    type: 'counter',
                    counter: 'c0',
                    comparison: 'at-most',
                    value: -5,
                },
            })),
        ],
    };
}

/** What the player does before one tick. */
type Turn = Readonly<{
    pointer: Point | null | undefined;
    /** Commands, each for the entity at a place in the snapshot's list. */
    orders: readonly Readonly<{
        command: string;
        place: number;
        other: number;
        aim?: Point;
    }>[];
}>;

/** Drags that move, hold still and let go. */
function randomInputs(seed: number): Turn[] {
    const { chance, between, pick, some, whole } = randomFrom(seed + 1_000_000);
    return Array.from({ length: TICKS }, () => {
        const orders = some(2, () => ({
            command: pick(commandIds),
            place: whole(0, 20),
            other: whole(0, 20),
            ...(chance(0.6) && {
                aim: { x: between(-1.5, 1.5), y: between(-1.5, 1.5) },
            }),
        }));
        if (chance(0.5)) return { pointer: undefined, orders };
        if (chance(0.2)) return { pointer: null, orders };
        // Past the walls too, because a finger can leave the canvas.
        return { pointer: { x: between(-5, 35), y: between(-5, 25) }, orders };
    });
}

type Player = ReturnType<typeof createSimulation>;

/** The orders of a turn, for the entities that are there now. */
function ordersOf(sim: Player, { orders }: Turn) {
    const { entities } = sim.snapshot();
    return orders.map(({ command, place, other, aim }) => ({
        command,
        aim,
        // Past the end of the list, it names an entity that isn't there.
        target: entities[place]?.id ?? 0,
        with: entities[other]?.id ?? 0,
    }));
}

function take(sim: Player, turn: Turn): GameSnapshot {
    for (const order of ordersOf(sim, turn)) sim.order(order);
    return sim.step(turn.pointer);
}

function play(sim: Player, seed: number): GameSnapshot[] {
    return [
        sim.snapshot(),
        ...randomInputs(seed).map((turn) => take(sim, turn)),
    ];
}

function deepFreeze<T>(value: T): T {
    if (value && typeof value === 'object') {
        Object.freeze(value);
        for (const inner of Object.values(value)) deepFreeze(inner);
    }
    return value;
}

/** Comparing text is much faster than `toEqual` on this many snapshots. */
const text = (value: unknown) => JSON.stringify(value);

/** Names the first tick where two runs of a game differ. */
function expectSame(
    played: readonly GameSnapshot[],
    expected: readonly GameSnapshot[],
) {
    const at = expected.findIndex(
        (frame, index) => text(frame) !== text(played[index]),
    );
    if (at >= 0)
        throw new Error(
            `differs from tick ${expected[at].tick}:\n${text(
                played[at],
            )}\ninstead of\n${text(expected[at])}`,
        );
    expect(played.length).toBe(expected.length);
}

/** Runs a check on every seed, and says which one failed. */
function forEachSeed(check: (seed: number) => void) {
    for (const seed of SEEDS) {
        try {
            check(seed);
        } catch (error) {
            throw new Error(`Seed ${seed}: ${(error as Error).message}`);
        }
    }
}

/** Collects broken rules, because thousands of `expect` calls are slow. */
function problemsIn(spec: GameSpec, frames: readonly GameSnapshot[]) {
    const problems: string[] = [];
    const kinds = new Map(spec.kinds.map((kind) => [kind.id, kind]));
    const born = new Map<number, number>();
    const turned = new Map<number, string>();
    let newest = 0;
    /** Joining moves something to the end of the order. */
    const joins = text(spec).includes('"join"');
    /** When the state began. */
    let since = 0;
    frames.forEach((frame, index) => {
        const say = (problem: string) =>
            problems.push(`tick ${frame.tick}: ${problem}`);
        const ended = index > 0 && frames[index - 1].status !== 'running';
        if (ended && text(frame) !== text(frames[index - 1]))
            say('changed after the end');
        if (!ended && frame.tick !== index) say('skipped a tick');
        for (const [name, value] of Object.entries(frame.counters))
            if (!Number.isFinite(value)) say(`${name} is ${value}`);
        // Scheduled spawns are always placed, even past the limit.
        const old = since;
        if (frame.state !== frames[index - 1]?.state) since = frame.tick;
        const due = spec.spawns.filter(({ tick, state }) => {
            if (state === undefined) return tick === frame.tick;
            if (state === frames[index - 1]?.state && tick > 0)
                return tick === frame.tick - old;
            return state === frame.state && tick === frame.tick - since;
        });
        const already = Math.max(MOST, frames[index - 1]?.entities.length ?? 0);
        if (frame.entities.length > already + due.length)
            say('too many entities');

        const alive = new Set(frames[index - 1]?.entities.map(({ id }) => id));
        let before = 0;
        for (const { id, kind, at, health, statuses } of frame.entities) {
            const label = `${kind}#${id}`;
            const { health: most, lifetime } = kinds.get(kind) ?? {};
            if (id <= before && !joins) say(`${label} is out of order`);
            before = id;
            if (!alive.has(id)) {
                if (id <= newest) say(`${label} came back`);
                born.set(id, frame.tick);
            }
            // Turning into another kind starts its lifetime again.
            if (turned.get(id) !== kind) born.set(id, frame.tick);
            turned.set(id, kind);
            if (!Number.isFinite(at.x) || !Number.isFinite(at.y))
                say(`${label} is at ${at.x}, ${at.y}`);
            if ((health === undefined) !== (most === undefined))
                say(`${label} has the wrong kind of health`);
            else if (
                health !== undefined &&
                !(health > 0 && health <= (most ?? 0))
            )
                say(`${label} has ${health} of ${most} health`);
            if (statuses && new Set(statuses).size !== statuses.length)
                say(`${label} has a status twice`);
            const age = frame.tick - (born.get(id) ?? 0);
            if (lifetime !== undefined && age >= lifetime)
                say(`${label} outlived its lifetime`);
        }
        newest = Math.max(newest, before);
    });
    return problems;
}

/** Every field of a spec that takes a `Selector`, wherever it is. */
const selectorFields = [
    'apart',
    'first',
    'loops',
    'mirror',
    'of',
    'second',
    'target',
    'together',
    'turns',
    'walls',
    'with',
];

/** Points every rule at a tag that only one kind has, instead of at that kind. */
function withTagsForKinds(spec: GameSpec): GameSpec {
    const swap = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(swap);
        return kindIds.some((id) => id === value) ? `only-${value}` : value;
    };
    const swapped: GameSpec = JSON.parse(text(spec), (field, value) =>
        selectorFields.includes(field) ? swap(value) : value,
    );
    return {
        ...swapped,
        kinds: swapped.kinds.map((kind) => ({
            ...kind,
            tags: [...(kind.tags ?? []), `only-${kind.id}`],
        })),
    };
}

describe('random games', () => {
    const games = new Map<number, GameSnapshot[]>();
    const framesOf = (seed: number) => {
        const known = games.get(seed);
        if (known) return known;
        const frames = play(createSimulation(randomSpec(seed)), seed);
        games.set(seed, frames);
        return frames;
    };

    test('stay finite, within their limits, and still once they end', () => {
        forEachSeed((seed) => {
            const problems = problemsIn(randomSpec(seed), framesOf(seed));
            if (problems.length > 0)
                throw new Error(problems.slice(0, 5).join('\n'));
        });
    });

    test('replay exactly after a reset, even one partway through', () => {
        forEachSeed((seed) => {
            const sim = createSimulation(randomSpec(seed));
            for (const turn of randomInputs(seed + 1).slice(0, seed % TICKS))
                take(sim, turn);
            sim.reset();
            expectSame(play(sim, seed), framesOf(seed));
        });
    });

    test('play the same from JSON, side by side, and without touching the spec', () => {
        let obeyed = 0;
        forEachSeed((seed) => {
            const spec = deepFreeze(randomSpec(seed));
            const [one, two] = [spec, JSON.parse(text(spec))].map((data) =>
                createSimulation(data),
            );
            const frames = [[one.snapshot()], [two.snapshot()]];
            for (const turn of randomInputs(seed)) {
                // Only one is asked, because asking must not change anything.
                for (const order of ordersOf(one, turn))
                    if (one.can(order)) obeyed++;
                frames[0].push(take(one, turn));
                frames[1].push(take(two, turn));
            }
            for (const played of frames) expectSame(played, framesOf(seed));
        });
        expect(obeyed).toBeGreaterThan(20);
    });

    test('play the same when rules name a tag instead of the one kind with it', () => {
        forEachSeed((seed) => {
            const sim = createSimulation(withTagsForKinds(randomSpec(seed)));
            expectSame(play(sim, seed), framesOf(seed));
        });
    });

    test('play the same with a kind and rules that nothing ever meets', () => {
        forEachSeed((seed) => {
            const spec = randomSpec(seed);
            const sim = createSimulation({
                ...spec,
                kinds: [{ id: 'nobody', radius: 1 }, ...spec.kinds],
                contacts: [
                    {
                        first: 'nobody',
                        second: 't0',
                        effects: [{ type: 'remove', side: 'second' }],
                    },
                    ...spec.contacts,
                ],
                proximity: [
                    { first: 't0', second: 'nobody', range: 99 },
                    ...(spec.proximity ?? []),
                ],
            });
            expectSame(play(sim, seed), framesOf(seed));
        });
    });

    test('use every option the engine has', () => {
        const { unused, selectors } = compareWithGameSpec(
            SEEDS.map(randomSpec),
        );
        // Add whatever is named here to `randomSpec`.
        // The rest can't be used: timers have no second side, and only an
        // order can aim a launch or a spawn.
        expect(unused).toEqual([
            'commands[].effects[].launch.way',
            ...[
                'apply.side = second',
                'become.side = second',
                'bounce',
                'clear.side = second',
                'damage|heal.side = second',
                'join',
                'launch',
                'push',
                'remove.side = second',
                'spawn.side = second',
                'spawn.speed',
                'swap',
            ].map((option) => `timers[].effects[].${option}`),
        ]);
        // A new one goes in `selectorFields`.
        expect(selectors).toEqual(selectorFields);
        // `take` should use anything new here, as a player would.
        expect(Object.keys(createSimulation(randomSpec(1))).sort()).toEqual([
            'can',
            'order',
            'reset',
            'snapshot',
            'step',
        ]);
    });

    test('exercise what the checks above are meant to cover', () => {
        // Otherwise a dull generator could pass everything by doing nothing.
        const seen = {
            births: 0,
            leaves: 0,
            wounds: 0,
            heals: 0,
            full: 0,
            turns: 0,
        };
        const statuses = new Set<string>();
        let changes = 0;
        for (const seed of SEEDS) {
            const frames = framesOf(seed);
            frames.slice(1).forEach((frame, index) => {
                const before = new Map(
                    frames[index].entities.map((e) => [e.id, e]),
                );
                if (frame.entities.length >= MOST) seen.full++;
                if (frame.state !== frames[index].state) changes++;
                for (const {
                    id,
                    kind,
                    health,
                    statuses: has,
                } of frame.entities) {
                    for (const status of has ?? []) statuses.add(status);
                    const old = before.get(id);
                    before.delete(id);
                    if (old && old.kind !== kind) seen.turns++;
                    if (!old) seen.births++;
                    else if ((health ?? 0) < (old.health ?? 0)) seen.wounds++;
                    else if ((health ?? 0) > (old.health ?? 0)) seen.heals++;
                }
                seen.leaves += before.size;
            });
        }
        expect([...statuses].sort()).toEqual(statusIds);
        // Low floors, because any edit to the generator reshuffles every game.
        const missing = Object.entries({ ...seen, changes })
            .filter(([, count]) => count < 5)
            .map(([name]) => name);
        expect(missing).toEqual([]);
    });
});
