/** Plays a game with bots and looks for what makes a game broken, however good it looks. */
import { createLevels } from '../src/gamespec/arcade.js';
import { checkHowTo } from '../src/gamespec/howTo.js';
import { type Moment, readMoments } from '../src/gamespec/moments.js';
import { createPilot } from '../src/gamespec/pilot.js';
import { randomFrom } from '../src/gamespec/random.js';
import {
    type GameSnapshot,
    type Order,
    createSimulation,
} from '../src/gamespec/simulation.js';
import type {
    Condition,
    ContactEffect,
    GameSpec,
    Point,
} from '../src/gamespec/spec.js';
import type { Player } from '../src/gamespec/trials.js';
import type { GameDefinition } from './definition.js';
import { ledKind, steersBy, suitsFinger } from './steer.js';

/** What `bot.ts` exports. */
export type Bots = Readonly<{
    /** The rules for a seed. A game with `levels` is played from its own instead. */
    specFor?: (seed: number) => GameSpec;
    /** The last one is the thoughtful player, unless `thoughtful` names another. One called `late` or `slow` never counts as a habit. */
    players: Readonly<Record<string, (seed: number) => Player>>;
    thoughtful?: string;
    /** Findings that the person who owns the game wants to keep, by their `id`, and why. */
    accepted?: Readonly<Record<string, string>>;
}>;

export type Finding = Readonly<{
    id: string;
    /** `fail` blocks the game. `warn` is for someone to look at. */
    result: 'pass' | 'warn' | 'fail' | 'accepted';
    says: string;
}>;

type Entity = GameSnapshot['entities'][number];
type Inputs = { to?: Point; orders: Order[] }[];
/** One level played by one bot. */
type Run = {
    spec: GameSpec;
    level: number;
    inputs: Inputs;
    end: GameSnapshot;
    stuck: boolean;
    /** The last few seconds, the newest last. */
    tail: GameSnapshot[];
};
/** One game, through its levels if it has any. */
type Game = { runs: Run[]; won: boolean; level: number; score: number };

/** Longer than this, in seconds, and a run counts as one that never ends. */
const MOST_SECONDS = 600;
const MOST_LEVELS = 6;
/** Games to see whether a habit is worth playing more often. */
const FIRST_LOOK = 3;
/** Most kinds to always go to. */
const MOST_CHASES = 5;
/** How long a person takes to see something and act. */
const REACTION = 0.4;
/** How long something must be there before it can be fair. */
const NOTICE = 0.4;
const TAIL_SECONDS = 3;
/** Runs to try without a rule before saying that it does nothing. */
const MOST_REPLAYS = 4;
/** The part of the rules that may do nothing before it blocks the game. */
const MOST_IDLE = 0.25;
const COUNT = 'check:';

const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const list = (items: readonly string[], most = 5) =>
    items.slice(0, most).join('; ') +
    (items.length > most ? `; and ${items.length - most} more` : '');
const percent = (part: number, all: number) =>
    `${Math.round((100 * part) / Math.max(1, all))}%`;

const isLed = (game: GameDefinition) => {
    const id = game.pilot?.kind ?? game.gun?.kind ?? ledKind(game.spec)?.id;
    return ({ kind }: { kind: string }) => kind === id;
};

type Part = {
    name: string;
    effects: readonly ContactEffect[];
    swap: (spec: GameSpec, effects: readonly ContactEffect[]) => GameSpec;
};

/** What an effect does, in a few words and without its numbers, so that a rule is the same in every level. */
function act(effect: ContactEffect): string {
    const { type } = effect;
    const on = 'side' in effect && effect.side ? ` ${effect.side}` : '';
    for (const key of ['counter', 'status', 'kind'] as const)
        if (key in effect)
            return `${type} ${(effect as Record<string, unknown>)[key]}`;
    return type + on;
}

/** Every list of effects in the rules, and how to put another in its place. */
function partsOf(spec: GameSpec): Part[] {
    const replace = <T>(all: readonly T[] | undefined, i: number, next: T) =>
        (all ?? []).map((one, n) => (n === i ? next : one));
    const named = (what: string, effects: readonly ContactEffect[]) =>
        `${what}: ${effects.map(act).join(', ')}`;
    const pair = (rule: { first: string; second: string }) =>
        `${rule.first} + ${rule.second}`;
    return [
        ...spec.contacts.map((rule, i) => ({
            name: named(
                `contact ${pair(rule)}${rule.state ? ` in ${rule.state}` : ''}${
                    rule.speed ? ' at a speed' : ''
                }`,
                rule.effects,
            ),
            effects: rule.effects,
            swap: (of: GameSpec, effects: readonly ContactEffect[]) => ({
                ...of,
                contacts: replace(of.contacts, i, {
                    ...of.contacts[i],
                    effects,
                }),
            }),
        })),
        ...(spec.proximity ?? []).flatMap((rule, i) =>
            (['enter', 'leave'] as const).flatMap((when) => {
                const effects = rule[when];
                if (!effects?.length) return [];
                return [
                    {
                        name: named(`proximity ${pair(rule)} ${when}`, effects),
                        effects,
                        swap: (
                            of: GameSpec,
                            next: readonly ContactEffect[],
                        ) => ({
                            ...of,
                            proximity: replace(of.proximity, i, {
                                ...rule,
                                ...of.proximity?.[i],
                                [when]: next,
                            }),
                        }),
                    },
                ];
            }),
        ),
        ...(spec.timers ?? []).map((rule, i) => ({
            name: named(
                `timer${rule.target ? ` on ${rule.target}` : ''}${
                    rule.state ? ` in ${rule.state}` : ''
                }`,
                rule.effects,
            ),
            effects: rule.effects,
            swap: (of: GameSpec, effects: readonly ContactEffect[]) => ({
                ...of,
                timers: replace(of.timers, i, {
                    ...rule,
                    ...of.timers?.[i],
                    effects,
                }),
            }),
        })),
        ...(spec.commands ?? []).map((rule, i) => ({
            name: `command ${rule.id}`,
            effects: rule.effects,
            swap: (of: GameSpec, effects: readonly ContactEffect[]) => ({
                ...of,
                commands: replace(of.commands, i, {
                    ...rule,
                    ...of.commands?.[i],
                    effects,
                }),
            }),
        })),
    ];
}

/** The same rules, each with a counter of its own for how often it acts. */
function counted(spec: GameSpec): GameSpec {
    let next = spec;
    const counters: Record<string, number> = { ...spec.counters };
    partsOf(spec).forEach(({ effects, swap }, i) => {
        counters[COUNT + i] = 0;
        next = swap(next, [
            { type: 'add', counter: COUNT + i, amount: 1 },
            ...effects,
        ]);
    });
    return { ...next, counters };
}

/** The rules with one that does nothing. What rolls the dice still does, so the rest keeps its luck. */
function without(spec: GameSpec, { effects, swap }: Part): GameSpec {
    const none = effects
        .filter((effect) => 'chance' in effect || 'place' in effect)
        .map((effect) => ({
            type: 'add' as const,
            counter: COUNT,
            amount: 1,
            chance: ('chance' in effect && effect.chance) || 1,
        }));
    const nothing = { type: 'add', counter: COUNT, amount: 1 } as const;
    const next = swap(spec, [nothing, ...none]);
    return { ...next, counters: { ...next.counters, [COUNT]: 0 } };
}

function sameWorld(a: GameSnapshot, b: GameSnapshot): boolean {
    if (a.status !== b.status || a.state !== b.state) return false;
    if (a.entities.length !== b.entities.length) return false;
    for (const [name, value] of Object.entries(a.counters))
        if (!name.startsWith(COUNT) && b.counters[name] !== value) return false;
    return a.entities.every((one, i) => {
        const two = b.entities[i];
        return (
            one.kind === two.kind &&
            one.at.x === two.at.x &&
            one.at.y === two.at.y &&
            one.health === two.health &&
            one.radius === two.radius &&
            one.statuses?.join() === two.statuses?.join()
        );
    });
}

/** Whether a run goes the same without one of its rules. */
function useless(run: Run, part: Part): boolean {
    const whole = createSimulation(run.spec);
    let less: ReturnType<typeof createSimulation>;
    try {
        less = createSimulation(without(run.spec, part));
    } catch {
        return false; // Another part of the rules needs it.
    }
    for (const { to, orders } of run.inputs) {
        for (const order of orders) {
            whole.order(order);
            less.order(order);
        }
        if (!sameWorld(whole.step(to), less.step(to))) return false;
    }
    return true;
}

const matcher = (spec: GameSpec) => {
    const tags = new Map(
        [...spec.kinds, ...(spec.statuses ?? [])].map(({ id, tags }) => [
            id,
            tags ?? [],
        ]),
    );
    return (entity: Entity, who: string) =>
        entity.kind === who ||
        [entity.kind, ...(entity.statuses ?? [])].some((id) =>
            tags.get(id)?.includes(who),
        );
};

/** Someone who touches nothing. A pilot that never stops still flies on. */
function restingPlayer({ pilot }: GameDefinition): Player {
    const flown = pilot && createPilot(pilot);
    return (now, order) => {
        flown?.steer(now, undefined, order);
        return undefined;
    };
}

/** Someone who plays against the game's own `mind`, as on the page. The players in `bot.ts` bring it themselves. */
function against({ mind }: GameDefinition, player: Player): Player {
    const opponent = mind?.();
    if (!opponent) return player;
    return (now, order, can) => {
        const to = player(now, order, can);
        return opponent(now, order, can) ?? to;
    };
}

/** Whether the page shows this counter while someone plays. */
const showsCounter = ({ gauge, tally }: GameDefinition, name: string) =>
    !tally ||
    gauge?.counter === name ||
    tally.some((item) => 'counter' in item && item.counter === name);

/** The part of the way to its limit that a counter may go at once and still be seen coming. */
const SMALL_STEP = 0.25;

/** Whether a timer moves a counter that the page shows to `limit` in small steps. */
const creeps = (
    game: GameDefinition,
    spec: GameSpec,
    name: string,
    limit: number,
) =>
    showsCounter(game, name) &&
    (spec.timers ?? []).some(({ target, every, effects }) => {
        if (target || every === undefined) return false;
        const way = limit - spec.counters[name];
        return effects.some(
            (effect) =>
                effect.type === 'add' &&
                effect.counter === name &&
                effect.amount * way > 0 &&
                Math.abs(effect.amount) <= Math.abs(way) * SMALL_STEP,
        );
    });

/** Whether the page shows a clock that is at 0 when the time is up. */
const showsClock = (game: GameDefinition, spec: GameSpec, end: number) =>
    (spec.timers ?? []).some(
        ({ target, at, every, effects }) =>
            !target &&
            every !== undefined &&
            effects.some((effect) => {
                if (effect.type !== 'add' || effect.amount >= 0) return false;
                if (!showsCounter(game, effect.counter)) return false;
                const steps = Math.floor((end - at) / every) + 1;
                const left =
                    spec.counters[effect.counter] + effect.amount * steps;
                return Math.abs(left) <= -effect.amount;
            }),
    );

/** Counters that a player wants high: what wins, pays or keeps them alive, and what multiplies those. */
function wanted(spec: GameSpec, levels: GameDefinition['levels']): Set<string> {
    const good = new Set(levels ? [levels.score] : []);
    for (const { cost } of spec.commands ?? [])
        if (cost) good.add(cost.counter);
    for (const { result, when } of spec.outcomes)
        if (
            when.type === 'counter' &&
            (when.comparison === 'at-least') === (result === 'won')
        )
            good.add(when.counter);
    for (const { when } of spec.transitions ?? [])
        if (when.type === 'counter' && when.comparison === 'at-least')
            good.add(when.counter);
    const all = partsOf(spec).flatMap(({ effects }) => effects);
    // Again and again, because one can multiply another that multiplies a third.
    for (let size = -1; size !== good.size; ) {
        size = good.size;
        for (const effect of all)
            if (
                effect.type === 'add' &&
                effect.times &&
                good.has(effect.counter)
            )
                good.add(effect.times);
    }
    // An alarm that ends the run at a height is better low, also when it starts a new state.
    for (const { result, when } of spec.outcomes)
        if (
            result === 'lost' &&
            when.type === 'counter' &&
            when.comparison === 'at-least'
        )
            good.delete(when.counter);
    return good;
}

/** A timer that takes something from the player that they had earned, or hurts them. */
function harms(
    { levels }: GameDefinition,
    spec: GameSpec,
    hero: string | undefined,
    i: number,
): string[] {
    const timer = spec.timers?.[i];
    if (!timer) return [];
    const led = spec.kinds.find(({ id }) => id === hero);
    const good = wanted(spec, levels);
    const earned = new Set(
        [
            ...spec.contacts.map(({ effects }) => effects),
            ...(spec.commands ?? []).map(({ effects }) => effects),
            ...(spec.proximity ?? []).map(({ enter = [] }) => enter),
        ]
            .flat()
            .flatMap((effect) =>
                effect.type === 'add' && effect.amount > 0
                    ? [effect.counter]
                    : [],
            ),
    );
    return timer.effects.flatMap((effect) => {
        if (
            effect.type === 'set' ||
            (effect.type === 'add' && effect.amount < 0)
        )
            return earned.has(effect.counter) && good.has(effect.counter)
                ? [effect.counter]
                : [];
        const { target } = timer;
        if (effect.type !== 'damage' || !target || !led) return [];
        return target === hero || led.tags?.includes(target) ? ['health'] : [];
    });
}

/**
 * The timers that do harm with nothing before it that the player could see or
 * hear, in one run. What also happens at other times warns nobody.
 */
function unannounced(
    game: GameDefinition,
    run: Run,
    hero: string | undefined,
    cues: readonly Moment[],
): string[] {
    const { spec, inputs } = run;
    const second = game.ticksPerSecond ?? 12;
    const parts = partsOf(spec);
    const timers = (spec.timers ?? []).flatMap((timer, i) => {
        const takes = harms(game, spec, hero, i);
        // Something that wears off bit by bit shows by itself.
        const slow = timer.every === undefined || timer.every > 2 * second;
        const drains = timer.effects.every(
            (effect) =>
                effect.type === 'add' && creeps(game, spec, effect.counter, 0),
        );
        const at =
            parts.length -
            (spec.commands?.length ?? 0) -
            (spec.timers?.length ?? 0) +
            i;
        return takes.length && slow && !drains ? [{ takes, at }] : [];
    });
    if (!timers.length) return [];
    const sim = createSimulation(counted(spec));
    let before = sim.snapshot();
    const signs: Set<string>[] = [new Set()];
    const struck = timers.map((): number[] => []);
    /** When each acted, also when there was nothing to take. */
    const fired = timers.map((): number[] => []);
    for (const { to, orders } of inputs) {
        for (const order of orders) sim.order(order);
        const after = sim.step(to);
        const known = new Map(before.entities.map((one) => [one.id, one]));
        const now = new Set<string>();
        for (const { id, kind, statuses } of after.entities) {
            const old = known.get(id);
            if (old?.kind !== kind) now.add(`kind ${kind}`);
            for (const status of statuses ?? []) now.add(`status ${status}`);
        }
        // A state or a status warns for as long as it lasts.
        now.add(`state ${after.state}`);
        const { happened } = readMoments(spec, before, after);
        cues.forEach((cue, i) => {
            if (happened(cue)) now.add(`cue ${i}`);
        });
        const { fades } = game;
        if (fades && after.counters[fades.counter] < fades.from)
            now.add('fades');
        signs.push(now);
        const healthOf = (all: GameSnapshot) =>
            all.entities.find(({ kind }) => kind === hero)?.health ?? 0;
        timers.forEach(({ takes, at }, i) => {
            const key = COUNT + at;
            if (after.counters[key] === before.counters[key]) return;
            fired[i].push(after.tick);
            const took = takes.some((name) =>
                name === 'health'
                    ? healthOf(after) < healthOf(before)
                    : after.counters[name] < before.counters[name],
            );
            if (took) struck[i].push(after.tick);
        });
        before = after;
    }
    const window = Math.ceil(3 * second);
    const notice = Math.ceil(NOTICE * second);
    return timers.flatMap(({ at }, i) => {
        const hits = struck[i];
        if (!hits.length) return [];
        /** The ticks that lead up to it, each time. */
        const leads = new Set<number>();
        for (const hit of fired[i])
            for (let tick = Math.max(1, hit - window); tick <= hit; tick++)
                leads.add(tick);
        const others = signs.length - 1 - leads.size;
        // One that beats this fast is its own warning.
        if (hits.length > 1 && others <= 0) return [];
        const all = new Set(signs.flatMap((now) => [...now]));
        const warns = [...all].some((sign) => {
            const seenBefore = hits.filter((hit) =>
                signs
                    .slice(Math.max(1, hit - window), Math.max(1, hit - notice))
                    .some((now) => now.has(sign)),
            ).length;
            if (seenBefore < hits.length * 0.8) return false;
            let near = 0;
            let far = 0;
            signs.forEach((now, tick) => {
                if (!now.has(sign)) return;
                if (leads.has(tick)) near++;
                else far++;
            });
            // What comes as often at other times warns nobody.
            return near * others > 3 * far * leads.size || far === 0;
        });
        return warns ? [] : [parts[at].name];
    });
}

/** Players that anyone could be without thinking. A game that they win as often asks for no thought. */
function habitsFor(game: GameDefinition): Record<string, () => Player> {
    const { arena, kinds, contacts, commands = [] } = game.spec;
    const led = isLed(game);
    const tagsOf = (id: string) => [
        id,
        ...(kinds.find((kind) => kind.id === id)?.tags ?? []),
    ];
    const hero = tagsOf(ledKind(game.spec)?.id ?? '');
    /** Whether the rules say what happens when the player meets it. */
    const meets = ({ id }: { id: string }) =>
        contacts.some(
            ({ first, second }) =>
                (hero.includes(first) && tagsOf(id).includes(second)) ||
                (hero.includes(second) && tagsOf(id).includes(first)),
        );
    const habits: Record<string, () => Player> = {
        'does nothing': () => restingPlayer(game),
    };
    if (ledKind(game.spec) && !game.mind) {
        habits['goes round in circles'] =
            () =>
            ({ tick }) => ({
                x: arena.width * (0.5 + 0.33 * Math.cos(tick / 20)),
                y: arena.height * (0.5 + 0.33 * Math.sin(tick / 20)),
            });
        const chased = kinds.filter(
            (kind) => !led({ kind: kind.id }) && meets(kind),
        );
        for (const { id } of chased.slice(0, MOST_CHASES))
            habits[`always goes to the nearest ${id}`] =
                () =>
                ({ entities }) => {
                    const hero = entities.find(led);
                    if (!hero) return undefined;
                    let best: Entity | undefined;
                    for (const one of entities)
                        if (
                            one.kind === id &&
                            (!best ||
                                gap(one.at, hero.at) < gap(best.at, hero.at))
                        )
                            best = one;
                    return best?.at;
                };
    }
    const { pilot } = game;
    if (pilot)
        for (const [way, x, y] of [
            ['left', -1, 0],
            ['right', 1, 0],
            ['up', 0, -1],
            ['down', 0, 1],
        ] as const)
            habits[`always holds ${way}`] = () => {
                const flown = createPilot(pilot);
                return (now, order) => {
                    flown.steer(now, { x, y }, order);
                    return undefined;
                };
            };
    if (commands.length && !pilot)
        habits['presses everything'] = () => {
            const random = randomFrom(1, 'presses');
            return (now, order, can) => {
                if (now.tick % 6) return undefined;
                const angle = random.next() * Math.PI * 2;
                const aim = { x: Math.cos(angle), y: Math.sin(angle) };
                const open = commands.flatMap(({ id: command }) =>
                    now.entities
                        .map(({ id: target }) => ({ command, target, aim }))
                        .filter(can),
                );
                if (open.length) order(random.pick(open));
                return undefined;
            };
        };
    return habits;
}

/** The same player, but it sees the game as late as a person does. */
const late =
    (make: (seed: number) => Player, ticks: number) =>
    (seed: number): Player => {
        const player = make(seed);
        const seen: GameSnapshot[] = [];
        return (now, order, can) => {
            seen.push(now);
            const past = seen.length > ticks ? seen.shift() : seen[0];
            return player(past ?? now, order, can);
        };
    };

/** Checks one game. It takes a few seconds, up to about a minute for a game with many things in it. */
export function checkGame(
    game: GameDefinition,
    bots: Bots,
    { seeds = 8, budgetMs = 60_000 } = {},
): Finding[] {
    const { accepted = {} } = bots;
    const ticksPerSecond = game.ticksPerSecond ?? 12;
    const most = MOST_SECONDS * ticksPerSecond;
    const led = isLed(game);
    const names = Object.keys(bots.players ?? {});
    const isLate = (name: string) => /^(late|slow)$/i.test(name);
    const thoughtful =
        bots.thoughtful ?? names.filter((name) => !isLate(name)).at(-1);
    if (!thoughtful || !bots.players?.[thoughtful])
        throw new Error('bot.ts needs `players`, with the thoughtful one last');
    const { specFor } = bots;
    if (!game.levels && !specFor)
        throw new Error(
            'bot.ts needs `specFor`, which makes the rules for a seed',
        );
    const findings: Finding[] = [];
    function report(id: string, result: Finding['result'], says: string) {
        const why = accepted[id];
        findings.push(
            why && (result === 'fail' || result === 'warn')
                ? { id, result: 'accepted', says: `${says} Accepted: ${why}` }
                : { id, result, says },
        );
    }

    if (game.howTo) {
        try {
            if (!game.sprites)
                throw new Error(
                    'howTo: it draws the pictures of `sprites`, and the game has none',
                );
            checkHowTo(game.howTo, game.sprites.pictures);
            report('how-to', 'pass', 'Its three pictures can be drawn.');
        } catch (error) {
            report('how-to', 'fail', (error as Error).message);
        }
    } else if (game.sprites)
        report(
            'words-only',
            'warn',
            'The game says how to play only in words, which a child who can\u2019t read yet has no use for. Give it a `howTo` of three pictures.',
        );

    /** How often each rule acted, and a run in which it did. */
    const acted = new Map<string, { times: number; in: [Run, Part][] }>();
    const seen = new Set<string>();
    const possible = new Set<string>();

    function playRun(spec: GameSpec, player: Player, level: number): Run {
        const parts = partsOf(spec);
        const sim = createSimulation(counted(spec));
        const match = matcher(spec);
        for (const { name } of parts)
            if (!acted.has(name)) acted.set(name, { times: 0, in: [] });
        for (const { id } of spec.kinds) possible.add(`kind ${id}`);
        for (const { id } of spec.statuses ?? []) possible.add(`status ${id}`);
        for (const state of spec.states ?? []) possible.add(`state ${state}`);
        const ending = ({ result, when }: GameSpec['outcomes'][number]) =>
            `outcome ${result} by ${
                when.type === 'counter'
                    ? when.counter
                    : when.type === 'count'
                      ? `count of ${when.of}`
                      : when.type
            }`;
        for (const outcome of spec.outcomes) possible.add(ending(outcome));
        const inputs: Inputs = [];
        const tail: GameSnapshot[] = [];
        const longest = Math.ceil(TAIL_SECONDS * ticksPerSecond);
        let now = sim.snapshot();
        while (now.status === 'running' && now.tick < most) {
            for (const { kind, statuses } of now.entities) {
                seen.add(`kind ${kind}`);
                for (const id of statuses ?? []) seen.add(`status ${id}`);
            }
            for (const { kind } of now.left ?? []) seen.add(`kind ${kind}`);
            seen.add(`state ${now.state}`);
            tail.push(now);
            if (tail.length > longest) tail.shift();
            const orders: Order[] = [];
            const to = player(
                now,
                (order) => {
                    orders.push(order);
                    sim.order(order);
                },
                sim.can,
            );
            inputs.push({ to, orders });
            now = sim.step(to);
        }
        seen.add(`state ${now.state}`);
        tail.push(now);
        const holds = (when: Condition | { type: 'state'; state: string }) => {
            if (when.type === 'tick') return now.tick >= when.atLeast;
            if (when.type === 'state') return now.state === when.state;
            const total =
                when.type === 'counter'
                    ? now.counters[when.counter]
                    : now.entities.filter((one) => match(one, when.of)).length;
            return when.comparison === 'at-least'
                ? total >= when.value - 1e-9
                : total <= when.value + 1e-9;
        };
        const how =
            now.status !== 'running' &&
            spec.outcomes.find(
                ({ result, when }) => result === now.status && holds(when),
            );
        if (how) seen.add(ending(how));
        const run = {
            spec,
            level,
            inputs,
            end: now,
            stuck: now.status === 'running',
            tail,
        };
        parts.forEach((part, i) => {
            const times = now.counters[COUNT + i];
            const found = acted.get(part.name);
            if (!found || !times) return;
            found.times += times;
            if (found.in.length < MOST_REPLAYS) found.in.push([run, part]);
        });
        return run;
    }

    function playGame(
        make: (seed: number) => Player,
        seed: number,
        mostLevels = MOST_LEVELS,
    ): Game {
        const runs: Run[] = [];
        if (!game.levels) {
            const spec = specFor?.(seed) ?? game.spec;
            const run = playRun(spec, make(seed), 1);
            const won = run.end.status === 'won';
            return { runs: [run], won, level: won ? 1 : 0, score: 0 };
        }
        const levels = createLevels(game.levels, seed * 1000);
        for (;;) {
            const level = levels.level();
            const run = playRun(levels.spec(), make(level), level);
            runs.push(run);
            const won = run.end.status === 'won';
            const score = run.end.counters[game.levels.score];
            if (!won || level >= mostLevels)
                return { runs, won, level: won ? level : level - 1, score };
            levels.finish(run.end);
        }
    }

    // The thoughtful player first, because the rest is compared with it.
    const began = performance.now();
    const played = new Map<string, Game[]>();
    const play = (
        name: string,
        make: (seed: number) => Player,
        many: number,
    ) => {
        const games: Game[] = [];
        let stuck = 0;
        for (let seed = 1; seed <= many; seed++) {
            const played = playGame(make, seed);
            games.push(played);
            // Each of these takes long, and a habit that sticks this often isn't a good one.
            if (played.runs.some(({ stuck }) => stuck) && ++stuck > 1) break;
        }
        played.set(name, [...(played.get(name) ?? []), ...games]);
        return games;
    };
    const measure = (games: Game[]) => {
        const n = Math.max(1, games.length);
        return {
            level: games.reduce((sum, { level }) => sum + level, 0) / n,
            score: games.reduce((sum, { score }) => sum + score, 0) / n,
        };
    };
    const best = play(thoughtful, bots.players[thoughtful], seeds);
    const top = measure(best);
    const reaction = Math.round(REACTION * ticksPerSecond);
    const own = habitsFor(game);
    // A bot that never misses would make any habit look clever, so these are as late as people.
    const slowly = Object.entries(own).map(
        ([name, make]) =>
            [
                name,
                (seed: number) => against(game, late(make, reaction)(seed)),
            ] as const,
    );
    // The players of bot.ts go early, because they were written for this game.
    const habits = [
        ...slowly.slice(0, 1),
        ...Object.entries(bots.players).filter(
            ([name]) => name !== thoughtful && name !== 'idle' && !isLate(name),
        ),
        ...slowly.slice(1),
    ];
    const skipped: string[] = [];
    for (const [name, make] of habits) {
        if (performance.now() - began > budgetMs) {
            skipped.push(name);
            continue;
        }
        const first = play(name, make, Math.min(FIRST_LOOK, seeds));
        if (seeds <= FIRST_LOOK || measure(first).level < top.level * 0.7)
            continue;
        played.delete(name);
        play(name, make, seeds);
    }

    // 1. The finger hides the hero.
    const hero = ledKind(game.spec);
    if (steersBy(game) === 'finger' && !suitsFinger(game.spec))
        report(
            'hero-under-finger',
            'fail',
            `"${hero?.id}" goes to the finger, which then hides it. Leave out \`steer: 'finger'\` for the joystick.`,
        );
    else
        report('hero-under-finger', 'pass', 'The finger never hides the hero.');

    // 2. Something moves soon.
    {
        const spec = game.levels
            ? createLevels(game.levels, 1).spec()
            : specFor?.(1) ?? game.spec;
        const sim = createSimulation(spec);
        const rest = against(game, restingPlayer(game));
        const first = sim.snapshot();
        const start = new Map(first.entities.map((one) => [one.id, one.at]));
        const moves = Array.from(
            { length: Math.ceil(2 * ticksPerSecond) },
            () => {
                rest(sim.snapshot(), sim.order, sim.can);
                return sim.step();
            },
        ).some(({ entities }) =>
            entities.some((one) => {
                if (led(one) && !game.pilot) return false;
                const at = start.get(one.id);
                return !at || gap(at, one.at) > 0.2;
            }),
        );
        report(
            'quiet-start',
            moves
                ? 'pass'
                : game.flick || game.tap || game.tools
                  ? 'warn'
                  : 'fail',
            moves
                ? 'Something moves within two seconds of Start.'
                : 'Nothing moves or appears in the first two seconds unless the player does it.',
        );
    }

    // 3. Runs end.
    const stuck = [...played].filter(([, games]) =>
        games.some(({ runs }) => runs.some((run) => run.stuck)),
    );
    report(
        'never-ends',
        stuck.some(([name]) => name === thoughtful)
            ? 'fail'
            : stuck.length
              ? 'warn'
              : 'pass',
        stuck.length
            ? `A run can go on for ever, by someone who: ${list(
                  stuck.map(([name]) => name),
              )}.`
            : 'Every run ended.',
    );

    // 4. It can be won and lost.
    const wins = (games: Game[]) =>
        games.filter(({ level }) => level > 0).length;
    report(
        'no-win',
        wins(best) ? 'pass' : 'fail',
        wins(best)
            ? `"${thoughtful}" won ${
                  game.levels ? 'the first level' : ''
              } ${wins(best)} of ${best.length}.`.replace('  ', ' ')
            : `"${thoughtful}" never won. The game may be impossible.`,
    );
    const losses = [...played.values()]
        .flat()
        .flatMap(({ runs }) => runs)
        .filter(({ end }) => end.status === 'lost');
    report(
        'no-loss',
        losses.length ? 'pass' : 'fail',
        losses.length
            ? 'It can be lost.'
            : 'Nobody lost, whatever they did, so nothing is at stake.',
    );

    // 5. Thinking pays.
    const rows = [...played].map(([name, games]) => ({
        name,
        ...measure(games),
    }));
    const word = ({ level, score }: { level: number; score: number }) =>
        game.levels
            ? `${level.toFixed(1)} levels, ${Math.round(score)} points`
            : `won ${percent(level, 1)}`;
    const equals = rows.filter(
        ({ name, level, score }) =>
            name !== thoughtful &&
            // Otherwise `no-win` says it.
            top.level > 0 &&
            ((level >= top.level - (game.levels ? 0.1 : 0.05) &&
                score >= top.score * 0.9) ||
                // Much farther counts too, with however few points.
                level >= top.level + 1),
    );
    const next = rows
        .filter(({ name }) => name !== thoughtful)
        .sort((a, b) => b.level - a.level || b.score - a.score)[0];
    /** With levels, two players that never lose can't be told apart. */
    const endless =
        game.levels !== undefined &&
        best.every(({ won }) => won) &&
        equals.every(({ name }) => !(name in own));
    report(
        'habit-wins',
        !equals.length ? 'pass' : endless ? 'warn' : 'fail',
        equals.length
            ? `"${thoughtful}" (${word(
                  top,
              )}) does no better than one simple habit: ${list(
                  equals.map((row) => `"${row.name}" (${word(row)})`),
              )}.`
            : `Thinking pays: "${thoughtful}" ${word(
                  top,
              )}, and the best habit, "${next?.name}", ${next && word(next)}.`,
    );

    // 6. A person's reactions are enough for the first level.
    {
        const slow = late(bots.players[thoughtful], reaction);
        const many = Math.max(seeds, 10);
        // Flying needs a steady hand, which a late bot lacks and a person has.
        const flies = game.pilot !== undefined || game.gun !== undefined;
        try {
            const won = wins(
                Array.from({ length: many }, (_, i) =>
                    playGame(slow, i + 1, 1),
                ),
            );
            const part = won / many;
            report(
                'slow-player-loses',
                part >= 0.7 ? 'pass' : part >= 0.4 || flies ? 'warn' : 'fail',
                `Seeing the game ${REACTION} s late, as people do, "${thoughtful}" won ${
                    game.levels ? 'the first level' : 'it'
                } ${won} of ${many} times.`,
            );
        } catch (error) {
            report(
                'slow-player-loses',
                'warn',
                `"${thoughtful}" can't play when it sees the game ${REACTION} s late: ${error}`,
            );
        }
    }

    // 7. Every loss could be seen coming.
    {
        const cues: Moment[] = [
            // The sound of a turn answers the player, and warns of nothing.
            ...(game.sound?.cues ?? []).flatMap((cue) =>
                cue.on === 'turn' ? [] : [cue],
            ),
            ...(game.bursts?.cues ?? []),
        ].map(({ on, who, status, counter, state }: Moment) => ({
            on,
            who,
            status,
            counter,
            state,
        }));
        // Careful players keep out of its way, and some seeds never get to it, so every game counts.
        const hero =
            game.pilot?.kind ?? game.gun?.kind ?? ledKind(game.spec)?.id;
        const hidden = [
            ...new Set(
                [...played.values()]
                    .flat()
                    .flatMap(({ runs }) => runs)
                    .flatMap((run) => unannounced(game, run, hero, cues)),
            ),
        ];
        report(
            'hidden-danger',
            hidden.length ? 'fail' : 'pass',
            hidden.length
                ? `This takes something from the player with nothing to see or hear before it: ${list(
                      hidden,
                  )}. A number that runs down isn't enough.`
                : 'What a timer takes from the player shows before it comes.',
        );
        let silent = 0;
        const sudden: Run[] = [];
        /** Losses to a time limit while a counter on the page goes up, which may be a clock. */
        let timed = 0;
        for (const run of losses) {
            const { tail, spec, end } = run;
            const steps = tail
                .slice(1)
                .map((after, i) => ({ before: tail[i], after }));
            const told = steps
                .slice(-Math.ceil(ticksPerSecond))
                .some(({ before, after }) => {
                    const { happened } = readMoments(spec, before, after);
                    return cues.some((cue) => happened(cue));
                });
            if (!told) silent++;
            const early =
                tail[
                    Math.max(
                        0,
                        tail.length - 1 - Math.ceil(NOTICE * ticksPerSecond),
                    )
                ];
            const known = new Set(early.entities.map(({ id }) => id));
            const last = tail[tail.length - 2] ?? end;
            const you = last.entities.find(led);
            const { width: wide, height: high } = spec.arena;
            // Someone who flew out of the world did that themselves.
            if (
                you &&
                (you.at.x < 0 ||
                    you.at.y < 0 ||
                    you.at.x > wide ||
                    you.at.y > high)
            )
                continue;
            const { width, height } = game.view ?? spec.arena;
            // Whatever is there to be seen and moves, or comes to meet the player.
            const danger = last.entities.some((one) => {
                if (led(one) || !known.has(one.id)) return false;
                if (
                    you &&
                    Math.max(
                        Math.abs(one.at.x - you.at.x) / width,
                        Math.abs(one.at.y - you.at.y) / height,
                    ) > 0.6
                )
                    return false;
                const was = early.entities.find(({ id }) => id === one.id);
                const went = was ? gap(was.at, one.at) : 0;
                return (
                    went > 0.05 ||
                    (you !== undefined &&
                        gap(you.at, one.at) < you.radius + one.radius + 1)
                );
            });
            const fades =
                game.fades &&
                end.counters[game.fades.counter] < game.fades.from;
            const warned = steps
                .slice(0, -Math.ceil(NOTICE * ticksPerSecond))
                .some(({ before, after }) => {
                    const { happened } = readMoments(spec, before, after);
                    return cues.some((cue) => happened(cue));
                });
            const { when } =
                spec.outcomes.find(
                    ({ result, when }) =>
                        result === 'lost' &&
                        (when.type === 'tick'
                            ? end.tick >= when.atLeast
                            : when.type === 'counter' &&
                              (when.comparison === 'at-most'
                                  ? end.counters[when.counter] <= when.value
                                  : end.counters[when.counter] >= when.value)),
                ) ?? {};
            const clock =
                (when?.type === 'tick' &&
                    showsClock(game, spec, when.atLeast)) ||
                (when?.type === 'counter' &&
                    creeps(game, spec, when.counter, when.value));
            if (danger || fades || warned || clock) continue;
            const rises = (spec.timers ?? []).some(
                ({ target, every, effects }) =>
                    !target &&
                    every !== undefined &&
                    effects.some(
                        (effect) =>
                            effect.type === 'add' &&
                            effect.amount > 0 &&
                            showsCounter(game, effect.counter),
                    ),
            );
            if (when?.type === 'tick' && rises) timed++;
            else sudden.push(run);
        }
        const part = sudden.length / Math.max(1, losses.length);
        const late = timed / Math.max(1, losses.length);
        report(
            'sudden-loss',
            part > 0.1 ? 'fail' : late > 0.1 ? 'warn' : 'pass',
            part <= 0.1 && late > 0.1
                ? `${percent(
                      timed,
                      losses.length,
                  )} of losses were to a time limit. Can the player see when it comes? A clock that counts down to 0 shows it.`
                : part > 0.1
                  ? `${percent(
                          sudden.length,
                          losses.length,
                      )} of losses came with nothing to see or hear before them.`
                  : 'Every loss had something to see or hear before it.',
        );
        report(
            'silent-loss',
            silent > losses.length / 10 ? 'warn' : 'pass',
            silent > losses.length / 10
                ? `${percent(
                      silent,
                      losses.length,
                  )} of losses made no sound or burst as they happened.`
                : 'Losing makes a sound or a burst.',
        );
    }

    // 8. Rules do something.
    const never = [...acted]
        .filter(([, { times }]) => !times)
        .map(([name]) => name);
    const unseen = [...possible].filter((name) => !seen.has(name));
    const idle: string[] = [];
    for (const [name, { in: runs }] of acted)
        if (runs.length && runs.every(([run, part]) => useless(run, part)))
            idle.push(name);
    report(
        'unused-rules',
        never.length + unseen.length === 0
            ? 'pass'
            : never.length > acted.size * MOST_IDLE
              ? 'fail'
              : 'warn',
        never.length + unseen.length
            ? `Never happened in any run: ${list([...unseen, ...never], 40)}.`
            : 'Every rule acted.',
    );
    report(
        'useless-rules',
        idle.length === 0
            ? 'pass'
            : idle.length > acted.size * MOST_IDLE
              ? 'fail'
              : 'warn',
        idle.length
            ? `Taking these out changes nothing: ${list(idle, 40)}.`
            : 'Every rule that acted made a difference.',
    );
    if (skipped.length)
        report(
            'not-played',
            'warn',
            `There was no time to play as someone who: ${list(skipped)}.`,
        );
    return findings;
}
