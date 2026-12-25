// A TypeScript copy of pmark/arcadia-lab experiments/_lab/behavior-proof-spec.mjs
// (Lab commit 2eadf24). It turns the Lab's authoring units (seconds,
// pixels per second, `recipes`) into GameSpec v1. `scripts/lab-parity.mjs`
// replays the same traces on the Lab's own copy, so keep the two in step.

export const tickRate = 60;

type Motion = Readonly<{
    kind: string;
    speed: number;
    target?: string;
    within?: number;
}>;

export type LabSpec = Readonly<{
    width: number;
    height: number;
    seconds: number;
    counters: Record<string, number>;
    recipes: Record<
        string,
        Readonly<{
            radius: number;
            motion?: readonly Motion[];
            lifetime?: number;
            emits?: Readonly<{
                target: string;
                projectile: string;
                range: number;
                cooldown: number;
                speed: number;
            }>;
        }>
    >;
    spawns: readonly Readonly<{
        recipe: string;
        at: readonly number[];
        after?: number;
    }>[];
    contacts: readonly Readonly<{
        actor: string;
        target: string;
        counter: string;
        delta: number;
        remove: readonly string[];
    }>[];
    proximity?: unknown;
    outcomes: readonly Readonly<{
        result: string;
        counter?: string;
        atLeast?: number;
        atMost?: number;
        timeUp?: boolean;
    }>[];
}>;

const ticks = (seconds: number) => Math.round(seconds * tickRate);
const speedPerTick = (speed: number) => speed / tickRate;

function toMovement(rule: Motion, arenaRange: number) {
    const speed = speedPerTick(rule.speed);
    if (rule.kind === 'pointer') return { type: 'pointer', speed };
    if (rule.kind === 'patrol') return { type: 'patrol', axis: 'x', speed };
    return {
        type: rule.kind,
        target: rule.target,
        range: rule.within ?? arenaRange,
        speed,
    };
}

export function toGameSpec(spec: LabSpec) {
    const { width, height, seconds, recipes, counters } = spec;
    const arenaRange = Math.hypot(width, height);
    return {
        version: 1,
        arena: { width, height },
        counters,
        kinds: Object.entries(recipes).map(([id, recipe]) => {
            const kind: Record<string, unknown> = { id, radius: recipe.radius };
            if (recipe.motion)
                kind.movement = recipe.motion.map((rule) =>
                    toMovement(rule, arenaRange),
                );
            if (recipe.lifetime !== undefined)
                kind.lifetime = ticks(recipe.lifetime);
            if (recipe.emits) {
                const { target, projectile, range, cooldown, speed } =
                    recipe.emits;
                kind.emitter = {
                    kind: projectile,
                    cooldown: ticks(cooldown),
                    aim: { target, range, speed: speedPerTick(speed) },
                };
            }
            return kind;
        }),
        spawns: spec.spawns.map(({ recipe, at: [x, y], after = 0 }) => ({
            kind: recipe,
            at: { x, y },
            tick: ticks(after),
        })),
        contacts: spec.contacts.map(
            ({ actor, target, counter, delta, remove }) => ({
                first: actor,
                second: target,
                effects: [
                    { type: 'add', counter, amount: delta },
                    ...remove.map((side) => ({
                        type: 'remove',
                        side: side === 'actor' ? 'first' : 'second',
                    })),
                ],
            }),
        ),
        ...(spec.proximity === undefined ? {} : { proximity: spec.proximity }),
        outcomes: spec.outcomes.map(
            ({ counter, atLeast, atMost, timeUp, result }) => ({
                result: result === 'win' ? 'won' : 'lost',
                when: timeUp
                    ? { type: 'tick', atLeast: ticks(seconds) }
                    : {
                          type: 'counter',
                          counter,
                          comparison:
                              atLeast === undefined ? 'at-most' : 'at-least',
                          value: atLeast ?? atMost,
                      },
            }),
        ),
    };
}
