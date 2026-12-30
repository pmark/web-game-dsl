import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type {
    Bounce,
    Carry,
    Command,
    Condition,
    Contact,
    ContactEffect,
    Drop,
    Emitter,
    EntityKind,
    GameSpec,
    Launch,
    Limits,
    Movement,
    Outcome,
    Point,
    Proximity,
    Push,
    RemovalCause,
    Spawn,
    Status,
    TargetPolicy,
    Timer,
    Transition,
} from '../../src/gamespec/spec';
import { chooseOrder, chooseTarget } from './bot';
import { features } from './features';
import { kitchenSink } from './game';

const spec: GameSpec = kitchenSink;

type Player = (snapshot: GameSnapshot) => Point | undefined;
const idle: Player = () => undefined;

/** Plays one run to its end and returns every snapshot. */
function play(player: Player) {
    const sim = createSimulation(spec);
    const states = [sim.snapshot()];
    let last = states[0];
    while (last.status === 'running') {
        const order = player === chooseTarget && chooseOrder(last);
        if (order) sim.order(order);
        last = sim.step(player(last));
        states.push(last);
    }
    return states;
}

const won = play(chooseTarget);
const lost = play(idle);
/** The same bot without orders, so the clog lasts long enough to show itself. */
const thrifty = play((snapshot) => chooseTarget(snapshot));
/** Wins that start late, so one lucky or unlucky run doesn't decide what shows. */
const late = [12, 24, 36].map((wait) =>
    play((now) => (now.tick < wait ? undefined : chooseTarget(now))),
);
const end = (states: GameSnapshot[]) => states[states.length - 1];

/**
 * `every` must name each member of T, so adding an option to `spec.ts` is a
 * type error here until it is listed, and a failure until the game uses it.
 */
function expectAll<T extends string>(
    found: readonly string[],
    every: Record<T, true>,
) {
    expect([...new Set(found)].sort()).toEqual(Object.keys(every).sort());
}
/** `keyof` a union only gives the keys all its members share. */
type KeyOfEach<T> = T extends unknown ? keyof T : never;
const fields = (items: readonly object[]) =>
    items.flatMap((item) => Object.keys(item));
const list = <T>(items: readonly T[] | undefined) => items ?? [];

describe('the game uses every GameSpec option', () => {
    const moves = spec.kinds.flatMap(({ movement }) => list(movement));
    const drops = spec.kinds.flatMap((kind) => list(kind.drops));
    const emitters = [...spec.kinds, ...list(spec.statuses)].flatMap(
        ({ emitter }) => (emitter ? [emitter] : []),
    );
    const aims = emitters.flatMap(({ aim }) => (aim ? [aim] : []));
    const effects = [
        ...spec.contacts.flatMap((contact) => contact.effects),
        ...list(spec.commands).flatMap((command) => command.effects),
        ...list(spec.proximity).flatMap(({ enter, leave }) => [
            ...list(enter),
            ...list(leave),
        ]),
    ];
    const conditions = [
        ...list(spec.transitions).map(({ when }) => when),
        ...spec.outcomes.map(({ when }) => when),
    ];

    test('top level, kinds and spawns', () => {
        expectAll<keyof GameSpec>(Object.keys(spec), {
            version: true,
            seed: true,
            arena: true,
            counters: true,
            states: true,
            limits: true,
            statuses: true,
            paths: true,
            kinds: true,
            spawns: true,
            contacts: true,
            proximity: true,
            commands: true,
            timers: true,
            transitions: true,
            outcomes: true,
        });
        expectAll<keyof EntityKind>(fields(spec.kinds), {
            id: true,
            radius: true,
            box: true,
            tags: true,
            movement: true,
            lifetime: true,
            health: true,
            emitter: true,
            drops: true,
            carries: true,
            friction: true,
            edge: true,
            gravity: true,
            turns: true,
        });
        expectAll<keyof Spawn>(fields(spec.spawns), {
            tick: true,
            kind: true,
            at: true,
            velocity: true,
            state: true,
            health: true,
        });
    });

    test('movement, target selection and emitters', () => {
        expectAll<Movement['type']>(
            moves.map(({ type }) => type),
            {
                pointer: true,
                patrol: true,
                march: true,
                prowl: true,
                path: true,
                flee: true,
                seek: true,
                follow: true,
                orbit: true,
                mount: true,
            },
        );
        expectAll<'x' | 'y'>(
            moves.flatMap((move) =>
                move.type === 'patrol' ? [move.axis] : [],
            ),
            { x: true, y: true },
        );
        expectAll<TargetPolicy>(
            [...moves, ...aims].flatMap((rule) =>
                'select' in rule && rule.select ? [rule.select] : [],
            ),
            {
                nearest: true,
                first: true,
                'furthest-along': true,
                strongest: true,
                weakest: true,
            },
        );
        expect(moves.some((move) => 'around' in move && move.around)).toBe(
            true,
        );
        expect(moves.some((move) => 'trail' in move && move.trail)).toBe(true);
        expectAll<keyof Carry>(
            fields(spec.kinds.flatMap((kind) => list(kind.carries))),
            { kind: true, count: true, return: true },
        );
        expectAll<keyof Emitter>(fields(emitters), {
            kind: true,
            cooldown: true,
            chance: true,
            place: true,
            aim: true,
            velocity: true,
            turns: true,
            near: true,
        });
        expect(aims.length).toBeGreaterThan(0);
        expect(emitters.length).toBeGreaterThan(aims.length);
    });

    test('tags, statuses and limits', () => {
        expectAll<keyof Limits>(Object.keys(spec.limits ?? {}), {
            entities: true,
            chain: true,
        });
        expectAll<keyof Status>(fields(list(spec.statuses)), {
            id: true,
            duration: true,
            tags: true,
            speed: true,
            friction: true,
            size: true,
            damage: true,
            clears: true,
            drops: true,
            movement: true,
            reverses: true,
            emitter: true,
            carries: true,
        });
        const named = [...spec.contacts, ...list(spec.proximity)].flatMap(
            ({ first, second }) => [first, second],
        );
        const fromKinds = spec.kinds.flatMap(({ tags }) => list(tags));
        const fromStatuses = list(spec.statuses).flatMap(({ tags }) =>
            list(tags),
        );
        for (const tags of [fromKinds, fromStatuses])
            expect(tags.some((tag) => named.includes(tag))).toBe(true);
    });

    test('drops', () => {
        expectAll<RemovalCause>(
            drops.map(({ on }) => on),
            { defeat: true, expire: true, remove: true },
        );
        expectAll<KeyOfEach<Drop>>(fields(drops), {
            on: true,
            kind: true,
            offset: true,
            velocity: true,
            counter: true,
            amount: true,
            times: true,
            chance: true,
        });
    });

    test('contacts, proximity and their effects', () => {
        expectAll<keyof Contact>(fields(spec.contacts), {
            first: true,
            second: true,
            state: true,
            speed: true,
            when: true,
            effects: true,
        });
        expectAll<keyof Proximity>(fields(list(spec.proximity)), {
            first: true,
            second: true,
            range: true,
            enter: true,
            leave: true,
        });
        expectAll<ContactEffect['type']>(
            effects.map(({ type }) => type),
            {
                add: true,
                set: true,
                remove: true,
                damage: true,
                heal: true,
                bounce: true,
                launch: true,
                apply: true,
                clear: true,
                spawn: true,
                become: true,
                join: true,
                swap: true,
                push: true,
            },
        );
        expect(effects.some((effect) => 'chance' in effect)).toBe(true);
        expectAll<Exclude<keyof Push, 'chance'>>(
            fields(effects.filter(({ type }) => type === 'push')),
            { type: true, side: true, share: true, distance: true, way: true },
        );
        expectAll<'x' | 'y'>(
            effects.flatMap((effect) =>
                effect.type === 'bounce' && effect.axis ? [effect.axis] : [],
            ),
            { x: true, y: true },
        );
        expectAll<Exclude<keyof Bounce, 'chance'>>(
            fields(effects.filter(({ type }) => type === 'bounce')),
            { type: true, side: true, axis: true, share: true, keep: true },
        );
        expect(
            effects.some((effect) => effect.type === 'spawn' && effect.speed),
        ).toBeTruthy();
        expectAll<Exclude<keyof Launch, 'chance'>>(
            fields(effects.filter(({ type }) => type === 'launch')),
            {
                type: true,
                side: true,
                speed: true,
                adds: true,
                around: true,
                way: true,
            },
        );
    });

    test('commands', () => {
        expectAll<keyof Command>(fields(list(spec.commands)), {
            id: true,
            target: true,
            with: true,
            state: true,
            cost: true,
            effects: true,
        });
    });

    test('timers, transitions and outcomes', () => {
        expectAll<keyof Timer>(fields(list(spec.timers)), {
            at: true,
            every: true,
            state: true,
            target: true,
            effects: true,
        });
        expect(spec.timers?.some(({ every }) => every === undefined)).toBe(
            true,
        );
        expectAll<keyof Transition>(fields(list(spec.transitions)), {
            from: true,
            to: true,
            when: true,
        });
        expect(spec.transitions?.some(({ from }) => from === undefined)).toBe(
            true,
        );
        expectAll<Outcome['when']['type']>(
            conditions.map(({ type }) => type),
            { tick: true, counter: true, count: true, state: true },
        );
        expectAll<Extract<Condition, { type: 'counter' }>['comparison']>(
            conditions.flatMap((when) =>
                when.type === 'counter' ? [when.comparison] : [],
            ),
            { 'at-least': true, 'at-most': true },
        );
        expectAll<Outcome['result']>(
            spec.outcomes.map(({ result }) => result),
            { won: true, lost: true },
        );
    });
});

describe('playing it', () => {
    test('the bot wins by going through every state in order', () => {
        const visited = won
            .map(({ state }) => state)
            .filter((state, index, all) => state !== all[index - 1]);
        expect(visited).toEqual(['scrub', 'pull', 'clog', 'rinse']);
        expect(end(won)).toMatchObject({ status: 'won' });
        // Long enough to reach the dinner rush, short enough for a quick game.
        expect(end(won).tick).toBeGreaterThan(360);
        expect(end(won).tick).toBeLessThan(1440);
    });

    test('doing nothing wears the sponge out', () => {
        expect(end(lost)).toMatchObject({ status: 'lost', state: 'worn' });
    });

    test.each([
        ['the bot', chooseTarget, won],
        ['doing nothing', idle, lost],
    ])('replaying %s gives the same run', (_, player, states) => {
        expect(play(player)).toEqual(states);
    });

    test('the sink never fills up without limit', () => {
        // Kept away from everything that hurts, the run lasts to the time limit.
        const { drops: _, ...sponge } = spec.kinds.find(
            ({ id }) => id === 'sponge',
        ) as EntityKind;
        const sim = createSimulation({
            ...spec,
            kinds: spec.kinds.map((kind) =>
                kind.id === 'sponge' ? { ...sponge, health: 10_000 } : kind,
            ),
        });
        let most = 0;
        let last = sim.snapshot();
        while (last.status === 'running') {
            last = sim.step();
            most = Math.max(most, last.entities.length);
        }
        expect(last.tick).toBe(2160);
        expect(most).toBeLessThan(100);
    });

    test.each(features.map((feature) => [feature.label, feature] as const))(
        'a few runs show "%s"',
        (_, feature) => {
            const shown = [won, lost, thrifty, ...late].some((states) =>
                states.some(
                    (state, index) =>
                        index > 0 && feature.seen(states[index - 1], state),
                ),
            );
            expect(shown).toBe(true);
        },
    );
});
