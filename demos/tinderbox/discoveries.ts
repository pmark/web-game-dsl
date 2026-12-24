/**
 * Combinations worth noticing. No rule in `game.ts` mentions any of them: each
 * `seen` only recognises, from two snapshots, that one just happened.
 */
import type { GameSnapshot } from '../../src/gamespec/simulation.js';

type Entity = GameSnapshot['entities'][number];
type Discovery = Readonly<{
    id: string;
    label: string;
    why: string;
    seen(before: GameSnapshot, after: GameSnapshot): boolean;
}>;

const has = (entity: Entity, status: string) =>
    entity.statuses?.includes(status) ?? false;

const touching = (a: Entity, b: Entity) =>
    Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) <= a.radius + b.radius;

/** Entities that gained `status` this tick, as they are now. */
function gained(before: GameSnapshot, after: GameSnapshot, status: string) {
    const old = new Map(before.entities.map((entity) => [entity.id, entity]));
    return after.entities.filter((entity) => {
        const was = old.get(entity.id);
        return has(entity, status) && !(was && has(was, status));
    });
}

const caught = (kind: string) => (before: GameSnapshot, after: GameSnapshot) =>
    gained(before, after, 'burning').some((entity) => entity.kind === kind);

export const discoveries: readonly Discovery[] = [
    {
        id: 'beetle',
        label: 'A fireproof beetle caught fire',
        why: 'Beetles don’t burn, but oil does, and oil sticks.',
        seen: caught('beetle'),
    },
    {
        id: 'moth',
        label: 'A moth flew into a flame',
        why: 'Moths chase anything hot, including each other.',
        seen: caught('moth'),
    },
    {
        id: 'carried',
        label: 'An enemy carried fire to another',
        why: 'Whatever burns is hot, and hot things light flammable ones.',
        seen: (before, after) =>
            gained(before, after, 'burning').some(
                (entity) =>
                    entity.kind !== 'oil' &&
                    after.entities.every(
                        (other) =>
                            ![
                                'brazier',
                                'bolt',
                                'blast',
                                'oil',
                                'fireball',
                            ].includes(other.kind) || !touching(entity, other),
                    ) &&
                    before.entities.some(
                        (other) =>
                            ['slime', 'slimelet', 'moth', 'beetle'].includes(
                                other.kind,
                            ) &&
                            other.id !== entity.id &&
                            has(other, 'burning'),
                    ),
            ),
    },
    {
        id: 'trail',
        label: 'A whole trail went up',
        why: 'Each burning puddle lights the next. Four at once counts.',
        seen: (_, after) =>
            after.entities.filter(
                (entity) => entity.kind === 'oil' && has(entity, 'burning'),
            ).length >= 4,
    },
    {
        id: 'blast',
        label: 'An explosion lit something new',
        why: 'A blast is hot too, so what it lights can explode next.',
        seen: (before, after) => {
            const blasts = after.entities.filter(
                ({ kind }) => kind === 'blast',
            );
            return gained(before, after, 'burning').some((entity) =>
                blasts.some((blast) => touching(blast, entity)),
            );
        },
    },
    {
        id: 'frost',
        label: 'Frost put out a fire',
        why: 'Cold saves the enemy you just lit. Choose your powers with care.',
        seen: (before, after) => {
            const lit = new Set(
                before.entities
                    .filter((entity) => has(entity, 'burning'))
                    .map(({ id }) => id),
            );
            return gained(before, after, 'chilled').some(({ id }) =>
                lit.has(id),
            );
        },
    },
    {
        id: 'lure',
        label: 'A moth chased a fireball',
        why: 'The ball is hot, so moths want it. It lights them too.',
        seen: (before, after) =>
            gained(before, after, 'burning').some(
                (entity) =>
                    entity.kind === 'moth' &&
                    after.entities.some(
                        (other) =>
                            other.kind === 'fireball' &&
                            touching(entity, other),
                    ),
            ),
    },
    {
        id: 'decoy',
        label: 'The fox took a hit for you',
        why: 'Enemies want the nearest friend, and that isn’t always you.',
        seen: (before, after) =>
            before.entities.some(
                (old) =>
                    old.kind === 'fox' &&
                    !has(old, 'burning') &&
                    after.entities.some(
                        ({ id, health }) =>
                            id === old.id && (health ?? 0) < (old.health ?? 0),
                    ) &&
                    !after.entities.some(({ kind }) => kind === 'blast'),
            ),
    },
    {
        id: 'foxfire',
        label: 'The fox caught fire',
        why: 'Oil sticks to foxes as well. A burning fox lights what it bites.',
        seen: caught('fox'),
    },
    {
        id: 'stolen',
        label: 'An enemy took a power-up',
        why: 'Fire and frost will circle any creature that grabs them.',
        seen: (before, after) =>
            ['flaming', 'frosty', 'spitting'].some((status) =>
                gained(before, after, status).some(({ kind }) =>
                    ['slime', 'slimelet', 'moth', 'beetle'].includes(kind),
                ),
            ),
    },
    {
        id: 'foxpower',
        label: 'The fox took a power-up',
        why: 'It counts as a friend, so it can even shoot your bolts.',
        seen: (before, after) =>
            ['flaming', 'frosty', 'rapid'].some((status) =>
                gained(before, after, status).some(
                    ({ kind }) => kind === 'fox',
                ),
            ),
    },
    {
        id: 'hero',
        label: 'You set yourself on fire',
        why: 'The rules don’t spare you. Wade into the pool to put it out.',
        seen: caught('hero'),
    },
];
