import type { GameSnapshot } from './simulation.js';

type Entity = GameSnapshot['entities'][number];

const label = ({ kind, id }: Entity) => `${kind}#${id}`;

/**
 * Describes what changed between two snapshots as short, stable phrases:
 * births (`+kind#id`), removals (`-kind#id`), changes of kind
 * (`kind#id→other`), health, statuses
 * (`kind#id +burning`), counters, state and the run's status. Renderers and
 * tests use it as a compact tick trace.
 */
export function describeChanges(
    previous: GameSnapshot,
    next: GameSnapshot,
): string[] {
    const changes: string[] = [];
    const before = new Map(
        previous.entities.map((entity) => [entity.id, entity]),
    );
    const after = new Set(next.entities.map(({ id }) => id));
    for (const entity of next.entities) {
        const old = before.get(entity.id);
        if (!old) {
            changes.push(`+${label(entity)}`);
            continue;
        }
        if (old.kind !== entity.kind)
            changes.push(`${label(old)}→${entity.kind}`);
        if (old.health !== entity.health)
            changes.push(`${label(entity)} hp ${old.health}→${entity.health}`);
        const had = old.statuses ?? [];
        const has = entity.statuses ?? [];
        for (const status of has)
            if (!had.includes(status))
                changes.push(`${label(entity)} +${status}`);
        for (const status of had)
            if (!has.includes(status))
                changes.push(`${label(entity)} -${status}`);
    }
    for (const entity of previous.entities) {
        if (!after.has(entity.id)) changes.push(`-${label(entity)}`);
    }
    for (const [counter, value] of Object.entries(next.counters)) {
        const old = previous.counters[counter];
        if (old !== value) changes.push(`${counter} ${old}→${value}`);
    }
    if (previous.state !== next.state)
        changes.push(`state ${previous.state}→${next.state}`);
    if (previous.status !== next.status) changes.push(next.status);
    return changes;
}

/**
 * Steps once for each of `inputs`, passing it to `step`, and returns a
 * `tick: changes` line for every tick that changed something.
 */
export function traceTicks(
    sim: Readonly<{
        snapshot(): GameSnapshot;
        step(input?: Readonly<{ x: number; y: number }> | null): GameSnapshot;
    }>,
    inputs: readonly (Readonly<{ x: number; y: number }> | null | undefined)[],
): string[] {
    const lines: string[] = [];
    let previous = sim.snapshot();
    for (const input of inputs) {
        const next = sim.step(input);
        const changes = describeChanges(previous, next);
        if (changes.length > 0)
            lines.push(`${next.tick}: ${changes.join(', ')}`);
        previous = next;
    }
    return lines;
}
