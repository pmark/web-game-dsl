import {
    type ContactEffect,
    type EntityKind,
    type Outcome,
    type Point,
    type Proximity,
    type RemovalCause,
    type Selector,
    type Spawn,
    type Status,
    type TargetPolicy,
    parseGameSpec,
} from './spec.js';

type Entity = {
    id: number;
    kind: EntityKind;
    at: Point;
    health?: number;
    patrolDirection?: number;
    flight?: Point;
    nextEmission?: number;
    expiresAt?: number;
    /** Set once, by whatever removes the entity first in its last tick. */
    removed?: RemovalCause;
    /** How many births in a row led here. Scheduled entities start at 0. */
    generation: number;
    /** Statuses it has now, in the order they were applied. */
    statuses: Map<string, { status: Status; since: number; until?: number }>;
    /** Every selector that matches it now: its kind, its tags and its statuses' tags. */
    traits: ReadonlySet<string>;
};

export type GameSnapshot = Readonly<{
    tick: number;
    status: 'running' | 'won' | 'lost';
    /** Present only when the spec declares `states`. */
    state?: string;
    counters: Readonly<Record<string, number>>;
    entities: readonly Readonly<{
        id: number;
        kind: string;
        radius: number;
        at: Point;
        /** Present only for kinds that declare `health`. */
        health?: number;
        /** Present only while it has a status, in the order they were applied. */
        statuses?: readonly string[];
    }>[];
}>;

function distance(first: Point, second: Point): number {
    return Math.hypot(second.x - first.x, second.y - first.y);
}

function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}

function approach(from: Point, to: Point, speed: number): Point {
    const gap = distance(from, to);
    if (gap <= speed) return to;
    return {
        x: from.x + ((to.x - from.x) / gap) * speed,
        y: from.y + ((to.y - from.y) / gap) * speed,
    };
}

export function createSimulation(data: unknown) {
    const spec = parseGameSpec(data);
    const kinds = Object.fromEntries(spec.kinds.map((kind) => [kind.id, kind]));
    const statuses = new Map(
        spec.statuses?.map((status) => [status.id, status]),
    );
    const kindTraits = new Map(
        spec.kinds.map((kind) => [
            kind.id,
            new Set([kind.id, ...(kind.tags ?? [])]),
        ]),
    );
    const scheduled = new Map<number, Spawn[]>();
    for (const spawn of spec.spawns) {
        const group = scheduled.get(spawn.tick);
        if (group) group.push(spawn);
        else scheduled.set(spawn.tick, [spawn]);
    }

    let tick: number;
    let status: GameSnapshot['status'];
    let state: string | undefined;
    let nextId: number;
    let entities: Entity[];
    let counters: Record<string, number>;
    let pointer: Point | undefined;
    /** Pairs currently inside each proximity rule's range, keyed by rule and IDs. */
    let near: Map<
        string,
        Readonly<{ rule: Proximity; first: Entity; second: Entity }>
    >;
    /** Effects that wait for the end of the tick, so their order cannot matter within it. */
    let applied: { entity: Entity; status: string }[];
    let born: { kind: string; from: Entity }[];

    function traitsOf(entity: Entity): ReadonlySet<string> {
        const traits =
            kindTraits.get(entity.kind.id) ?? new Set([entity.kind.id]);
        if (entity.statuses.size === 0) return traits;
        return new Set([
            ...traits,
            ...[...entity.statuses.values()].flatMap(
                ({ status }) => status.tags ?? [],
            ),
        ]);
    }

    function add(kindId: string, at: Point, flight?: Point, generation = 0) {
        const kind = kinds[kindId];
        entities.push({
            id: nextId++,
            kind,
            at: inside(at, kind.radius),
            health: kind.health,
            flight: flight && { ...flight },
            nextEmission: kind.emitter && tick + kind.emitter.cooldown,
            expiresAt: kind.lifetime && tick + kind.lifetime,
            generation,
            statuses: new Map(),
            traits: kindTraits.get(kindId) ?? new Set([kindId]),
        });
    }

    /** Adds an entity that came from another one, unless a limit forbids it. */
    function bear(
        kindId: string,
        at: Point,
        flight: Point | undefined,
        generation: number,
    ) {
        const { entities: most = Number.POSITIVE_INFINITY, chain } =
            spec.limits ?? {};
        if (chain !== undefined && generation > chain) return;
        if (entities.filter(({ removed }) => !removed).length >= most) return;
        add(kindId, at, flight, generation);
    }

    function spawnScheduled() {
        for (const spawn of scheduled.get(tick) ?? [])
            add(spawn.kind, spawn.at, spawn.velocity);
    }

    function snapshot(): GameSnapshot {
        return {
            tick,
            status,
            ...(state === undefined ? {} : { state }),
            counters: { ...counters },
            entities: entities.map(({ id, kind, at, health, statuses }) => ({
                id,
                kind: kind.id,
                radius: kind.radius,
                at: { ...at },
                ...(health === undefined ? {} : { health }),
                ...(statuses.size === 0
                    ? {}
                    : { statuses: [...statuses.keys()] }),
            })),
        };
    }

    function reset(): GameSnapshot {
        tick = 0;
        status = 'running';
        state = spec.states?.[0];
        nextId = 1;
        entities = [];
        counters = { ...spec.counters };
        pointer = undefined;
        near = new Map();
        applied = [];
        born = [];
        spawnScheduled();
        return snapshot();
    }

    function inside(at: Point, radius: number): Point {
        return {
            x: clamp(at.x, radius, spec.arena.width - radius),
            y: clamp(at.y, radius, spec.arena.height - radius),
        };
    }

    /** Finds a live target matching `wanted` within `range`, iterating in spawn order. */
    function select(
        entity: Entity,
        wanted: Selector,
        range: number,
        policy: TargetPolicy = 'nearest',
    ) {
        let target: Entity | undefined;
        let gap = Number.POSITIVE_INFINITY;
        for (const other of entities) {
            if (entity === other || other.removed || !other.traits.has(wanted))
                continue;
            const candidate = distance(entity.at, other.at);
            if (candidate > range) continue;
            if (policy === 'first') return { target: other, gap: candidate };
            if (candidate < gap) {
                target = other;
                gap = candidate;
            }
        }
        return { target, gap };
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
            const emitter = entity.kind.emitter;
            if (
                entity.removed ||
                !emitter ||
                entity.nextEmission === undefined ||
                entity.nextEmission > tick
            )
                continue;
            let flight: Point | undefined;
            if (emitter.aim) {
                const { aim } = emitter;
                const { target } = select(
                    entity,
                    aim.target,
                    aim.range,
                    aim.select,
                );
                if (!target) continue;
                flight = launchVelocity(entity.at, target.at, aim.speed);
            }
            bear(emitter.kind, entity.at, flight, entity.generation);
            entity.nextEmission = tick + emitter.cooldown;
        }
    }

    function nextPosition(entity: Entity): Point {
        const { at, kind } = entity;
        let pace = 1;
        for (const { status } of entity.statuses.values())
            pace *= status.speed ?? 1;
        for (const rule of kind.movement ?? []) {
            if (rule.type === 'pointer') {
                if (pointer)
                    return approach(
                        at,
                        inside(pointer, kind.radius),
                        rule.speed * pace,
                    );
                continue;
            }
            if (rule.type === 'patrol') {
                const extent =
                    rule.axis === 'x' ? spec.arena.width : spec.arena.height;
                const span = extent - 2 * kind.radius;
                const period = 2 * span;
                const offset = at[rule.axis] - kind.radius;
                const direction =
                    entity.patrolDirection ?? Math.sign(rule.speed);
                const phase = direction > 0 ? offset : period - offset;
                const next =
                    (phase + ((Math.abs(rule.speed) * pace) % period)) % period;
                entity.patrolDirection = next < span ? 1 : -1;
                return {
                    ...at,
                    [rule.axis]: kind.radius + Math.min(next, period - next),
                };
            }

            const { target, gap } = select(
                entity,
                rule.target,
                rule.range,
                rule.select,
            );
            if (!target) continue;
            if (rule.type === 'seek')
                return inside(
                    approach(at, target.at, rule.speed * pace),
                    kind.radius,
                );
            const x = gap === 0 ? 1 : (at.x - target.at.x) / gap;
            const y = gap === 0 ? 0 : (at.y - target.at.y) / gap;
            return inside(
                {
                    x: at.x + x * rule.speed * pace,
                    y: at.y + y * rule.speed * pace,
                },
                kind.radius,
            );
        }
        // v1 flight is unbounded: shots may leave the arena (use `lifetime` to retire them).
        const flight = entity.flight;
        return flight ? { x: at.x + flight.x, y: at.y + flight.y } : at;
    }

    /** A tag can match kinds without health. Damage passes over those. */
    function hurt(target: Entity, amount: number) {
        if (target.health === undefined) return;
        target.health -= amount;
        if (target.health <= 0) target.removed = 'defeat';
    }

    function applyEffects(
        effects: readonly ContactEffect[],
        first: Entity,
        second: Entity,
    ) {
        for (const effect of effects) {
            if (effect.type === 'add') {
                counters[effect.counter] += effect.amount;
                continue;
            }
            const [target, other] =
                effect.side === 'first' ? [first, second] : [second, first];
            if (target.removed) continue;
            switch (effect.type) {
                case 'remove':
                    target.removed = 'remove';
                    break;
                case 'damage':
                    hurt(target, effect.amount);
                    break;
                case 'apply':
                    applied.push({ entity: target, status: effect.status });
                    break;
                case 'spawn':
                    born.push({ kind: effect.kind, from: target });
                    break;
                case 'heal':
                    if (target.health === undefined) break;
                    target.health = Math.min(
                        target.kind.health ?? 0,
                        target.health + effect.amount,
                    );
                    break;
                case 'bounce': {
                    const { axis } = effect;
                    const velocity = target.flight?.[axis] ?? 0;
                    const toward = other.at[axis] - target.at[axis];
                    // Reflect only incoming motion, so a persistent overlap cannot toggle it back.
                    if (target.flight && velocity * toward > 0)
                        target.flight = { ...target.flight, [axis]: -velocity };
                    break;
                }
            }
        }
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

    function resolveContacts() {
        for (const contact of spec.contacts) {
            if (contact.state !== undefined && contact.state !== state)
                continue;
            forEachPair(contact.first, contact.second, (first, second) => {
                if (
                    distance(first.at, second.at) <=
                    first.kind.radius + second.kind.radius
                )
                    applyEffects(contact.effects, first, second);
            });
        }
    }

    function resolveProximity() {
        spec.proximity?.forEach((rule, index) => {
            forEachPair(rule.first, rule.second, (first, second) => {
                const key = `${index}:${first.id}:${second.id}`;
                const inRange = distance(first.at, second.at) <= rule.range;
                if (inRange && !near.has(key)) {
                    near.set(key, { rule, first, second });
                    applyEffects(rule.enter ?? [], first, second);
                } else if (!inRange && near.has(key)) {
                    near.delete(key);
                    applyEffects(rule.leave ?? [], first, second);
                }
            });
        });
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
        for (const { kind, from } of born)
            bear(kind, from.at, undefined, from.generation + 1);
        born = [];
        for (const entity of entities.slice()) {
            const { at, kind, removed, generation } = entity;
            if (!removed) continue;
            const drops = [...entity.statuses.values()].flatMap(
                ({ status }) => status.drops ?? [],
            );
            for (const drop of [...(kind.drops ?? []), ...drops]) {
                if (drop.on !== removed) continue;
                const { x, y } = drop.offset ?? { x: 0, y: 0 };
                bear(
                    drop.kind,
                    { x: at.x + x, y: at.y + y },
                    drop.velocity,
                    generation + 1,
                );
            }
        }
    }

    /** Starts or renews the statuses applied this tick, then ends those that ran out. */
    function updateStatuses() {
        const changed = new Set<Entity>();
        for (const { entity, status: id } of applied) {
            const status = statuses.get(id);
            if (!status || entity.removed) continue;
            for (const cleared of status.clears ?? [])
                entity.statuses.delete(cleared);
            // Keeping `since` lets damage tick on while a touch keeps renewing it.
            entity.statuses.set(id, {
                status,
                since: entity.statuses.get(id)?.since ?? tick,
                until: status.duration && tick + status.duration,
            });
            changed.add(entity);
        }
        applied = [];
        for (const entity of entities) {
            for (const [id, { until }] of entity.statuses) {
                if (until === undefined || until > tick) continue;
                entity.statuses.delete(id);
                changed.add(entity);
            }
        }
        for (const entity of changed) entity.traits = traitsOf(entity);
    }

    function runTimers() {
        for (const timer of spec.timers ?? []) {
            const elapsed = tick - timer.at;
            const due =
                elapsed === 0 ||
                (timer.every !== undefined &&
                    elapsed > 0 &&
                    elapsed % timer.every === 0);
            if (!due) continue;
            for (const effect of timer.effects)
                counters[effect.counter] += effect.amount;
        }
    }

    function holds(when: Outcome['when']): boolean {
        if (when.type === 'tick') return tick >= when.atLeast;
        if (when.type === 'state') return state === when.state;
        const total = counters[when.counter];
        return when.comparison === 'at-least'
            ? total >= when.value
            : total <= when.value;
    }

    function step(input?: Point | null): GameSnapshot {
        if (status !== 'running') return snapshot();
        if (input === null) pointer = undefined;
        else if (input !== undefined) {
            if (!Number.isFinite(input.x) || !Number.isFinite(input.y))
                throw new TypeError('Pointer coordinates must be finite');
            pointer = { x: input.x, y: input.y };
        }

        tick++;
        spawnScheduled();
        const positions = entities.map(nextPosition);
        entities.forEach((entity, index) => {
            entity.at = positions[index];
        });
        for (const entity of entities) {
            if (entity.expiresAt === tick) entity.removed = 'expire';
        }
        emit();
        resolveContacts();
        resolveProximity();
        runStatuses();
        runTimers();
        placeBirths();
        entities = entities.filter((entity) => !entity.removed);
        updateStatuses();
        for (const [key, { rule, first, second }] of near) {
            if (
                first.removed ||
                second.removed ||
                !first.traits.has(rule.first) ||
                !second.traits.has(rule.second)
            )
                near.delete(key);
        }

        const transition = spec.transitions?.find(
            ({ from, to, when }) =>
                (from === undefined || from === state) &&
                to !== state &&
                holds(when),
        );
        if (transition) state = transition.to;

        const outcome = spec.outcomes.find(({ when }) => holds(when));
        if (outcome) status = outcome.result;
        return snapshot();
    }

    reset();
    return { step, reset, snapshot };
}
