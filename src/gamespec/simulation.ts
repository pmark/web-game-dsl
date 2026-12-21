import {
    parseGameSpec,
    type EntityKind,
    type Point,
    type Spawn,
} from './spec.js';

type Entity = {
    id: number;
    kind: EntityKind;
    at: Point;
    patrolDirection?: number;
    nextEmission?: number;
    removed: boolean;
};

export type GameSnapshot = Readonly<{
    tick: number;
    status: 'running' | 'won' | 'lost';
    counters: Readonly<Record<string, number>>;
    entities: readonly Readonly<{
        id: number;
        kind: string;
        radius: number;
        at: Point;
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
    const scheduled = new Map<number, Spawn[]>();
    for (const spawn of spec.spawns) {
        const group = scheduled.get(spawn.tick);
        if (group) group.push(spawn);
        else scheduled.set(spawn.tick, [spawn]);
    }

    let tick: number;
    let status: GameSnapshot['status'];
    let nextId: number;
    let entities: Entity[];
    let counters: Record<string, number>;
    let pointer: Point | undefined;

    function add(kindId: string, at: Point) {
        const kind = kinds[kindId];
        entities.push({
            id: nextId++,
            kind,
            at: inside(at, kind.radius),
            removed: false,
            nextEmission: kind.emitter && tick + kind.emitter.cooldown,
        });
    }

    function spawnScheduled() {
        for (const spawn of scheduled.get(tick) ?? [])
            add(spawn.kind, spawn.at);
    }

    function snapshot(): GameSnapshot {
        return {
            tick,
            status,
            counters: { ...counters },
            entities: entities.map(({ id, kind, at }) => ({
                id,
                kind: kind.id,
                radius: kind.radius,
                at: { ...at },
            })),
        };
    }

    function reset(): GameSnapshot {
        tick = 0;
        status = 'running';
        nextId = 1;
        entities = [];
        counters = { ...spec.counters };
        pointer = undefined;
        spawnScheduled();
        return snapshot();
    }

    function inside(at: Point, radius: number): Point {
        return {
            x: clamp(at.x, radius, spec.arena.width - radius),
            y: clamp(at.y, radius, spec.arena.height - radius),
        };
    }

    function nextPosition(entity: Entity): Point {
        const { at, kind } = entity;
        for (const rule of kind.movement ?? []) {
            if (rule.type === 'pointer') {
                if (pointer)
                    return approach(
                        at,
                        inside(pointer, kind.radius),
                        rule.speed,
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
                const next = (phase + (Math.abs(rule.speed) % period)) % period;
                entity.patrolDirection = next < span ? 1 : -1;
                return {
                    ...at,
                    [rule.axis]: kind.radius + Math.min(next, period - next),
                };
            }

            let target: Entity | undefined;
            let gap = Number.POSITIVE_INFINITY;
            for (const other of entities) {
                if (other === entity || other.kind.id !== rule.target) continue;
                const candidate = distance(at, other.at);
                if (candidate <= rule.range && candidate < gap) {
                    target = other;
                    gap = candidate;
                }
            }
            if (!target) continue;
            if (rule.type === 'seek')
                return inside(approach(at, target.at, rule.speed), kind.radius);
            const x = gap === 0 ? 1 : (at.x - target.at.x) / gap;
            const y = gap === 0 ? 0 : (at.y - target.at.y) / gap;
            return inside(
                { x: at.x + x * rule.speed, y: at.y + y * rule.speed },
                kind.radius,
            );
        }
        return at;
    }

    function resolveContacts() {
        for (const contact of spec.contacts) {
            for (const first of entities) {
                if (first.removed || first.kind.id !== contact.first) continue;
                for (const second of entities) {
                    if (first.removed) break;
                    if (
                        second.removed ||
                        second.kind.id !== contact.second ||
                        first === second
                    )
                        continue;
                    if (
                        contact.first === contact.second &&
                        first.id > second.id
                    )
                        continue;
                    if (
                        distance(first.at, second.at) >
                        first.kind.radius + second.kind.radius
                    )
                        continue;

                    for (const effect of contact.effects) {
                        if (effect.type === 'add') {
                            counters[effect.counter] += effect.amount;
                        } else {
                            const removed =
                                effect.side === 'first' ? first : second;
                            removed.removed = true;
                        }
                    }
                }
            }
        }
        entities = entities.filter((entity) => !entity.removed);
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
        for (const entity of entities.slice()) {
            if (entity.kind.emitter && entity.nextEmission === tick) {
                const { kind, cooldown } = entity.kind.emitter;
                add(kind, entity.at);
                entity.nextEmission = tick + cooldown;
            }
        }
        resolveContacts();

        const outcome = spec.outcomes.find(({ when }) => {
            if (when.type === 'tick') return tick >= when.atLeast;
            const total = counters[when.counter];
            return when.comparison === 'at-least'
                ? total >= when.value
                : total <= when.value;
        });
        if (outcome) status = outcome.result;
        return snapshot();
    }

    reset();
    return { step, reset, snapshot };
}
