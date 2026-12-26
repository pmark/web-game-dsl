/** What happened in a tick, as sound cues and bursts name it. */
import type { Departure, GameSnapshot } from './simulation.js';
import type { GameSpec, RemovalCause, Selector } from './spec.js';

/**
 * Something that can happen in a tick. Sounds and bursts both wait for these,
 * and `Cue` says what each value of `on` means.
 *
 * @plain
 */
export type Moment = Readonly<{
    /**
     * What happens. `spawn`, `hurt`, `heal`, `defeat`, `expire`, `remove` and
     * `status` come to an entity. `counter`, `state`, `won` and `lost` come to
     * the whole run.
     */
    on:
        | 'spawn'
        | 'hurt'
        | 'heal'
        | RemovalCause
        | 'status'
        | 'counter'
        | 'state'
        | 'won'
        | 'lost';
    /** To whom, as a kind or tag. Needed for what happens to an entity. */
    who?: Selector;
    /** Which status begins, when `on` is `status`. */
    status?: string;
    /** Which counter goes up, when `on` is `counter`. */
    counter?: string;
    /** Which state is entered, when `on` is `state`. */
    state?: string;
}>;

type Entity = GameSnapshot['entities'][number] | Departure;

/** The field each kind of moment needs besides `on`. */
const NEEDS = {
    spawn: 'who',
    hurt: 'who',
    heal: 'who',
    defeat: 'who',
    expire: 'who',
    remove: 'who',
    status: 'status',
    counter: 'counter',
    state: 'state',
    won: undefined,
    lost: undefined,
} as const satisfies Record<Moment['on'], string | undefined>;

/**
 * Reports what is wrong and where, by throwing.
 *
 * @plain
 */
export type Report = (path: string, expected: string) => never;

/**
 * Makes a check that calls `invalid` for a moment that is malformed, or names
 * something the spec doesn't have. `extra` lists the other fields it may hold.
 */
export function checkMoments(spec: GameSpec, invalid: Report) {
    const names = {
        who: new Set(
            [...spec.kinds, ...(spec.statuses ?? [])].flatMap(
                ({ tags }) => tags ?? [],
            ),
        ),
        status: new Set(spec.statuses?.map(({ id }) => id)),
        counter: new Set(Object.keys(spec.counters)),
        state: new Set(spec.states),
    };
    for (const { id } of spec.kinds) names.who.add(id);
    return (moment: Moment, path: string, extra: readonly string[]) => {
        if (!moment) invalid(path, 'a cue');
        const { on, who } = moment;
        if (!Object.hasOwn(NEEDS, on))
            invalid(`${path}.on`, Object.keys(NEEDS).join(' or '));
        const field = NEEDS[on];
        const allowed = [
            'on',
            ...extra,
            ...(field ? [field] : []),
            ...(on === 'status' ? ['who'] : []),
        ];
        for (const key of Object.keys(moment))
            if (!allowed.includes(key))
                invalid(
                    `${path}.${key}`,
                    `one of these fields: ${allowed.join()}`,
                );
        for (const key of ['who', 'status', 'counter', 'state'] as const) {
            const value = moment[key];
            if (value === undefined && key !== field) continue;
            if (value === undefined || !names[key].has(value))
                invalid(
                    `${path}.${key}`,
                    `a ${
                        key === 'who' ? 'kind or tag' : key
                    } in the spec, not "${value}"`,
                );
        }
        if (on !== 'hurt' && on !== 'heal' && on !== 'defeat') return;
        // A status can give its tag to any kind.
        const granted = spec.statuses?.some(
            ({ tags }) => who !== undefined && tags?.includes(who),
        );
        const living = spec.kinds.some(
            ({ id, tags, health }) =>
                health !== undefined &&
                who !== undefined &&
                (id === who || tags?.includes(who)),
        );
        if (!granted && !living)
            invalid(`${path}.who`, `something with health, not "${who}"`);
    };
}

/**
 * Looks up what happened between two snapshots. `happened` says whether a moment
 * came, `whose` lists the entities it came to, and `matching` lists the living
 * that match a kind or tag.
 */
export function readMoments(
    spec: GameSpec,
    before: GameSnapshot,
    after: GameSnapshot,
) {
    const tags = new Map(
        [...spec.kinds, ...(spec.statuses ?? [])].map(({ id, tags }) => [
            id,
            tags ?? [],
        ]),
    );
    const matches = (entity: Entity, who?: Selector) =>
        who === undefined ||
        entity.kind === who ||
        [entity.kind, ...(entity.statuses ?? [])].some((id) =>
            tags.get(id)?.includes(who),
        );
    const old = new Map(before.entities.map((entity) => [entity.id, entity]));
    const left = after.left ?? [];
    const born = [...after.entities, ...left].filter(({ id }) => !old.has(id));

    /** The entities that a moment came to. Empty for one that comes to the whole run. */
    function whose({ on, who, status = '' }: Moment): readonly Entity[] {
        switch (on) {
            case 'spawn':
                return born.filter((entity) => matches(entity, who));
            case 'hurt':
            case 'heal':
                return after.entities.filter((entity) => {
                    const health = old.get(entity.id)?.health;
                    if (health === undefined || entity.health === undefined)
                        return false;
                    const change = entity.health - health;
                    return (
                        (on === 'hurt' ? change < 0 : change > 0) &&
                        matches(entity, who)
                    );
                });
            case 'status':
                return after.entities.filter(
                    (entity) =>
                        entity.statuses?.includes(status) &&
                        !old.get(entity.id)?.statuses?.includes(status) &&
                        matches(entity, who),
                );
            case 'defeat':
            case 'expire':
            case 'remove':
                return left.filter(
                    (entity) => entity.cause === on && matches(entity, who),
                );
            default:
                return [];
        }
    }

    /** Whether a moment came. */
    function happened(moment: Moment): boolean {
        const { on, counter = '', state } = moment;
        if (on === 'counter')
            return after.counters[counter] > before.counters[counter];
        if (on === 'state')
            return after.state === state && before.state !== state;
        if (on === 'won' || on === 'lost')
            return after.status === on && before.status !== on;
        return whose(moment).length > 0;
    }

    return {
        happened,
        whose,
        /** Everything alive that matches a kind or tag. */
        matching: (who: Selector): readonly Entity[] =>
            after.entities.filter((entity) => matches(entity, who)),
    };
}
