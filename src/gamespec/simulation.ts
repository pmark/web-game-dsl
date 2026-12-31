import { type March, marched } from './march.js';
import {
    type Prowl,
    aheadOf,
    cellAt,
    prowled,
    roomIn,
    wayOn,
} from './prowl.js';
import { randomFrom } from './random.js';
import { createRoutes } from './route.js';
import {
    type Core,
    castTo,
    coreOf,
    gapTo,
    inCone,
    joined,
    turnTo,
} from './shape.js';
import {
    type Bounce,
    type Box,
    type Carry,
    type Chance,
    type Command,
    type ContactEffect,
    type Emitter,
    type EntityKind,
    LAUNCHED,
    type Movement,
    type Outcome,
    type Point,
    type Proximity,
    type Push,
    type RemovalCause,
    type Selector,
    type Side,
    type Spawn,
    type Status,
    type TargetPolicy,
    parseGameSpec,
} from './spec.js';

type Entity = {
    id: number;
    kind: EntityKind;
    /** Its kind's, times the `size` of every status it has. */
    radius: number;
    /** Half of how far a box is wider and taller than a circle. */
    core?: Core;
    at: Point;
    /** Where this tick's straight move began, to catch what it passed over. */
    was: Point;
    /** How far that move went, and where to, before anything stopped it. */
    went: number;
    to: Point;
    health?: number;
    /** Which way each patrol rule is heading, once it has moved. */
    headings: Map<Movement, 1 | -1>;
    /** Where its own march is. It keeps it as another kind. */
    march?: March;
    /** Where it is headed in a maze. It keeps it as another kind. */
    prowl?: Prowl;
    flight?: Point;
    /**
     * The launch velocity it arrived with in this tick, after friction and gravity but
     * before the edge turned it back. What it touched on the way feels this.
     */
    arrived?: Point;
    /** Its kind's own emitter. Statuses keep their own beside it. */
    shooter?: Shooter;
    expiresAt?: number;
    /** Set once, by whatever removes the entity first in its last tick. */
    removed?: RemovalCause;
    /** How many births in a row led here. Scheduled entities start at 0. */
    generation: number;
    /** Statuses it has now, in the order they began. */
    statuses: Map<string, Held>;
    /** Every selector that matches it now: its kind, its tags and its statuses' tags. */
    traits: ReadonlySet<string>;
    /** What carries it, or what it joined. Always earlier in the list. */
    owner?: Entity;
    /** Where it is on its orbit, in radians. */
    angle: number;
    /** What hills make of its speed, for a rule that `rolls`. */
    roll: number;
    /** The last tick in which something held it up from below. */
    held?: number;
    /** Whether it is where an `orbit` or a `mount` puts it. */
    circling: boolean;
    /** Whether a `mount` put it there, so that it faces the way its owner does. */
    fixed: boolean;
    /** Whether a movement rule moved it in this tick, so gravity didn't. */
    steered: boolean;
    /** 1 after it last moved to the right, and -1 after the left. */
    facing: 1 | -1;
    /** Which way it last moved, in radians. 0 is right. */
    heading: number;
    /** How many ticks in a row it has gone backward. */
    backed: number;
    slots: Slot[];
    /** How many corners of each path it has reached. */
    corners: Map<string, number>;
    /** The path it walked last. */
    path?: string;
};

/** How much of the way to its new speed something that rolls gets in a tick. */
const ROLL_GAIN = 0.09;

type ProwlRule = Extract<Movement, { type: 'prowl' }>;
type MarchRule = Extract<Movement, { type: 'march' }>;

/** How far apart two things are, and the direction from first to second. */
type Facing = Readonly<{ gap: number; x: number; y: number }>;

/** The pushes of one touching pair. */
type Shove = {
    first: Entity;
    second: Entity;
    pushes: readonly Push[];
    /** Which way they faced as they met, if they were too fast to overlap. */
    facing?: Facing;
    /** What the shares add up to. */
    total: number;
    /** The part of the overlap to close in each pass. */
    close: number;
};

type Shooter = { emitter: Emitter; due: number };

type Held = {
    status: Status;
    since: number;
    until?: number;
    shooter?: Shooter;
};

/** One place for a carried entity. */
type Slot = {
    carry: Carry;
    /** The status that grants it, unless it comes with the kind. */
    status?: string;
    angle: number;
    held?: Entity;
    /** When an empty place fills again. */
    due?: number;
};

/**
 * An entity that left the world, as it was then. Sounds and effects use it to
 * tell a defeat from a shot that ran out.
 *
 * @plain
 */
export type Departure = Readonly<{
    /** Its number, never used again in the run. */
    id: number;
    /** Its kind's name. */
    kind: string;
    /** Its size in arena units. */
    radius: number;
    /** Present only for a box, with its size now. */
    box?: Box;
    /** Where it was. */
    at: Point;
    /** What it had left. Present only for kinds that declare `health`. */
    health?: number;
    /** Present only if it had a status, in the order they began. */
    statuses?: readonly string[];
    /** Why it left. */
    cause: RemovalCause;
}>;

/**
 * A thumb stick, which steers kinds with `pointer` movement in place of a point.
 * `way` is where it points and how hard, at most 1 long. Half as long is half
 * the speed, and 0 stands still.
 *
 * @ideas joystick or directional pad for the hero; walk faster the farther a thumb slides
 * @example { way: { x: 0.5, y: 0 } }
 */
export type Stick = Readonly<{ way: Point }>;

/**
 * Gives one of the spec's commands to one entity.
 *
 * @plain
 */
export type Order = Readonly<{
    /** The command's `id`. */
    command: string;
    /** The entity's `id`, from a snapshot. */
    target: number;
    /** The `id` of the second entity, for a command that has a `with`. */
    with?: number;
    /**
     * Which way a `launch` sends it, and how hard: a length of 1 is full
     * strength, and longer counts as 1. It must be finite.
     */
    aim?: Point;
}>;

/**
 * Parting one pair can press another together. A few passes keep a crowd calm.
 * `Shove.close` relies on there being four.
 */
const PUSH_PASSES = 4;
/** How often one move can run into another wall while it slides along one. */
const WALL_TURNS = 8;
/** Walls closer than this part of the way they should be are squeezing. */
const SNUG = 0.98;

/**
 * Everything a renderer, sound player or bot can know about one tick. It is a
 * detached copy, so keeping one is safe.
 *
 * @plain
 */
export type GameSnapshot = Readonly<{
    /** Ticks since the start. The starting layout is tick 0. */
    tick: number;
    /** `running`, or how the run ended: `won` or `lost`. */
    status: 'running' | 'won' | 'lost';
    /** Present only when the spec declares `states`. */
    state?: string;
    /** Every counter's value now. */
    counters: Readonly<Record<string, number>>;
    /** Everything alive, in the order it was born. */
    entities: readonly Readonly<{
        /** Stays the same for an entity's whole life. Unique within a run. */
        id: number;
        /** The name of its kind. */
        kind: string;
        /** Its size, in arena units. */
        radius: number;
        /** Present only for a box, with its size now. */
        box?: Box;
        /** Its center, in arena units. */
        at: Point;
        /** Which way it faces, in radians. 0 is right and a quarter turn is down. Present only for kinds that declare `turns`. */
        heading?: number;
        /** Present only for kinds that declare `health`. */
        health?: number;
        /** Present only while it has a status, in the order they began. */
        statuses?: readonly string[];
    }>[];
    /**
     * What left the world in this tick. Present only when something did.
     * Unlike `entities`, it shows something born and removed in one tick.
     */
    left?: readonly Departure[];
}>;

/** Most entities alive at once when a spec sets no limit, so none can freeze a page. */
const MOST_ENTITIES = 1000;

/** Absorbs rounding, so ten hits of 0.1 take all of 1 health. */
const ROUNDING = 1e-9;

function distance(first: Point, second: Point): number {
    // Not `Math.hypot`: it is slower, and browsers may round it differently.
    const x = second.x - first.x;
    const y = second.y - first.y;
    return Math.sqrt(x * x + y * y);
}

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}

function around(center: Point, angle: number, radius: number): Point {
    return {
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
    };
}

/** Where something fixed to its owner is, once the owner is at `center` and faces `heading`. */
function mounted(
    center: Point,
    heading: number,
    { ahead = 0, aside = 0 }: Readonly<{ ahead?: number; aside?: number }>,
): Point {
    const x = Math.cos(heading);
    const y = Math.sin(heading);
    return {
        x: center.x + x * ahead - y * aside,
        y: center.y + y * ahead + x * aside,
    };
}

/**
 * Which way something faces after it went `by`, and for how long it has backed up.
 * Only a kind with `turns` takes its time.
 */
function turned(
    { heading, backed, kind }: Entity,
    by: Point,
): Pick<Entity, 'heading' | 'backed'> {
    if (Math.abs(by.x) <= ROUNDING && Math.abs(by.y) <= ROUNDING)
        return { heading, backed };
    const { turns } = kind;
    if (!turns) return { heading: Math.atan2(by.y, by.x), backed };
    const turn = turnTo(by, heading);
    const { within, ticks } = turns.backs ?? { within: 0, ticks: 0 };
    const behind = Math.PI - Math.abs(turn) <= (within * Math.PI) / 180;
    const backs = behind && backed < ticks;
    const most = (turns.most * Math.PI) / 180;
    // Backing up, it lines its back up with the way it goes.
    const wanted = backs ? turn - Math.sign(turn) * Math.PI : turn;
    const next = heading + Math.max(-most, Math.min(most, wanted));
    return {
        heading: Math.atan2(Math.sin(next), Math.cos(next)),
        backed: behind ? Math.min(ticks, backed + 1) : 0,
    };
}

function approach(from: Point, to: Point, speed: number): Point {
    const gap = distance(from, to);
    if (gap <= speed) return to;
    return {
        x: from.x + ((to.x - from.x) / gap) * speed,
        y: from.y + ((to.y - from.y) / gap) * speed,
    };
}

/** As `approach`, for one axis alone. */
const nearer = (from: Point, to: Point, axis: 'x' | 'y', speed: number) =>
    from[axis] + Math.max(-speed, Math.min(speed, to[axis] - from[axis]));

/**
 * How far into this tick's move, from 0 to 1, two circles first touched. There
 * is no answer for a pair that touched before it moved.
 */
function firstTouch(first: Entity, second: Entity): number | undefined {
    const reach = first.radius + second.radius;
    if (first.core || second.core) return firstBoxTouch(first, second, reach);
    const x = second.was.x - first.was.x;
    const y = second.was.y - first.was.y;
    const moveX = second.at.x - first.at.x - x;
    const moveY = second.at.y - first.at.y - y;
    const move = moveX * moveX + moveY * moveY;
    const toward = -(x * moveX + y * moveY);
    const apart = x * x + y * y - reach * reach;
    // Resting against a wall counts, but rounding can leave it just inside.
    if (toward <= 0 || apart < -1e-6 * reach) return undefined;
    const overlap = toward * toward - move * apart;
    if (overlap < 0) return undefined;
    const time = (toward - Math.sqrt(overlap)) / move;
    if (time > 1) return undefined;
    // A hair past the first touch, so that later rules see them touching too.
    return clamp(time + ROUNDING / Math.sqrt(move), 0, 1);
}

/** The same when one of them is a box. */
function firstBoxTouch(first: Entity, second: Entity, reach: number) {
    const core = joined(first.core, second.core) ?? { x: 0, y: 0 };
    const to = offset(first.was, second.was);
    // How the first one moved, as the second sees it.
    const moved = offset(
        offset(second.was, second.at),
        offset(first.was, first.at),
    );
    const long = distance({ x: 0, y: 0 }, moved);
    const { gap, x, y } = gapTo(to, core);
    const toward = moved.x * x + moved.y * y;
    if (toward <= 0 || gap < reach - 1e-6) return undefined;
    const way = { x: moved.x / long, y: moved.y / long };
    const far = castTo(to, way, core, reach);
    if (far === undefined || far > long) return undefined;
    return clamp((far + ROUNDING) / long, 0, 1);
}

/** The way from one place to another. */
function offset(first: Point, second: Point): Point {
    return { x: second.x - first.x, y: second.y - first.y };
}

/** How far apart two things are at their nearest, less both radii. */
function apart(first: Entity, second: Entity): number {
    const core = joined(first.core, second.core);
    return core
        ? gapTo(offset(first.at, second.at), core).gap
        : distance(first.at, second.at);
}

/** Half of how wide and tall something is. */
function half({ radius, core }: Pick<Entity, 'radius' | 'core'>): Point {
    return core
        ? { x: radius + core.x, y: radius + core.y }
        : { x: radius, y: radius };
}

/**
 * The same, but only for a pair that moved farther than its combined radii,
 * which could otherwise pass through each other between ticks.
 */
function crossing(first: Entity, second: Entity): number | undefined {
    const reach = first.radius + second.radius;
    const x = second.at.x - second.was.x - (first.at.x - first.was.x);
    const y = second.at.y - second.was.y - (first.at.y - first.was.y);
    if (x * x + y * y <= reach * reach) return undefined;
    return firstTouch(first, second);
}

function partway({ was, at }: Entity, time: number): Point {
    return {
        x: was.x + (at.x - was.x) * time,
        y: was.y + (at.y - was.y) * time,
    };
}

/**
 * Starts a run of a spec at tick 0. Throws a `TypeError` if the spec isn't
 * valid. The spec's `seed` controls randomness, so the same spec and inputs
 * always give the same run.
 */
export function createSimulation(data: unknown) {
    const spec = parseGameSpec(data);
    const mostEntities = spec.limits?.entities ?? MOST_ENTITIES;
    const mostInChain = spec.limits?.chain ?? Number.POSITIVE_INFINITY;
    const kinds = Object.fromEntries(spec.kinds.map((kind) => [kind.id, kind]));
    /** What makes a box of each kind that is one. */
    const cores: Readonly<Record<string, Core | undefined>> =
        Object.fromEntries(
            spec.kinds.map(({ id, box, radius }) => [id, coreOf(box, radius)]),
        );
    const statuses = new Map(
        spec.statuses?.map((status) => [status.id, status]),
    );
    const kindTraits = new Map(
        spec.kinds.map((kind) => [
            kind.id,
            new Set([kind.id, ...(kind.tags ?? [])]),
        ]),
    );
    const paths = new Map(
        spec.paths?.map(({ id, points }) => {
            // How far it is from each corner to the end.
            const left = points.map(() => 0);
            for (let i = points.length - 2; i >= 0; i--)
                left[i] = left[i + 1] + distance(points[i], points[i + 1]);
            return [id, { points, left }];
        }),
    );
    /** The same for one with a launch velocity. */
    const launchedTraits = new Map(
        [...kindTraits].map(([id, traits]) => [
            id,
            new Set([...traits, LAUNCHED]),
        ]),
    );
    const commands = new Map<string, Command>(
        spec.commands?.map((command) => [command.id, command]),
    );
    const scheduled = new Map<number, Spawn[]>();
    const byState = new Map<string, Spawn[]>();
    for (const spawn of spec.spawns) {
        if (spawn.state !== undefined) {
            const group = byState.get(spawn.state);
            if (group) group.push(spawn);
            else byState.set(spawn.state, [spawn]);
            continue;
        }
        const group = scheduled.get(spawn.tick);
        if (group) group.push(spawn);
        else scheduled.set(spawn.tick, [spawn]);
    }

    /** Numbers each part of the spec that rolls, so two never share their luck. */
    const rollers = new Map<object, number>(
        [
            ...spec.contacts.flatMap(({ effects }) => effects),
            ...(spec.proximity ?? []).flatMap(({ enter = [], leave = [] }) => [
                ...enter,
                ...leave,
            ]),
            ...[...spec.kinds, ...(spec.statuses ?? [])].flatMap(
                ({ drops = [], emitter }) => [
                    ...drops,
                    ...(emitter ? [emitter] : []),
                ],
            ),
            ...(spec.commands ?? []).flatMap(({ effects }) => effects),
            ...(spec.timers ?? []).flatMap(({ effects }) => effects),
        ]
            .filter((part) => 'chance' in part || 'place' in part)
            .map((part, index) => [part, index]),
    );
    /** Luck for one part of the spec, one tick and the entities involved. */
    function randomFor(
        use: 'chance' | 'place',
        part: object,
        ...ids: number[]
    ) {
        const roller = rollers.get(part) ?? 'none';
        return randomFrom(spec.seed ?? 0, use, roller, tick, ...ids);
    }

    /** Whether something with a `chance` happens this time. */
    function lucky(part: Readonly<{ chance?: Chance }>, ...ids: number[]) {
        const { chance = 1 } = part;
        return (
            chance === 1 || randomFor('chance', part, ...ids).next() < chance
        );
    }

    /** Contacts that part things all the way, with each side's part in it. */
    const solids = spec.contacts.flatMap(
        ({ first, second, state, speed, effects }) => {
            // Something that only stops the fast or the slow is no wall.
            if (speed) return [];
            const shareOf = (side: Side) =>
                effects.reduce(
                    (sum, effect) =>
                        effect.type === 'push' &&
                        effect.side === side &&
                        (effect.chance ?? 1) === 1
                            ? sum + (effect.share ?? 1)
                            : sum,
                    0,
                );
            const shares = {
                first: shareOf('first'),
                second: shareOf('second'),
            };
            return shares.first + shares.second >= 1
                ? [{ first, second, state, shares }]
                : [];
        },
    );

    let tick: number;
    let status: GameSnapshot['status'];
    let state: string | undefined;
    /** The tick on which the state began. */
    let stateSince: number;
    let nextId: number;
    /** Where the player of a world that goes round is, or last was. */
    let middle = { x: 0, y: 0 };
    let entities: Entity[];
    let counters: Record<string, number>;
    let pointer: Point | Stick | undefined;
    /** For each proximity rule, which seconds are inside each first's range. */
    let near: Map<Proximity, Map<Entity, Set<Entity>>>;
    /** Effects that wait for the end of the tick, so nothing sees them within it. */
    let applied: { type: 'apply' | 'clear'; entity: Entity; status: string }[];
    let born: { kind: string; from: Entity; flight?: Point }[];
    /** What was removed in this tick. */
    let left: Entity[];
    let orders: Order[];
    let turning: { entity: Entity; kind: string }[];
    let joining: { entity: Entity; to: Entity }[];
    let trading: (readonly [Entity, Entity])[];
    let shoves: Shove[];
    /** Those that march together, by what they share, and how far they go in a tick. */
    const marches = new Map<
        Selector,
        { tick: number; march: March; by: Point }
    >();
    /** What each thing that a wall could stop ran into in this tick. */
    const walked = new Map<Entity, ReadonlySet<Entity>>();
    /** What didn't move in this tick, which every wall is part of. */
    let still: Entity[];
    const routes = createRoutes(spec.arena);
    /** In this tick, what stops each sort of thing that finds a way around. */
    const barriers = new Map<string, readonly Entity[]>();

    /** Where to head for now, to get to a place around what is in the way. */
    function wayTo(entity: Entity, to: Point): Point {
        const { at, traits } = entity;
        const { x, y } = half(entity);
        // A box needs room for its longer side, as it doesn't turn.
        const radius = Math.max(x, y);
        const sort = `${radius} ${[...traits].join(' ')}`;
        let walls = barriers.get(sort);
        if (!walls) {
            walls = entities.filter(
                (other) => other !== entity && isWall(other, entity),
            );
            barriers.set(sort, walls);
        }
        return routes.toward(at, to, radius, walls);
    }

    function traitsOf(entity: Entity): ReadonlySet<string> {
        const { flight } = entity;
        const launched = flight && (flight.x !== 0 || flight.y !== 0);
        const traits =
            (launched ? launchedTraits : kindTraits).get(entity.kind.id) ??
            new Set([entity.kind.id]);
        if (entity.statuses.size === 0) return traits;
        return new Set([
            ...traits,
            ...[...entity.statuses.values()].flatMap(
                ({ status }) => status.tags ?? [],
            ),
        ]);
    }

    /** Works out again what its kind and its statuses make of it. */
    function refresh(entity: Entity) {
        const { kind, at, circling } = entity;
        entity.traits = traitsOf(entity);
        let size = 1;
        for (const { status } of entity.statuses.values())
            size *= status.size ?? 1;
        const { width, height, loops, loopsY } = spec.arena;
        // Nearly fills the arena at most, so that it always has room to move.
        const own = half({ radius: kind.radius, core: cores[kind.id] });
        const room = Math.min(width / own.x, height / own.y);
        const most = kind.box
            ? kind.radius * Math.max(1, 0.49 * room)
            : Math.max(kind.radius, 0.49 * Math.min(width, height));
        const radius = Math.min(most, kind.radius * size);
        const grew = radius > entity.radius;
        entity.radius = radius;
        const core = cores[kind.id];
        const by = radius / kind.radius;
        entity.core = core && { x: core.x * by, y: core.y * by };
        // A shot that already left stays out, as it would at its old size.
        const isIn =
            (loops !== undefined || (at.x >= 0 && at.x <= width)) &&
            (loopsY || (at.y >= 0 && at.y <= height));
        // An orbit may pass outside.
        if (grew && isIn && !circling) bringInside(entity);
    }

    /** Moves it wholly into the arena, along with whatever circles it. */
    function bringInside(entity: Entity) {
        moveTo(entity, inside(entity.at, entity));
    }

    /** Puts something elsewhere, with whatever circles it. */
    function moveTo(entity: Entity, { x, y }: Point) {
        const by = { x: x - entity.at.x, y: y - entity.at.y };
        if (by.x === 0 && by.y === 0) return;
        const shift = (one: Entity) => {
            one.at = { x: one.at.x + by.x, y: one.at.y + by.y };
            for (const other of entities)
                if (other.circling && other.owner === one) shift(other);
        };
        shift(entity);
        entity.at = { x, y };
    }

    function fly(entity: Entity, flight: Point | undefined) {
        // Rounding can leave a sliver of speed where there should be none.
        const moves = flight && distance({ x: 0, y: 0 }, flight) > ROUNDING;
        entity.flight = moves ? flight : undefined;
        entity.arrived = undefined;
        entity.traits = traitsOf(entity);
    }

    function add(
        kindId: string,
        at: Point,
        flight?: Point,
        generation = 0,
        link?: Readonly<{ owner: Entity; angle: number }>,
    ): Entity {
        const kind = kinds[kindId];
        const core = cores[kindId];
        const place = link ? at : inside(at, { radius: kind.radius, core });
        const fixed =
            link !== undefined && kind.movement?.[0]?.type === 'mount';
        const entity: Entity = {
            id: nextId++,
            kind,
            radius: kind.radius,
            core,
            at: place,
            was: place,
            went: 0,
            to: place,
            health: kind.health,
            flight: flight && { ...flight },
            shooter: ready(kind.emitter),
            expiresAt: kind.lifetime && tick + kind.lifetime,
            generation,
            statuses: new Map(),
            traits: new Set(),
            owner: link?.owner,
            angle: link?.angle ?? 0,
            circling:
                link !== undefined &&
                (kind.movement ?? []).some(
                    ({ type }) => type === 'orbit' || type === 'mount',
                ),
            fixed,
            steered: false,
            facing: 1,
            heading:
                kind.turns && flight && (flight.x !== 0 || flight.y !== 0)
                    ? Math.atan2(flight.y, flight.x)
                    : fixed && link
                      ? link.owner.heading
                      : 0,
            backed: 0,
            roll: 1,
            slots: [],
            corners: new Map(),
            headings: new Map(),
        };
        entity.traits = traitsOf(entity);
        entities.push(entity);
        equip(entity, kind.carries);
        return entity;
    }

    function ready(emitter?: Emitter): Shooter | undefined {
        return emitter && { emitter, due: tick + emitter.cooldown };
    }

    /** Gives an entity places for what it carries, and fills them. */
    function equip(
        owner: Entity,
        carries: readonly Carry[] = [],
        status?: string,
    ) {
        for (const carry of carries) {
            const count = carry.count ?? 1;
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * 2 * Math.PI;
                const slot: Slot = { carry, status, angle };
                owner.slots.push(slot);
                fill(owner, slot);
            }
        }
    }

    /** Puts a carried entity in an empty place, on its orbit or its mount if it has one. */
    function fill(owner: Entity, slot: Slot) {
        // Measured from one still circling, so a replacement fits its gap.
        const other = owner.slots.find(
            ({ carry, held }) =>
                carry === slot.carry &&
                held !== undefined &&
                !held.removed &&
                // One that became another kind may not be circling any more.
                held.kind.id === carry.kind,
        );
        const angle =
            slot.angle + (other?.held ? other.held.angle - other.angle : 0);
        const { id, movement, radius } = kinds[slot.carry.kind];
        const fixed = movement?.find(
            ({ type }) => type === 'orbit' || type === 'mount',
        );
        slot.held = bear(
            slot.carry.kind,
            fixed?.type === 'orbit'
                ? around(owner.at, angle, fixed.distance)
                : fixed?.type === 'mount'
                  ? mounted(owner.at, owner.heading, fixed)
                  : inside(owner.at, { radius, core: cores[id] }),
            undefined,
            owner,
            owner.generation,
            { owner, angle },
        );
    }

    /** Refills places whose entity left, once their wait is over. */
    function refill() {
        for (const owner of entities.slice()) {
            for (const slot of owner.slots) {
                if (slot.held && !slot.held.removed) continue;
                // Without `return`, only one that a limit kept out still comes.
                const wait = slot.carry.return ?? (slot.held ? undefined : 0);
                if (wait === undefined) continue;
                slot.due ??= tick + wait;
                if (slot.due > tick || isFull()) continue;
                fill(owner, slot);
                if (slot.held && !slot.held.removed) slot.due = undefined;
            }
        }
    }

    function isFull(): boolean {
        // The list also holds what this tick removed, so count only when it matters.
        return (
            entities.length >= mostEntities &&
            entities.filter(({ removed }) => !removed).length >= mostEntities
        );
    }

    /** Adds an entity that came from another one, unless a limit forbids it. */
    function bear(
        kindId: string,
        at: Point,
        flight: Point | undefined,
        parent: Entity,
        generation: number,
        link?: Readonly<{ owner: Entity; angle: number }>,
    ): Entity | undefined {
        if (generation > mostInChain || isFull()) return undefined;
        const entity = add(kindId, at, flight, generation, link);
        // It goes on along a path from where its parent had got to.
        entity.corners = new Map(parent.corners);
        entity.path = parent.path;
        return entity;
    }

    function spawnScheduled() {
        for (const spawn of scheduled.get(tick) ?? []) place(spawn);
        spawnForState();
    }

    function spawnForState() {
        for (const spawn of byState.get(state ?? '') ?? [])
            if (stateSince + spawn.tick === tick) place(spawn);
    }

    function place({ kind, at, velocity, health }: Spawn) {
        const entity = add(kind, at, velocity);
        if (health !== undefined) entity.health = health;
    }

    /** Living entities that match, and scheduled ones that are still to come. */
    function count(wanted: Selector): number {
        let total = 0;
        for (const { traits } of entities) if (traits.has(wanted)) total++;
        for (const spawn of spec.spawns) {
            const due =
                spawn.state === undefined
                    ? spawn.tick
                    : stateSince + spawn.tick;
            if (
                due > tick &&
                (spawn.state === undefined || spawn.state === state) &&
                kindTraits.get(spawn.kind)?.has(wanted)
            )
                total++;
        }
        return total;
    }

    function describe(entity: Entity) {
        const { id, kind, radius, core, at, health, statuses } = entity;
        const { x, y } = half(entity);
        return {
            id,
            kind: kind.id,
            radius,
            ...(core && { box: { width: 2 * x, height: 2 * y } }),
            at: { ...at },
            ...(kind.turns && { heading: entity.heading }),
            ...(health === undefined ? {} : { health }),
            ...(statuses.size === 0 ? {} : { statuses: [...statuses.keys()] }),
        };
    }

    /** The current tick again, without changing anything. */
    function snapshot(): GameSnapshot {
        return {
            tick,
            status,
            ...(state === undefined ? {} : { state }),
            counters: { ...counters },
            entities: entities.map(describe),
            ...(left.length === 0
                ? {}
                : {
                      left: left.map((entity) => ({
                          ...describe(entity),
                          cause: entity.removed ?? 'remove',
                      })),
                  }),
        };
    }

    /** Goes back to tick 0 and returns the starting snapshot. */
    function reset(): GameSnapshot {
        tick = 0;
        status = 'running';
        state = spec.states?.[0];
        stateSince = 0;
        nextId = 1;
        middle = { x: spec.arena.width / 2, y: spec.arena.height / 2 };
        entities = [];
        counters = { ...spec.counters };
        pointer = undefined;
        near = new Map(spec.proximity?.map((rule) => [rule, new Map()]));
        applied = [];
        born = [];
        joining = [];
        trading = [];
        left = [];
        turning = [];
        orders = [];
        shoves = [];
        marches.clear();
        mazes.clear();
        spawnScheduled();
        gather();
        return snapshot();
    }

    /**
     * In a world that goes round, moves everything to where it is nearest the
     * player. The seam is then always half a world away, so no rule has to know.
     */
    function gather() {
        const { width, height, loops, loopsY } = spec.arena;
        if (loops === undefined) return;
        const player = entities.find(({ traits }) => traits.has(loops));
        if (player) middle = player.at;
        for (const entity of entities) {
            const { at } = entity;
            const by = Math.round((middle.x - at.x) / width) * width;
            const down = loopsY
                ? Math.round((middle.y - at.y) / height) * height
                : 0;
            if (by === 0 && down === 0) continue;
            const shift = ({ x, y }: Point) => ({ x: x + by, y: y + down });
            entity.at = shift(entity.at);
            entity.was = shift(entity.was);
            entity.to = shift(entity.to);
        }
    }

    function inside(at: Point, shape: Pick<Entity, 'radius' | 'core'>): Point {
        const { width, height, loops, loopsY } = spec.arena;
        const { x, y } = half(shape);
        return {
            x: loops === undefined ? clamp(at.x, x, width - x) : at.x,
            y: loopsY ? at.y : clamp(at.y, y, height - y),
        };
    }

    /** How far an entity still has to walk on the path it is on. */
    function remaining({ at, path, corners }: Entity): number {
        const route = paths.get(path ?? '');
        if (!route) return Number.MAX_VALUE;
        const next = corners.get(path ?? '') ?? 0;
        if (next >= route.points.length) return 0;
        return distance(at, route.points[next]) + route.left[next];
    }

    /** Lower is better. Equal ones are settled by distance. */
    function rank(entity: Entity, policy: TargetPolicy): number {
        switch (policy) {
            case 'furthest-along':
                return remaining(entity);
            case 'strongest':
                return -(entity.health ?? 0);
            case 'weakest':
                return entity.health ?? Number.MAX_VALUE;
            default:
                return 0;
        }
    }

    /** Walks towards the next corners, and past them if there is time left. */
    function walk(entity: Entity, id: string, pace: number): Point | undefined {
        const points = paths.get(id)?.points ?? [];
        let next = entity.corners.get(id) ?? 0;
        if (next >= points.length) return undefined;
        let { at } = entity;
        let left = pace;
        while (next < points.length) {
            const gap = distance(at, points[next]);
            if (gap > left) {
                at = approach(at, points[next], left);
                break;
            }
            at = points[next];
            left -= gap;
            next++;
        }
        entity.path = id;
        entity.corners.set(id, next);
        return at;
    }

    /** Finds a live target matching `wanted` within `range`, iterating in spawn order. */
    function select(
        entity: Entity,
        wanted: Selector,
        range: number,
        policy: TargetPolicy = 'nearest',
        from: Point = entity.at,
        within?: number,
    ) {
        let target: Entity | undefined;
        let best = Number.POSITIVE_INFINITY;
        let gap = Number.POSITIVE_INFINITY;
        for (const other of entities) {
            if (entity === other || other.removed || !other.traits.has(wanted))
                continue;
            const candidate = distance(from, other.at);
            if (candidate > range) continue;
            if (within !== undefined && !isAhead(entity, other, within))
                continue;
            if (policy === 'first') return other;
            const score = rank(other, policy);
            if (score > best || (score === best && candidate >= gap)) continue;
            target = other;
            best = score;
            gap = candidate;
        }
        return target;
    }

    /** How far to the side of the way it last moved something is, in radians. */
    const aside = ({ at, heading }: Entity, other: Point) =>
        turnTo(offset(at, other), heading);

    /** Whether any part of `other` is within so many degrees of straight ahead. */
    function isAhead(entity: Entity, other: Entity, within: number): boolean {
        const { x, y } = half(other);
        return inCone(
            offset(entity.at, other.at),
            entity.heading,
            Math.min(x, y),
            within,
        );
    }

    function launchVelocity(from: Point, to: Point, speed: number): Point {
        const gap = distance(from, to);
        if (gap === 0) return { x: 0, y: 0 };
        return {
            x: ((to.x - from.x) / gap) * speed,
            y: ((to.y - from.y) / gap) * speed,
        };
    }

    function emit() {
        for (const entity of entities.slice()) {
            if (entity.removed) continue;
            shoot(entity, entity.shooter);
            for (const { shooter } of entity.statuses.values())
                shoot(entity, shooter);
        }
    }

    function shoot(entity: Entity, shooter?: Shooter) {
        // With no room, it stays ready instead of losing its turn.
        if (!shooter || shooter.due > tick || isFull()) return;
        const { emitter } = shooter;
        const { near } = emitter;
        if (
            near &&
            !select(
                entity,
                near.target,
                near.range,
                undefined,
                undefined,
                near.within,
            )
        )
            return;
        const from = placeOf(entity, emitter);
        let flight: Point | undefined;
        if (emitter.aim) {
            const { aim } = emitter;
            const target = select(
                entity,
                aim.target,
                aim.range,
                aim.select,
                undefined,
                aim.within,
            );
            if (!target) return;
            flight = launchVelocity(from, target.at, aim.speed);
            const most = ((aim.within ?? 180) * Math.PI) / 180;
            const turn = aside(entity, target.at);
            // Part of it is ahead, but its center isn't.
            if (Math.abs(turn) > most) {
                const way = entity.heading + Math.sign(turn) * most;
                flight = {
                    x: Math.cos(way) * aim.speed,
                    y: Math.sin(way) * aim.speed,
                };
            }
        } else if (emitter.velocity) {
            const { x, y } = emitter.velocity;
            flight = { x: emitter.turns ? x * entity.facing : x, y };
        }
        shooter.due = tick + emitter.cooldown;
        if (!lucky(emitter, entity.id)) return;
        bear(emitter.kind, from, flight, entity, entity.generation);
    }

    /** Where an emitter puts what it makes. */
    function placeOf({ id, at }: Entity, emitter: Emitter): Point {
        const { kind, place } = emitter;
        if (!place) return at;
        const { x: left, y: top } = half({
            radius: kinds[kind].radius,
            core: cores[kind],
        });
        const width = spec.arena.width - 2 * left;
        const height = spec.arena.height - 2 * top;
        const random = randomFor('place', emitter, id);
        if (place === 'anywhere')
            return {
                x: left + random.next() * width,
                y: top + random.next() * height,
            };
        // Every spot is as likely as any other, so long sides get more.
        const along = random.next() * (width + height);
        const far = random.next() < 0.5 ? 0 : 1;
        return along < width
            ? { x: left + along, y: top + far * height }
            : { x: left + far * width, y: top + along - width };
    }

    /** A status can overrule how a kind moves, and the newest status goes first. */
    function movementOf({ kind, statuses }: Entity): readonly Movement[] {
        const own = kind.movement ?? [];
        if (statuses.size === 0) return own;
        const granted = [...statuses.values()]
            .reverse()
            .flatMap(({ status }) => status.movement ?? []);
        return [...granted, ...own];
    }

    /**
     * Moves something along one axis to where a rule sends it. With gravity it
     * still falls along the other one, so it walks over hills.
     */
    function slide(entity: Entity, axis: 'x' | 'y', to: number): Point {
        const { at, flight, kind } = entity;
        if (!kind.gravity) return { ...inside(at, entity), [axis]: to };
        entity.steered = false;
        if (!flight) return { ...at, [axis]: to };
        // It keeps this speed when the rule stops, such as in a jump.
        const goes = { ...flight, [axis]: to - at[axis] };
        entity.flight = goes;
        const next = { x: at.x + goes.x, y: at.y + goes.y, [axis]: to };
        return kind.edge ? inside(next, entity) : next;
    }

    /** What its statuses make of the speed of its movement rules. */
    function paceOf({ statuses }: Entity): number {
        let pace = 1;
        for (const { status } of statuses.values()) pace *= status.speed ?? 1;
        return pace;
    }

    /**
     * What hills make of the speed of something that `rolls`, from how far it
     * climbed or fell since `before`. In the air it keeps what it had.
     */
    function rolled(entity: Entity, rolls: number, before: Point): number {
        const { x, y } = offset(before, entity.at);
        const grounded = tick - (entity.held ?? Number.NEGATIVE_INFINITY) <= 3;
        if (grounded && Math.abs(x) > ROUNDING) {
            const goal = 1 + (rolls * y) / Math.abs(x);
            entity.roll +=
                (Math.max(0.5, Math.min(2, goal)) - entity.roll) * ROLL_GAIN;
        }
        return entity.roll;
    }

    /** How far a march takes something in this tick. */
    function marchOf(entity: Entity, rule: MarchRule): Point {
        const { together, turns, speed, drops, hurry = 1 } = rule;
        const start = (): March => ({
            way: speed > 0 ? 1 : -1,
            down: 1,
            sinks: 0,
            most: 0,
        });
        const go = (all: readonly Entity[], march: March, pace: number) =>
            marched(
                all,
                turns === undefined
                    ? []
                    : entities.filter(
                          (one) => one.traits.has(turns) && !all.includes(one),
                      ),
                march,
                pace * Math.abs(speed),
                drops,
                spec.arena,
            );
        if (together === undefined) {
            entity.march ??= start();
            return go([entity], entity.march, paceOf(entity));
        }
        const known = marches.get(together);
        // All of them go as the first one asked, and nobody has moved yet.
        if (known?.tick === tick) return known.by;
        const march = known?.march ?? start();
        const all = entities.filter(
            (one) =>
                one.traits.has(together) &&
                movementOf(one).some(
                    (own) => own.type === 'march' && own.together === together,
                ),
        );
        march.most = Math.max(march.most, all.length);
        const gone = (march.most - all.length) / Math.max(1, march.most - 1);
        // They keep in step, so one that is slowed slows all of them a little.
        const pace =
            all.reduce((sum, one) => sum + paceOf(one), 0) /
            Math.max(1, all.length);
        const by = go(all, march, pace * (1 + (hurry - 1) * gone));
        marches.set(together, { tick, march, by });
        return by;
    }

    /** The cells that walls fill, for each rule's `walls` and `cell` in this tick. */
    const mazes = new Map<string, { tick: number; filled: Set<string> }>();

    /** Where a prowl takes something in this tick, or nothing if the rule doesn't apply. */
    function prowlOf(
        entity: Entity,
        rule: ProwlRule,
        pace: number,
        moved: ReadonlyMap<Entity, Point>,
    ): Point | undefined {
        const { cell, walls, ahead = 0, mirror, beyond, corners } = rule;
        const { apart: keptFrom } = rule;
        const here = cellAt(entity.at, cell);
        const target =
            rule.target === undefined
                ? undefined
                : select(entity, rule.target, Number.MAX_VALUE);
        if (rule.target !== undefined && !target) return undefined;
        const prowl = entity.prowl ?? {
            way: { x: 0, y: 0 },
            next: { x: 0, y: 0 },
        };
        const quarry = target && cellAt(target.at, cell);
        if (quarry && beyond !== undefined) {
            const { way } = prowl;
            const next = { x: here.x + way.x, y: here.y + way.y };
            if (distance(next, quarry) < beyond) return undefined;
        }
        entity.prowl = prowl;
        const key = `${cell}:${walls}`;
        let maze = mazes.get(key);
        if (maze?.tick !== tick) {
            const filled = entities.filter(({ traits }) => traits.has(walls));
            maze = {
                tick,
                filled: new Set(
                    filled.map(({ at }) => {
                        const { x, y } = cellAt(at, cell);
                        return `${x},${y}`;
                    }),
                ),
            };
            mazes.set(key, maze);
        }
        const { filled } = maze;
        const { width, height } = spec.arena;
        const isOpen = ({ x, y }: Point) =>
            x >= 0 &&
            y >= 0 &&
            (x + 1) * cell <= width + ROUNDING &&
            (y + 1) * cell <= height + ROUNDING &&
            !filled.has(`${x},${y}`);
        const random = randomFrom(spec.seed ?? 0, 'prowl', tick, entity.id);
        /** Worked out only where it decides, which is once in a cell. */
        const goal = () => {
            if (corners) return cellAt(random.pick(corners), cell);
            if (!target || !quarry) return undefined;
            const place = aheadOf(quarry, target.heading, ahead);
            const other = mirror && select(entity, mirror, Number.MAX_VALUE);
            if (!other) return place;
            const from = cellAt(other.at, cell);
            return { x: 2 * place.x - from.x, y: 2 * place.y - from.y };
        };
        const others =
            keptFrom === undefined
                ? undefined
                : entities
                      .filter(
                          (other) =>
                              other !== entity &&
                              !other.removed &&
                              other.traits.has(keptFrom),
                      )
                      .map((other) => ({
                          at: moved.get(other) ?? other.at,
                          prowl: other.prowl,
                      }));
        return prowled(
            entity.at,
            prowl,
            pace,
            cell,
            isOpen,
            (from, way, open) =>
                wayOn(from, way, open, goal(), () => random.next()),
            others &&
                ((from, to, tells) => roomIn(from, to, cell, others, tells)),
        );
    }

    /** Which way something faces once it is where `moved` says. */
    function facingNow(
        entity: Entity,
        moved: ReadonlyMap<Entity, Point>,
    ): number {
        // What is fixed to something fixed turns with the one that leads them all.
        if (entity.fixed && entity.owner) return facingNow(entity.owner, moved);
        const to = moved.get(entity) ?? entity.at;
        return turned(entity, offset(entity.was, to)).heading;
    }

    /** The same place in a world that goes round, as near to `to` as it can be. */
    function nearestCopy(at: Point, to: Point): Point {
        const { width, height, loops, loopsY } = spec.arena;
        if (loops === undefined) return at;
        return {
            x: at.x + width * Math.round((to.x - at.x) / width),
            y: loopsY
                ? at.y + height * Math.round((to.y - at.y) / height)
                : at.y,
        };
    }

    /** `moved` holds the new positions of entities earlier in the list. */
    function nextPosition(
        entity: Entity,
        moved: ReadonlyMap<Entity, Point>,
        tails: Map<Entity, Entity>,
    ): Point {
        const { at, kind, owner, fixed } = entity;
        entity.circling = false;
        entity.fixed = false;
        entity.steered = true;
        const before = entity.was;
        entity.was = at;
        const pace = paceOf(entity);
        let ahead: Entity | undefined;
        for (const rule of movementOf(entity)) {
            if (rule.type === 'pointer') {
                if (!pointer) continue;
                const { axis } = rule;
                const speed = rule.speed * pace;
                if ('way' in pointer) {
                    const { x, y } = pointer.way;
                    const to = inside(
                        { x: at.x + x * speed, y: at.y + y * speed },
                        entity,
                    );
                    return axis ? slide(entity, axis, to[axis]) : to;
                }
                const aim = inside(pointer, entity);
                if (axis)
                    return slide(entity, axis, nearer(at, aim, axis, speed));
                return approach(
                    at,
                    rule.route ? wayTo(entity, aim) : aim,
                    speed,
                );
            }
            if (
                rule.type === 'patrol' &&
                (rule.axis === 'x'
                    ? spec.arena.loops !== undefined
                    : spec.arena.loopsY)
            )
                // With no edge to turn at, it goes round and round.
                return slide(
                    entity,
                    rule.axis,
                    at[rule.axis] + rule.speed * pace,
                );
            if (rule.type === 'patrol') {
                const extent =
                    rule.axis === 'x' ? spec.arena.width : spec.arena.height;
                const radius = half(entity)[rule.axis];
                const span = extent - 2 * radius;
                const period = 2 * span;
                // A shot or an orbiter can be outside when a status sends it here.
                const from = inside(at, entity);
                entity.was = from;
                const offset = from[rule.axis] - radius;
                const direction =
                    entity.headings.get(rule) ?? Math.sign(rule.speed);
                const phase = direction > 0 ? offset : period - offset;
                const next =
                    (phase + ((Math.abs(rule.speed) * pace) % period)) % period;
                entity.headings.set(rule, next < span ? 1 : -1);
                return slide(
                    entity,
                    rule.axis,
                    radius + Math.min(next, period - next),
                );
            }

            if (rule.type === 'march') {
                const by = marchOf(entity, rule);
                const to = inside({ x: at.x + by.x, y: at.y + by.y }, entity);
                return kind.gravity ? slide(entity, 'x', to.x) : to;
            }
            if (rule.type === 'prowl') {
                const to = prowlOf(entity, rule, rule.speed * pace, moved);
                if (!to) continue;
                return to;
            }
            if (rule.type === 'path') {
                const to = walk(entity, rule.path, rule.speed * pace);
                if (!to) continue;
                return to;
            }
            if (rule.type === 'orbit') {
                if (!owner) continue;
                entity.circling = true;
                entity.angle += ((2 * Math.PI) / rule.period) * pace;
                // The owner's new position, so an orbit never trails behind.
                // A straight line would cut across the circle, so it has no path.
                entity.was = around(
                    moved.get(owner) ?? owner.at,
                    entity.angle,
                    rule.distance,
                );
                return entity.was;
            }
            if (rule.type === 'mount') {
                if (!owner) continue;
                entity.circling = true;
                entity.fixed = true;
                const to = mounted(
                    moved.get(owner) ?? owner.at,
                    facingNow(owner, moved),
                    rule,
                );
                // It has only just got here, so it met nothing on the way.
                if (!fixed) entity.was = to;
                // It may have ended the last tick across the seam from its owner.
                else entity.was = nearestCopy(at, to);
                return to;
            }
            if (rule.type === 'follow') {
                if (!owner) continue;
                let lead = owner.at;
                if (rule.trail) {
                    // Asked once, or a second rule would find the entity itself.
                    ahead ??= tails.get(owner) ?? owner;
                    tails.set(owner, entity);
                    // Where it is by now, so a long line doesn't stretch.
                    lead = moved.get(ahead) ?? ahead.at;
                }
                const excess = distance(at, lead) - rule.distance;
                if (excess <= 0) continue;
                return inside(
                    approach(at, lead, Math.min(rule.speed * pace, excess)),
                    entity,
                );
            }

            if (rule.around && !owner) continue;
            const target = select(
                entity,
                rule.target,
                rule.range,
                rule.select,
                rule.around && owner?.at,
            );
            if (!target) continue;
            const { axis } = rule;
            if (axis) {
                const rolls = rule.type === 'seek' ? rule.rolls : undefined;
                const speed =
                    rule.speed *
                    pace *
                    (rolls ? rolled(entity, rolls, before) : 1);
                const here = inside(at, entity)[axis];
                const to =
                    rule.type === 'seek'
                        ? nearer(at, inside(target.at, entity), axis, speed)
                        : here + (here < target.at[axis] ? -speed : speed);
                return slide(
                    entity,
                    axis,
                    inside({ x: to, y: to }, entity)[axis],
                );
            }
            const gap = distance(at, target.at);
            if (rule.type === 'seek')
                return inside(
                    approach(
                        at,
                        rule.route ? wayTo(entity, target.at) : target.at,
                        rule.speed * pace,
                    ),
                    entity,
                );
            const x = gap === 0 ? 1 : (at.x - target.at.x) / gap;
            const y = gap === 0 ? 0 : (at.y - target.at.y) / gap;
            return inside(
                {
                    x: at.x + x * rule.speed * pace,
                    y: at.y + y * rule.speed * pace,
                },
                entity,
            );
        }
        // v1 flight is unbounded: shots may leave the arena (use `lifetime` to retire them).
        entity.steered = false;
        const flight = entity.flight;
        if (!flight) return at;
        const next = { x: at.x + flight.x, y: at.y + flight.y };
        return kind.edge ? inside(next, entity) : next;
    }

    /** Lets friction slow a launched one and gravity pull it, and turns it back at the edge. */
    function coast(entity: Entity) {
        const { at, flight, kind } = entity;
        entity.arrived = undefined;
        const pull = entity.steered ? undefined : kind.gravity;
        if (!pull && (!flight || !kind.edge)) return;
        const { x: fx, y: fy } = flight ?? { x: 0, y: 0 };
        let friction = kind.friction ?? 0;
        for (const { status } of entity.statuses.values())
            friction *= status.friction ?? 1;
        const speed = distance({ x: 0, y: 0 }, { x: fx, y: fy });
        const left = speed > friction ? 1 - friction / speed : 0;
        const arrived = {
            x: fx * left + (pull?.x ?? 0),
            y: fy * left + (pull?.y ?? 0),
        };
        let { x, y } = arrived;
        if (kind.edge) {
            const { width, height, loops, loopsY } = spec.arena;
            const by = half(entity);
            // Only the speed it came with turns back. Turning this tick's pull
            // too would send it higher on every bounce.
            if (
                loops === undefined &&
                (fx < 0 ? at.x <= by.x : at.x >= width - by.x)
            )
                x -= 2 * fx * left;
            if (!loopsY && (fy < 0 ? at.y <= by.y : at.y >= height - by.y))
                y -= 2 * fy * left;
        }
        // What gravity pulls stays launched, even while it stands still.
        const moves = pull ? 1 : speed * left;
        // `fly` also changes its traits, which only a start or a stop does.
        if (flight && moves > ROUNDING) entity.flight = { x, y };
        else fly(entity, moves > ROUNDING ? { x, y } : undefined);
        entity.arrived = arrived;
    }

    /**
     * Whether a shot that nothing will retire is a whole arena away and still
     * leaving. Such shots would fill the population limit.
     */
    function isGone(entity: Entity): boolean {
        // Where it was, so that it can still touch what it passed this tick.
        const { was, flight, kind, expiresAt, shooter, slots, statuses } =
            entity;
        if (!flight || expiresAt !== undefined) return false;
        // One that fires can still matter, because births are kept inside.
        if (shooter || slots.length > 0 || statuses.size > 0) return false;
        const { width, height, loops, loopsY } = spec.arena;
        // A world that goes round has no left or right to leave by.
        const sides = loops === undefined;
        const ends = !loopsY;
        // What gravity pulls the other way comes back.
        const pull = kind.gravity ?? { x: 0, y: 0 };
        const leaving =
            (sides && flight.x < 0 && pull.x <= 0 && was.x < -width) ||
            (sides && flight.x > 0 && pull.x >= 0 && was.x > 2 * width) ||
            (ends && flight.y < 0 && pull.y <= 0 && was.y < -height) ||
            (ends && flight.y > 0 && pull.y >= 0 && was.y > 2 * height);
        return (
            leaving &&
            !entities.some(({ owner }) => owner === entity) &&
            movementOf(entity).every(
                (rule) =>
                    (rule.type === 'seek' || rule.type === 'flee') &&
                    !select(entity, rule.target, rule.range),
            )
        );
    }

    /** Adds to a counter or sets it, within the range that a spec allows. */
    function change(
        by:
            | Readonly<{ counter: string; amount: number; times?: string }>
            | Readonly<{ counter: string; to: number }>,
    ) {
        const most = Number.MAX_SAFE_INTEGER;
        const value =
            'to' in by
                ? by.to
                : counters[by.counter] +
                  by.amount * (by.times === undefined ? 1 : counters[by.times]);
        counters[by.counter] = Math.max(-most, Math.min(most, value));
    }

    /** A tag can match kinds without health. Damage passes over those. */
    function hurt(target: Entity, amount: number) {
        if (target.health === undefined) return;
        target.health -= amount;
        if (target.health <= ROUNDING) target.removed = 'defeat';
    }

    function applyEffects(
        effects: readonly ContactEffect[],
        first: Entity,
        second: Entity,
        { facing, aim }: Readonly<{ facing?: Facing; aim?: Point }> = {},
    ) {
        const pushes: Push[] = [];
        const bounces: Bounce[] = [];
        /** Where the order aims, or straight away from the other side. */
        function sentOff(side: Side, speed: number): Point {
            if (aim) return { x: aim.x * speed, y: aim.y * speed };
            const { x, y } = facing ?? between(first, second);
            const away = side === 'first' ? -speed : speed;
            return { x: x * away, y: y * away };
        }
        for (const effect of effects) {
            if (!lucky(effect, first.id, second.id)) continue;
            if (effect.type === 'add' || effect.type === 'set') {
                change(effect);
                continue;
            }
            if (effect.type === 'swap') {
                if (!first.removed && !second.removed)
                    trading.push([first, second]);
                continue;
            }
            const [target, other] =
                effect.side === 'first' ? [first, second] : [second, first];
            // A spawn only needs a place, so a killing blow can still leave a spark.
            if (target.removed && effect.type !== 'spawn') continue;
            switch (effect.type) {
                case 'remove':
                    target.removed = 'remove';
                    break;
                case 'damage':
                    hurt(target, effect.amount);
                    break;
                case 'apply':
                case 'clear':
                    applied.push({
                        type: effect.type,
                        entity: target,
                        status: effect.status,
                    });
                    break;
                case 'push':
                    pushes.push(effect);
                    break;
                case 'spawn':
                    born.push({
                        kind: effect.kind,
                        from: target,
                        ...(effect.speed !== undefined && {
                            flight: sentOff(effect.side, effect.speed),
                        }),
                    });
                    break;
                case 'become':
                    turning.push({ entity: target, kind: effect.kind });
                    break;
                case 'join':
                    // A touch that lasts asks again on every tick.
                    if (!target.owner)
                        joining.push({ entity: target, to: other });
                    break;
                case 'heal':
                    if (target.health === undefined) break;
                    target.health = Math.min(
                        target.kind.health ?? 0,
                        target.health + effect.amount,
                    );
                    break;
                case 'launch': {
                    if (target.circling) break;
                    const { speed, side, adds, around, way } = effect;
                    const out = way
                        ? { x: way.x * speed, y: way.y * speed }
                        : sentOff(side, speed);
                    const by = around ? { x: -out.y, y: out.x } : out;
                    const had = (adds && target.flight) || { x: 0, y: 0 };
                    fly(target, { x: had.x + by.x, y: had.y + by.y });
                    break;
                }
                case 'bounce': {
                    const { axis } = effect;
                    if (!axis) {
                        bounces.push(effect);
                        break;
                    }
                    const velocity = target.flight?.[axis] ?? 0;
                    const toward = other.at[axis] - target.at[axis];
                    // Reflect only incoming motion, so a persistent overlap cannot toggle it back.
                    if (target.flight && velocity * toward > 0)
                        fly(target, { ...target.flight, [axis]: -velocity });
                    break;
                }
            }
        }
        if (pushes.length > 0) shoves.push(shoveOf(pushes, first, second));
        if (bounces.length > 0)
            rebound(bounces, first, second, facing ?? meeting(first, second));
    }

    /** Which way two things faced when they first touched in this tick. */
    function meeting(first: Entity, second: Entity): Facing {
        const time = firstTouch(first, second);
        if (time === undefined) return between(first, second);
        return facingFrom(
            partway(first, time),
            partway(second, time),
            joined(first.core, second.core),
        );
    }

    /** How fast something is going now, whether launched, steered or neither. */
    function velocityOf(entity: Entity): Point {
        const { arrived, flight, was, to } = entity;
        if (canCoast(entity)) return arrived ?? flight ?? { x: 0, y: 0 };
        return { x: to.x - was.x, y: to.y - was.y };
    }

    /**
     * Whether a launch velocity can move it, with nothing steering it. What
     * gravity pulls counts whenever no rule applied, or it could never rest.
     */
    function canCoast(entity: Entity): boolean {
        if (entity.circling) return false;
        return (
            movementOf(entity).length === 0 ||
            (entity.kind.gravity !== undefined && !entity.steered)
        );
    }

    /** Bounces a pair apart, each side by its share of the speed they met at. */
    function rebound(
        bounces: readonly Bounce[],
        first: Entity,
        second: Entity,
        { x, y }: Facing,
    ) {
        const one = velocityOf(first);
        const two = velocityOf(second);
        const closing = (one.x - two.x) * x + (one.y - two.y) * y;
        if (closing <= ROUNDING) return;
        const total = bounces.reduce((sum, { share = 1 }) => sum + share, 0);
        for (const { side, share = 1, keep = 1 } of bounces) {
            const target = side === 'first' ? first : second;
            if (target.removed || !canCoast(target)) continue;
            const by = ((1 + keep) * share * closing) / Math.max(1, total);
            const away = side === 'first' ? -by : by;
            const { x: vx, y: vy } = side === 'first' ? one : two;
            fly(target, { x: vx + x * away, y: vy + y * away });
        }
    }

    function shoveOf(
        pushes: readonly Push[],
        first: Entity,
        second: Entity,
    ): Shove {
        const total = pushes.reduce((sum, { share = 1 }) => sum + share, 0);
        // Four equal parts that close `total` of the overlap between them.
        // More than all of it is scaled down.
        const close = 1 - Math.sqrt(Math.sqrt(Math.max(0, 1 - total)));
        return { first, second, pushes, total, close };
    }

    /**
     * Moves what was pushed this tick, one touching pair after another. Each
     * pair is measured where the last one left it, so two overlapping walls
     * don't push twice as far. Overlaps part first, and knockback follows.
     */
    function resolvePushes() {
        if (shoves.length === 0) return;
        const from = new Map<Entity, Point>();
        const move = (target: Entity, x: number, y: number) => {
            const { at } = target;
            if (!from.has(target)) from.set(target, at);
            target.at = kept(target, { x: at.x + x, y: at.y + y });
        };

        /** The unmoving walls that each thing is up against. */
        const walls = new Map<Entity, Entity[]>();
        for (const { first, second } of shoves)
            for (const [target, wall] of [
                [first, second],
                [second, first],
            ])
                if (isWall(wall, target))
                    walls.set(target, [...(walls.get(target) ?? []), wall]);

        const pairs = wallsLast(shoves);
        for (let pass = 0; pass < PUSH_PASSES; pass++)
            for (const { first, second, pushes, total, close } of pairs) {
                const { gap, x, y } = between(first, second);
                const overlap = first.radius + second.radius - gap;
                if (overlap <= 0 || total === 0) continue;
                for (const { side, share = 1 } of pushes) {
                    const target = side === 'first' ? first : second;
                    if (!share || target.removed || target.circling) continue;
                    const by = (overlap * close * share) / total;
                    const signed = side === 'first' ? -by : by;
                    const other = side === 'first' ? second : first;
                    const near = walls.get(target) ?? [];
                    // Only a wall may press something against another wall.
                    const way = near.includes(other)
                        ? { x: x * signed, y: y * signed }
                        : along(target, { x: x * signed, y: y * signed }, near);
                    move(target, way.x, way.y);
                    if (way.y < 0) target.held = tick;
                }
            }
        knockBack(move);

        shoves = [];
        // An orbit keeps its shape when its owner is pushed. Owners come first.
        for (const entity of entities) {
            const { owner, circling, at } = entity;
            const old = owner && from.get(owner);
            if (!old || !circling) continue;
            from.set(entity, at);
            entity.at = {
                x: at.x + owner.at.x - old.x,
                y: at.y + owner.at.y - old.y,
            };
        }
    }

    /** Lets pairs trade places, in the order it was asked for. Orbits go along. */
    function trade() {
        if (trading.length === 0) return;
        for (const [one, two] of trading) {
            if (one === two || isLeaving(one) || isLeaving(two)) continue;
            if (one.circling || two.circling) continue;
            const { at } = one;
            moveTo(one, kept(one, two.at));
            moveTo(two, kept(two, at));
        }
        trading = [];
        // The player may be somewhere else now, with the world around it.
        gather();
    }

    /** Whether it or anything that it belongs to was removed in this tick. */
    function isLeaving(entity: Entity): boolean {
        let link: Entity | undefined = entity;
        while (link && !link.removed) link = link.owner;
        return link !== undefined;
    }

    /** Puts pairs with something that can't be moved last, so it always holds. */
    function wallsLast(pairs: readonly Shove[]): Shove[] {
        const movable = new Set(
            pairs.flatMap(({ first, second, pushes }) =>
                pushes.map(({ side }) => (side === 'first' ? first : second)),
            ),
        );
        const held = ({ first, second }: Shove) =>
            !movable.has(first) || !movable.has(second);
        return [...pairs.filter((pair) => !held(pair)), ...pairs.filter(held)];
    }

    /** Whether `other` stands still and stops `target` dead. */
    function isWall(other: Entity, target: Entity): boolean {
        return (
            !other.flight &&
            movementOf(other).length === 0 &&
            stopAt(target, other) === target.radius + other.radius
        );
    }

    /** Turns a push into a wall into one along it, and cuts what still hits. */
    function along(target: Entity, push: Point, walls: readonly Entity[]) {
        let way = push;
        for (const wall of walls) {
            const { gap, x, y } = between(target, wall);
            const into = way.x * x + way.y * y;
            if (into <= 0 || gap >= target.radius + wall.radius) continue;
            way = { x: way.x - x * into, y: way.y - y * into };
        }
        const free = freePart(target, way, walls);
        return { x: way.x * free, y: way.y * free };
    }

    /** How far apart two things are, and the direction from first to second. */
    function between(first: Entity, second: Entity): Facing {
        return facingFrom(first.at, second.at, joined(first.core, second.core));
    }

    function facingFrom(first: Point, second: Point, core?: Core): Facing {
        if (core) return gapTo(offset(first, second), core);
        const gap = distance(first, second);
        // Things in exactly the same place part sideways, first one left.
        if (gap === 0) return { gap, x: 1, y: 0 };
        return {
            gap,
            x: (second.x - first.x) / gap,
            y: (second.y - first.y) / gap,
        };
    }

    /** Adds up where this tick's knockback would take each thing it moves. */
    function knocksOf(pairs: readonly Shove[]): Map<Entity, Point> {
        const sums = new Map<Entity, { out: Point; in: Point; most: number }>();
        for (const { first, second, pushes, facing } of pairs) {
            for (const { side, distance: extra = 0, way: to } of pushes) {
                const target = side === 'first' ? first : second;
                if (!extra || target.removed || target.circling) continue;
                const { gap, x, y } = facing ?? between(first, second);
                const by =
                    Math.max(Math.min(0, -gap), extra) *
                    (side === 'first' ? -1 : 1);
                const sum = sums.get(target) ?? {
                    out: { x: 0, y: 0 },
                    in: { x: 0, y: 0 },
                    most: 0,
                };
                const way = extra > 0 ? 'out' : 'in';
                sum[way] = {
                    x: sum[way].x + (to ? to.x * extra : x * by),
                    y: sum[way].y + (to ? to.y * extra : y * by),
                };
                if (extra < 0) sum.most = Math.max(sum.most, gap);
                sums.set(target, sum);
            }
        }
        return new Map(
            [...sums].map(([target, { out, in: pull, most }]) => {
                // Pulls that agree still stop at the farthest center.
                const far = Math.sqrt(pull.x * pull.x + pull.y * pull.y);
                const part = far > most ? most / far : 1;
                return [
                    target,
                    { x: out.x + pull.x * part, y: out.y + pull.y * part },
                ];
            }),
        );
    }

    /**
     * How close `target` can come to `other` when knocked into it, or 0 when
     * nothing stops it. A wall stops it at the edge. Something that can give
     * way lets it sink in a little, and is shoved along from the next tick.
     */
    function stopAt(target: Entity, other: Entity): number {
        const { radius } = target;
        const reach = radius + other.radius;
        let stop = 0;
        for (const { first, second, state: only, shares } of solids) {
            if (only !== undefined && only !== state) continue;
            for (const [side, facing, mine, its] of [
                ['first', 'second', first, second],
                ['second', 'first', second, first],
            ] as const) {
                if (!target.traits.has(mine) || !other.traits.has(its))
                    continue;
                const gives = shares[facing] > 0 && !other.circling;
                const sink = Math.min(radius, other.radius) / 2;
                if (gives) stop = Math.max(stop, reach - sink);
                else if (shares[side] > 0) return reach;
            }
        }
        return stop;
    }

    /**
     * Throws each thing in a straight line until something solid stops it. At
     * the arena's edge it goes on along the edge. What still has a way to go
     * tries again once the others have moved.
     */
    function knockBack(move: (target: Entity, x: number, y: number) => void) {
        const knocks = knocksOf(shoves);
        for (let pass = 0; pass < PUSH_PASSES && knocks.size > 0; pass++) {
            for (const [target, knock] of knocks) {
                const { part, edge } = toEdge(target, knock);
                const way = { x: knock.x * part, y: knock.y * part };
                const free = freePart(target, way, entities);
                move(target, way.x * free, way.y * free);
                const left = 1 - part * free;
                const rest = { x: knock.x * left, y: knock.y * left };
                if (edge && free === 1) rest[edge] = 0;
                if (rest.x === 0 && rest.y === 0) knocks.delete(target);
                else knocks.set(target, rest);
            }
        }
    }

    /** How much of a move fits in the arena, and which way it would leave. */
    function toEdge(target: Entity, way: Point) {
        const { at } = target;
        const end = kept(target, { x: at.x + way.x, y: at.y + way.y });
        let part = 1;
        let edge: 'x' | 'y' | undefined;
        for (const axis of ['x', 'y'] as const) {
            if (end[axis] === at[axis] + way[axis]) continue;
            const fits = (end[axis] - at[axis]) / way[axis];
            if (edge && fits >= part) continue;
            part = fits;
            edge = axis;
        }
        return { part, edge };
    }

    /** Whether `other` circles `owner`, or something that `owner` carries. */
    function circles(other: Entity, owner: Entity): boolean {
        let link: Entity | undefined = other;
        while (link?.circling) {
            link = link.owner;
            if (link === owner) return true;
        }
        return false;
    }

    /** How much of a straight move, from 0 to 1, is clear of solid things. */
    function freePart(
        target: Entity,
        way: Point,
        others: readonly Entity[],
    ): number {
        const length = Math.sqrt(way.x * way.x + way.y * way.y);
        if (length === 0) return 1;
        let free = length;
        for (const other of others) {
            // Its own shields come along, so they can't be in its way.
            if (other === target || other.removed || circles(other, target))
                continue;
            const x = other.at.x - target.at.x;
            const y = other.at.y - target.at.y;
            const ahead = (x * way.x + y * way.y) / length;
            const reach = target.radius + other.radius;
            const core = joined(target.core, other.core);
            if (core) {
                const stop = stopAt(target, other) - 1e-9;
                const facing = gapTo({ x, y }, core);
                if (stop <= 0 || facing.x * way.x + facing.y * way.y <= 0)
                    continue;
                const along = { x: way.x / length, y: way.y / length };
                const far = castTo({ x, y }, along, core, stop);
                if (far !== undefined) free = Math.min(free, far);
                continue;
            }
            if (ahead <= 0 || ahead - reach >= free) continue;
            const aside = x * x + y * y - ahead * ahead;
            if (aside >= reach * reach) continue;
            // The sliver keeps rounding from holding what only brushes past.
            const stop = stopAt(target, other) - 1e-9;
            if (stop <= 0 || aside >= stop * stop) continue;
            free = Math.min(free, ahead - Math.sqrt(stop * stop - aside));
        }
        return Math.max(0, free) / length;
    }

    /** Keeps a push inside the arena, or no farther out than it already was. */
    function kept(entity: Entity, to: Point): Point {
        const { width, height, loops, loopsY } = spec.arena;
        const { at } = entity;
        const by = half(entity);
        return {
            x:
                loops === undefined
                    ? clamp(
                          to.x,
                          Math.min(by.x, at.x),
                          Math.max(width - by.x, at.x),
                      )
                    : to.x,
            y: loopsY
                ? to.y
                : clamp(
                      to.y,
                      Math.min(by.y, at.y),
                      Math.max(height - by.y, at.y),
                  ),
        };
    }

    /** Visits live pairs in spawn order; same-selector pairs appear once and removal is immediate. */
    function forEachPair(
        firstWanted: Selector,
        secondWanted: Selector,
        visit: (first: Entity, second: Entity) => void,
    ) {
        const seconds = entities.filter(({ traits }) =>
            traits.has(secondWanted),
        );
        for (const first of entities) {
            if (first.removed || !first.traits.has(firstWanted)) continue;
            for (const second of seconds) {
                if (first.removed) break;
                if (second.removed || first === second) continue;
                if (firstWanted === secondWanted && first.id > second.id)
                    continue;
                visit(first, second);
            }
        }
    }

    /**
     * Lets this tick's move touch walls, but not go into them. Pushing it back
     * out is the smoothest way along a bumpy wall. A long step could come out
     * on the far side, though, so that one stops at the wall and slides.
     */
    function stopAtWalls(target: Entity) {
        const { was, at, went } = target;
        const { radius } = target;
        const hits = new Set<Entity>();
        walked.set(target, hits);
        const walls = still.filter(
            (other) => inReach(target, other) && isWall(other, target),
        );
        const eased = easeOut(target, walls, hits);
        if (eased && isClear(target, eased, walls)) {
            // A short step stays put until the pushes, which end the same.
            if (went > radius) target.at = eased;
            return;
        }
        hits.clear();
        let from = was;
        let way = { x: at.x - was.x, y: at.y - was.y };
        for (let turn = 0; turn < WALL_TURNS; turn++) {
            const length = distance({ x: 0, y: 0 }, way);
            if (length < ROUNDING) break;
            let free = length;
            let hit: Entity | undefined;
            for (const wall of walls) {
                const x = wall.at.x - from.x;
                const y = wall.at.y - from.y;
                const core = joined(target.core, wall.core);
                if (core) {
                    const side = gapTo({ x, y }, core);
                    if (side.x * way.x + side.y * way.y <= ROUNDING) continue;
                    const far = castTo(
                        { x, y },
                        { x: way.x / length, y: way.y / length },
                        core,
                        radius + wall.radius - ROUNDING,
                    );
                    if (far === undefined || far >= free) continue;
                    free = Math.max(0, far);
                    hit = wall;
                    continue;
                }
                const ahead = (x * way.x + y * way.y) / length;
                // Rounding can leave a slide pointing a hair into its wall.
                if (ahead <= ROUNDING) continue;
                // A hair inside, so that the rules see them touching.
                const reach = radius + wall.radius - ROUNDING;
                const aside = x * x + y * y - ahead * ahead;
                if (aside >= reach * reach) continue;
                const stop = Math.max(
                    0,
                    ahead - Math.sqrt(reach * reach - aside),
                );
                if (stop >= free) continue;
                free = stop;
                hit = wall;
            }
            const part = free / length;
            from = { x: from.x + way.x * part, y: from.y + way.y * part };
            if (!hit) break;
            hits.add(hit);
            const { gap, x, y } = facingFrom(
                from,
                hit.at,
                joined(target.core, hit.core),
            );
            if (gap === 0) break;
            const rest = { x: way.x * (1 - part), y: way.y * (1 - part) };
            const into = rest.x * x + rest.y * y;
            // Along the wall, but never around its end outside the arena.
            const end = kept(target, {
                x: from.x + rest.x - x * into,
                y: from.y + rest.y - y * into,
            });
            way = { x: end.x - from.x, y: end.y - from.y };
        }
        if (hits.size > 0) target.at = from;
    }

    /**
     * Where a move ends once every wall has pushed it straight out, or nothing
     * if it is still inside one. Adds the walls it ended in to `hits`.
     */
    function easeOut(
        target: Entity,
        walls: readonly Entity[],
        hits: Set<Entity>,
    ): Point | undefined {
        const { radius } = target;
        let to = target.at;
        for (let pass = 0; pass < WALL_TURNS; pass++) {
            let inside = false;
            for (const wall of walls) {
                const reach = radius + wall.radius;
                const core = joined(target.core, wall.core);
                if (core) {
                    const facing = facingFrom(to, wall.at, core);
                    const into = reach - facing.gap;
                    if (into <= ROUNDING) continue;
                    if (facing.gap <= 0) return undefined;
                    hits.add(wall);
                    inside = true;
                    to = kept(target, {
                        x: to.x - facing.x * into,
                        y: to.y - facing.y * into,
                    });
                    continue;
                }
                const gap = distance(to, wall.at);
                if (gap >= reach - ROUNDING) continue;
                if (gap === 0) return undefined;
                hits.add(wall);
                inside = true;
                to = kept(target, {
                    x: wall.at.x + ((to.x - wall.at.x) / gap) * reach,
                    y: wall.at.y + ((to.y - wall.at.y) / gap) * reach,
                });
            }
            if (!inside) return to;
        }
        return undefined;
    }

    /**
     * Whether a straight move only brushes past walls. It may not take the
     * middle into one, nor squeeze between two that are too close together.
     */
    function isClear(
        { was, radius, core: own }: Entity,
        to: Point,
        walls: readonly Entity[],
    ): boolean {
        const x = to.x - was.x;
        const y = to.y - was.y;
        const long = x * x + y * y;
        const beside = new Set<number>();
        for (const { at, radius: its, core: other } of walls) {
            const core = joined(own, other);
            if (core && long > 0) {
                const length = Math.sqrt(long);
                const way = { x: x / length, y: y / length };
                const wall = { x: at.x - was.x, y: at.y - was.y };
                const near = (reach: number) =>
                    (castTo(wall, way, core, reach) ?? length) < length;
                if (near(its)) return false;
                if (near((radius + its) * SNUG))
                    beside.add(Math.sign(x * wall.y - y * wall.x));
                continue;
            }
            const ahead = (at.x - was.x) * x + (at.y - was.y) * y;
            const part = long === 0 ? 0 : clamp(ahead / long, 0, 1);
            const near = distance(at, {
                x: was.x + x * part,
                y: was.y + y * part,
            });
            if (near <= its) return false;
            if (near < (radius + its) * SNUG)
                beside.add(Math.sign(x * (at.y - was.y) - y * (at.x - was.x)));
        }
        return beside.size < 2;
    }

    /** Whether this tick's move could have touched something still. */
    function inReach(entity: Entity, other: Entity): boolean {
        const { was, went } = entity;
        const mine = half(entity);
        const its = half(other);
        return (
            !other.removed &&
            Math.abs(other.at.x - was.x) <= went + mine.x + its.x &&
            Math.abs(other.at.y - was.y) <= went + mine.y + its.y
        );
    }

    /** Whether one of the two is a wall that the other's move ran into. */
    function ranInto(first: Entity, second: Entity): boolean | undefined {
        const moving = first.went > 0 ? first : second;
        const wall = moving === first ? second : first;
        if (moving.went === 0 || wall.went > 0 || !inReach(moving, wall))
            return undefined;
        if (!isWall(wall, moving)) return undefined;
        if (!walked.has(moving)) stopAtWalls(moving);
        return walked.get(moving)?.has(wall);
    }

    /**
     * Runs effects where a fast pair met. Whatever left, bounced or was pushed
     * out stays there, and the rest goes on to where it was heading.
     */
    function touchInPassing(
        effects: readonly ContactEffect[],
        first: Entity,
        second: Entity,
    ) {
        const time = crossing(first, second);
        if (time === undefined) return false;
        const pair = [first, second].map((entity) => {
            const { at, flight } = entity;
            return { entity, at, flight, met: partway(entity, time) };
        });
        for (const { entity, met } of pair) entity.at = met;
        const facing = between(first, second);
        const others = shoves.length;
        applyEffects(effects, first, second, { facing });
        const stopped = new Set<Entity>();
        for (const shove of shoves.slice(others)) {
            shove.facing = facing;
            for (const { side, share = 1 } of shove.pushes)
                if (share) stopped.add(side === 'first' ? first : second);
        }
        for (const { entity, at, flight } of pair)
            if (
                !entity.removed &&
                !stopped.has(entity) &&
                entity.flight === flight
            )
                entity.at = at;
        return true;
    }

    /** How fast two things moved against each other in this tick, whatever has turned them since. */
    function meetingSpeed(first: Entity, second: Entity): number {
        return distance(
            { x: first.to.x - first.was.x, y: first.to.y - first.was.y },
            { x: second.to.x - second.was.x, y: second.to.y - second.was.y },
        );
    }

    function resolveContacts() {
        walked.clear();
        still = entities.filter(({ went }) => went === 0);
        const rules = spec.contacts.filter(
            (contact) =>
                (contact.state === undefined || contact.state === state) &&
                (contact.when === undefined || holds(contact.when)),
        );
        for (const contact of rules) {
            const solid = contact.effects.some(({ type }) => type === 'push');
            const { above = -1, atMost = Number.POSITIVE_INFINITY } =
                contact.speed ?? {};
            forEachPair(contact.first, contact.second, (first, second) => {
                if (contact.speed) {
                    const speed = meetingSpeed(first, second);
                    if (speed <= above || speed > atMost) return;
                }
                const stopped = solid
                    ? ranInto(first, second)
                    : walked.get(first)?.has(second) ||
                      walked.get(second)?.has(first) ||
                      undefined;
                const reach = first.radius + second.radius;
                // The length of the moves rules out nearly every pair cheaply.
                const passed =
                    stopped === undefined &&
                    first.went + second.went > reach &&
                    touchInPassing(contact.effects, first, second);
                if (!passed && (stopped || apart(first, second) <= reach))
                    applyEffects(contact.effects, first, second);
            });
        }
    }

    function resolveProximity() {
        for (const [rule, pairs] of near) {
            forEachPair(rule.first, rule.second, (first, second) => {
                const inRange = distance(first.at, second.at) <= rule.range;
                const seconds = pairs.get(first);
                if (inRange === (seconds?.has(second) ?? false)) return;
                if (inRange) {
                    if (seconds) seconds.add(second);
                    else pairs.set(first, new Set([second]));
                    applyEffects(rule.enter ?? [], first, second);
                } else {
                    seconds?.delete(second);
                    applyEffects(rule.leave ?? [], first, second);
                }
            });
        }
    }

    /** Forgets pairs that can no longer leave each other's range. */
    function forgetPairs() {
        for (const [rule, pairs] of near) {
            for (const [first, seconds] of pairs) {
                for (const second of seconds)
                    if (second.removed || !second.traits.has(rule.second))
                        seconds.delete(second);
                if (
                    first.removed ||
                    !first.traits.has(rule.first) ||
                    seconds.size === 0
                )
                    pairs.delete(first);
            }
        }
    }

    function runStatuses() {
        for (const entity of entities) {
            for (const { status, since } of entity.statuses.values()) {
                if (entity.removed) break;
                const { damage } = status;
                if (damage && (tick - since) % damage.every === 0)
                    hurt(entity, damage.amount);
            }
        }
    }

    /** Runs after all effects, so a birth first moves and touches on the next tick. */
    function placeBirths() {
        for (const { kind, from, flight } of born) {
            // A crowd can ask for far more births than there is room for, so
            // skip them before counting who is alive.
            if (from.generation >= mostInChain) continue;
            if (isFull()) break;
            bear(kind, from.at, flight, from, from.generation + 1);
        }
        born = [];
        depart();
    }

    /** Takes out what was removed, with everything it carried, and leaves drops. */
    function depart() {
        // Owners come first in the list, so one pass also reaches what theirs carry.
        for (const entity of entities)
            if (entity.owner?.removed) entity.removed ??= 'remove';
        for (const entity of entities.slice()) {
            const { at, kind, removed, generation } = entity;
            if (!removed) continue;
            left.push(entity);
            const drops = [...entity.statuses.values()].flatMap(
                ({ status }) => status.drops ?? [],
            );
            for (const drop of [...(kind.drops ?? []), ...drops]) {
                if (drop.on !== removed || !lucky(drop, entity.id)) continue;
                if ('counter' in drop) {
                    change(drop);
                    continue;
                }
                const { x, y } = drop.offset ?? { x: 0, y: 0 };
                bear(
                    drop.kind,
                    { x: at.x + x, y: at.y + y },
                    drop.velocity,
                    entity,
                    generation + 1,
                );
            }
        }
        entities = entities.filter((entity) => !entity.removed);
    }

    /** An aim at most 1 long, or nothing if it points nowhere. */
    function readAim(aim: Point | undefined): Point | undefined {
        if (!aim) return undefined;
        if (!Number.isFinite(aim.x) || !Number.isFinite(aim.y))
            throw new TypeError('An aim must be finite');
        // Scaled down first, so that squaring a huge aim can't overflow.
        const most = Math.max(1, Math.abs(aim.x), Math.abs(aim.y));
        const { x, y } = { x: aim.x / most, y: aim.y / most };
        const long = distance({ x: 0, y: 0 }, { x, y });
        if (long <= ROUNDING) return undefined;
        return { x: x / Math.max(1, long), y: y / Math.max(1, long) };
    }

    /** The command and its target, if the order would work now. */
    function read(order: Order) {
        const command = commands.get(order.command);
        if (!command)
            throw new TypeError(`Unknown command ${String(order.command)}`);
        const target = entities.find(({ id }) => id === order.target);
        const other =
            command.with === undefined
                ? target
                : entities.find(({ id }) => id === order.with);
        if (
            status !== 'running' ||
            !target ||
            target.removed ||
            !target.traits.has(command.target) ||
            !other ||
            (command.with !== undefined &&
                (other === target ||
                    other.removed ||
                    !other.traits.has(command.with))) ||
            (command.effects.some(({ type }) => type === 'swap') &&
                (target.circling || other.circling)) ||
            (command.state !== undefined && command.state !== state) ||
            (command.cost &&
                counters[command.cost.counter] <
                    command.cost.amount - ROUNDING) ||
            command.effects.some(
                (effect) =>
                    effect.type === 'launch' &&
                    ((effect.side === 'first' ? target : other).circling ||
                        !readAim(order.aim)),
            ) ||
            (command.effects.some(
                (effect) =>
                    effect.type === 'spawn' && effect.speed !== undefined,
            ) &&
                !readAim(order.aim))
        )
            return undefined;
        return { command, target, other };
    }

    /** Whether an order would work now, for a button that shows it. */
    function can(order: Order): boolean {
        return read(order) !== undefined;
    }

    /** One order per entity each tick, so a double tap can't pay twice. */
    function obey() {
        const busy = new Set<Entity>();
        for (const order of orders) {
            const found = read(order);
            if (!found || busy.has(found.target) || busy.has(found.other))
                continue;
            const { command, target, other } = found;
            busy.add(target).add(other);
            if (command.cost)
                counters[command.cost.counter] -= command.cost.amount;
            applyEffects(command.effects, target, other, {
                aim: readAim(order.aim),
            });
        }
        orders = [];
    }

    /** Gives an order, which runs in the next step if it still can. */
    function order(next: Order) {
        read(next); // Throws if the command has a wrong name.
        const { command, target, with: other, aim } = next;
        readAim(aim); // Throws here, not in the middle of a step.
        orders.push({
            command,
            target,
            ...(other !== undefined && { with: other }),
            ...(aim && { aim: { ...aim } }),
        });
    }

    /** Changes kinds. The last change wins, so an entity turns once a tick. */
    function turn() {
        const turns = new Map(
            turning.map(({ entity, kind }) => [entity, kind] as const),
        );
        for (const [entity, id] of turns) {
            // A touch that lasts asks again on every tick.
            if (entity.removed || entity.kind.id === id) continue;
            const kind = kinds[id];
            for (const rule of entity.kind.movement ?? [])
                entity.headings.delete(rule);
            const { health } = entity;
            const hurt =
                health === undefined ? 0 : (entity.kind.health ?? 0) - health;
            entity.kind = kind;
            refresh(entity);
            if (!entity.owner) bringInside(entity);
            // Damage carries over, but turning into something never kills or heals.
            entity.health =
                kind.health &&
                Math.min(
                    kind.health,
                    Math.max(Math.min(1, health ?? 1), kind.health - hurt),
                );
            entity.shooter = ready(kind.emitter);
            entity.expiresAt = kind.lifetime && tick + kind.lifetime;
            dropSlots(entity, undefined);
            equip(entity, kind.carries);
        }
        turning = [];
    }

    /**
     * Gives things an owner. One that is carried already stays where it is,
     * and one that touches a follower joins what that follower belongs to.
     */
    function join() {
        for (const { entity, to } of joining) {
            const owner = leaderOf(to);
            if (entity.removed || entity.owner || owner.removed) continue;
            if (owner === entity) continue;
            entity.owner = owner;
            entity.angle = Math.atan2(
                entity.at.y - owner.at.y,
                entity.at.x - owner.at.x,
            );
            fly(entity, undefined);
            // Owners come first in the list, so it goes last with all it carries.
            const moves = new Set(
                entities.filter((other) => isUnder(other, entity)),
            );
            entities = [
                ...entities.filter((other) => !moves.has(other)),
                ...moves,
            ];
        }
        joining = [];
    }

    /** What it belongs to in the end, or itself. */
    function leaderOf(entity: Entity): Entity {
        let leader = entity;
        while (leader.owner) leader = leader.owner;
        return leader;
    }

    function isUnder(entity: Entity, owner: Entity): boolean {
        let link: Entity | undefined = entity;
        while (link && link !== owner) link = link.owner;
        return link === owner;
    }

    /** Lets go of what a status, or with no status the kind, let it carry. */
    function dropSlots(entity: Entity, from: string | undefined) {
        for (const { status, held } of entity.slots)
            if (status === from && held) release(held);
        entity.slots = entity.slots.filter(({ status }) => status !== from);
    }

    /** Removes an entity and all it carries now, so limits stop counting them. */
    function release(entity: Entity) {
        entity.removed ??= 'remove';
        for (const { held } of entity.slots) if (held) release(held);
    }

    /** Ends a status, and with it whatever the status let the entity carry. */
    function end(entity: Entity, id: string) {
        for (const rule of statuses.get(id)?.movement ?? [])
            entity.headings.delete(rule);
        entity.statuses.delete(id);
        dropSlots(entity, id);
    }

    /** Applies and clears statuses in the order it was asked to, then ends those that ran out. */
    function updateStatuses() {
        const changed = new Set<Entity>();
        for (const { type, entity, status: id } of applied) {
            const status = statuses.get(id);
            if (!status || entity.removed) continue;
            if (type === 'clear') {
                end(entity, id);
                changed.add(entity);
                continue;
            }
            for (const cleared of status.clears ?? []) end(entity, cleared);
            // Keeping `since` lets damage tick on while a touch keeps renewing it.
            const had = entity.statuses.get(id);
            entity.statuses.set(id, {
                status,
                since: had?.since ?? tick,
                until: status.duration && tick + status.duration,
                shooter: had ? had.shooter : ready(status.emitter),
            });
            if (!had) equip(entity, status.carries, id);
            if (!had && status.reverses && entity.prowl)
                entity.prowl.back = true;
            changed.add(entity);
        }
        applied = [];
        for (const entity of entities) {
            for (const [id, { until }] of entity.statuses) {
                if (until === undefined || until > tick) continue;
                end(entity, id);
                changed.add(entity);
            }
        }
        for (const entity of changed) refresh(entity);
    }

    function runTimers() {
        for (const timer of spec.timers ?? []) {
            if (timer.state !== undefined && timer.state !== state) continue;
            const start = timer.state === undefined ? 0 : stateSince;
            const elapsed = tick - start - timer.at;
            const due =
                elapsed === 0 ||
                (timer.every !== undefined &&
                    elapsed > 0 &&
                    elapsed % timer.every === 0);
            if (!due) continue;
            const { target, effects } = timer;
            if (target === undefined) {
                for (const effect of effects)
                    if (
                        (effect.type === 'add' || effect.type === 'set') &&
                        lucky(effect)
                    )
                        change(effect);
                continue;
            }
            for (const entity of entities)
                if (!entity.removed && entity.traits.has(target))
                    applyEffects(effects, entity, entity);
        }
    }

    function holds(when: Outcome['when']): boolean {
        if (when.type === 'tick') return tick >= when.atLeast;
        if (when.type === 'state') return state === when.state;
        const total =
            when.type === 'count' ? count(when.of) : counters[when.counter];
        return when.comparison === 'at-least'
            ? total >= when.value - ROUNDING
            : total <= when.value + ROUNDING;
    }

    /**
     * Advances one tick and returns the new snapshot. A point in arena units
     * moves the pointer there, a `Stick` steers in its place, `null` lifts it,
     * and no argument leaves it as it was. A point that isn't finite throws a
     * `TypeError`. After a win or a loss it changes nothing.
     */
    function step(input?: Point | Stick | null): GameSnapshot {
        if (status !== 'running') return snapshot();
        if (input === null) pointer = undefined;
        else if (input !== undefined) {
            const { x, y } = 'way' in input ? input.way : input;
            if (!Number.isFinite(x) || !Number.isFinite(y))
                throw new TypeError('Pointer coordinates must be finite');
            const long = Math.max(1, Math.sqrt(x * x + y * y));
            pointer =
                'way' in input
                    ? { way: { x: x / long, y: y / long } }
                    : { x, y };
        }

        tick++;
        left = [];
        spawnScheduled();
        const moved = new Map<Entity, Point>();
        /** The last in each owner's line so far. */
        const tails = new Map<Entity, Entity>();
        barriers.clear();
        for (const entity of entities)
            moved.set(entity, nextPosition(entity, moved, tails));
        for (const [entity, at] of moved) {
            entity.at = at;
            entity.went = distance(entity.was, at);
            entity.to = at;
            const across = at.x - entity.was.x;
            if (Math.abs(across) > ROUNDING)
                entity.facing = across > 0 ? 1 : -1;
            const down = at.y - entity.was.y;
            // Owners come first in the list, so theirs is up to date.
            if (entity.fixed && entity.owner)
                entity.heading = entity.owner.heading;
            else Object.assign(entity, turned(entity, { x: across, y: down }));
        }
        for (const entity of entities) {
            coast(entity);
        }
        gather();
        for (const entity of entities) {
            if (entity.expiresAt === tick || isGone(entity))
                entity.removed = 'expire';
        }
        emit();
        obey();
        resolveContacts();
        resolveProximity();
        runStatuses();
        runTimers();
        resolvePushes();
        trade();
        turn();
        join();
        placeBirths();
        updateStatuses();
        // Again, for what ended statuses had let entities carry.
        depart();
        refill();
        forgetPairs();

        const transition = spec.transitions?.find(
            ({ from, to, when }) =>
                (from === undefined || from === state) &&
                to !== state &&
                holds(when),
        );
        if (transition) {
            state = transition.to;
            stateSince = tick;
            spawnForState();
        }

        const outcome = spec.outcomes.find(({ when }) => holds(when));
        if (outcome) status = outcome.result;
        return snapshot();
    }

    reset();
    return { step, reset, snapshot, order, can };
}
