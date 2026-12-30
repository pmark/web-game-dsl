/**
 * What a lesson is, and how a finished game is taken apart into steps.
 *
 * A step only names what it adds, such as a kind or a counter. The rules shown and
 * played there are the game's own, without those that need something from a later step.
 * So the last step is the game itself, and a lesson can't fall behind it.
 */
import type { GameDefinition } from '../../scaffold/definition';
import type { Frame, PlayOptions } from '../../src/gamespec/play';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { type GameSpec, parseGameSpec } from '../../src/gamespec/spec';
import type { Player } from '../../src/gamespec/trials';
import { print } from '../print';

/** Some lines of a file, from the first that has `from` to the next that has `to`. */
export type Excerpt = Readonly<{ file: string; from: string; to: string }>;

export type Step = Readonly<{
    title: string;
    /** What it adds, and why it is done this way. */
    about: string;
    /** What to try on the stage, or to look at. */
    look: string;
    /** Ids of kinds, statuses, counters, states, commands and paths that are new. */
    adds?: readonly string[];
    /** The whole rules to take from here on, if they aren't those of the step before. */
    from?: GameSpec;
    /** The code that writes these rules, or that isn't rules. */
    source?: readonly Excerpt[];
    /** What a tool says about the game. */
    says?: () => string;
}>;

/** A change to the finished game. */
export type Twist = Readonly<{
    title: string;
    about: string;
    change?: (spec: GameSpec) => GameSpec;
    /** The code of a change that isn't in the rules. */
    shows?: string;
}>;

/** Draws the stage of a lesson. */
export type Painter = Readonly<{
    load: (spec: GameSpec) => void;
    resize: (unit: number) => void;
    draw: (frame: Frame) => unknown;
    ticked?: (before: GameSnapshot, after: GameSnapshot) => void;
    /** Turns the way a thumb points, for a camera that turns. */
    steer?: PlayOptions['turn'];
    close?: () => void;
}>;

export type Lesson = Readonly<{
    /** The game's directory under demos/. */
    id: string;
    /** The game's name. */
    game: string;
    /** What it shows, in a few words. */
    shows: string;
    /** What makes it worth making, for someone who hasn't played it. */
    idea: string;
    ticksPerSecond: number;
    /** The rules to take apart. */
    spec: GameSpec;
    steps: readonly Step[];
    /** The step, from 0, at which a rule comes in that needs nothing new. */
    waits?: (part: keyof GameSpec, entry: unknown) => number | undefined;
    twists: readonly Twist[];
    /** Other games that the same idea could make. */
    borrow: readonly string[];
    /** Its files, and what is in each. */
    files: Readonly<Record<string, string>>;
    /** The example that a new game folder copies. */
    copy: string;
    /** What to say to an agent after "make me". */
    ask: string;
    /** Whether the rules are another game's, so that there is no need to show them. */
    borrowed?: true;
    bot?: () => Player;
    /** The kind that a finger or the arrow keys lead. */
    leads?: string;
    /** Steers like a joystick instead, because the camera turns. */
    stick?: true;
    tally?: GameDefinition['tally'];
    flick?: PlayOptions['flick'];
    tools?: GameDefinition['tools'];
    painter: (
        canvas: HTMLCanvasElement,
        floor: HTMLCanvasElement,
        /** The step that is open, from 0. Twists count on from the last one. */
        step: number,
        wake: () => void,
    ) => Painter;
}>;

/** Fields whose text is the name of something in the rules. */
const NAMES = new Set([
    'first',
    'second',
    'target',
    'with',
    'of',
    'walls',
    'mirror',
    'together',
    'loops',
    'kind',
    'counter',
    'status',
    'state',
    'from',
    'to',
    'path',
    'times',
    'turns',
]);
/** Parts of a spec that are lists of rules. */
const PARTS = [
    'paths',
    'statuses',
    'kinds',
    'spawns',
    'commands',
    'contacts',
    'proximity',
    'timers',
    'transitions',
    'outcomes',
] as const;
type Part = (typeof PARTS)[number];

type Data = Readonly<Record<string, unknown>>;
const isData = (value: unknown): value is Data =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const listOf = (spec: GameSpec, part: Part) =>
    (spec[part] ?? []) as readonly Data[];

/** Every id that a step can name. */
export const idsOf = (spec: GameSpec) =>
    new Set([
        ...(['paths', 'statuses', 'kinds', 'commands'] as const).flatMap(
            (part) => listOf(spec, part).map(({ id }) => String(id)),
        ),
        ...Object.keys(spec.counters),
        ...(spec.states ?? []),
    ]);

/** The rules without what isn't there yet. */
function without(
    spec: GameSpec,
    here: ReadonlySet<string>,
    ready: (part: keyof GameSpec, entry: unknown) => boolean,
): GameSpec {
    const ids = idsOf(spec);
    const tagged = [...listOf(spec, 'kinds'), ...listOf(spec, 'statuses')];
    const tagsOf = (all: readonly Data[]) =>
        all.flatMap(({ tags }) => (tags as string[]) ?? []);
    const tags = new Set(tagsOf(tagged.filter(({ id }) => here.has(`${id}`))));
    const every = new Set([...ids, ...tagsOf(tagged)]);
    /** Whether a name means something that a later step brings. */
    const missing = (name: unknown) =>
        typeof name === 'string' &&
        every.has(name) &&
        !here.has(name) &&
        !tags.has(name);

    /** Nothing, if it can't do its work yet. */
    function strip(value: unknown): unknown {
        if (Array.isArray(value)) {
            const left = value
                .filter((one) => !missing(one))
                .map(strip)
                .filter((one) => one !== undefined);
            return left.length === 0 && value.length > 0 ? undefined : left;
        }
        if (!isData(value)) return value;
        const kept: Record<string, unknown> = {};
        for (const [key, part] of Object.entries(value)) {
            // A tag is only a word. It may wait there for its rule.
            if (key === 'tags' || key === 'id') {
                kept[key] = part;
                continue;
            }
            if (NAMES.has(key) && missing(part)) return undefined;
            const left = strip(part);
            // Without its aim or its moment, it would do something else.
            if (left === undefined && ['aim', 'near', 'when'].includes(key))
                return undefined;
            if (left !== undefined) kept[key] = left;
        }
        return kept;
    }

    const parts = PARTS.flatMap((part) => {
        const left = listOf(spec, part)
            .filter((entry) => !('id' in entry) || here.has(`${entry.id}`))
            .filter((entry) => ready(part, entry))
            .map((entry) => strip(entry) as Data | undefined)
            .filter(
                (entry) =>
                    entry &&
                    ('effects' in entry ||
                        'enter' in entry ||
                        'leave' in entry ||
                        !['contacts', 'proximity', 'timers'].includes(part)),
            );
        return left.length > 0 ||
            part in { kinds: 1, spawns: 1, contacts: 1, outcomes: 1 }
            ? [[part, left]]
            : [];
    });
    const { arena, states, counters, ...rest } = spec;
    for (const part of PARTS) delete (rest as Record<string, unknown>)[part];
    const now = states?.filter((state) => here.has(state)) ?? [];
    const left = {
        ...rest,
        arena,
        counters: Object.fromEntries(
            Object.entries(counters).filter(([name]) => here.has(name)),
        ),
        ...(now.length > 0 && { states: now }),
        ...Object.fromEntries(parts),
    } as GameSpec;
    // Says so if it can't be played. What is shown stays as it was written.
    parseGameSpec(left);
    return left;
}

/** The rules at each step. */
export function stagesOf({ spec, steps, waits }: Lesson): GameSpec[] {
    const here = new Set<string>();
    let whole = spec;
    return steps.map(({ adds = [], from }, i) => {
        whole = from ?? whole;
        const ids = idsOf(whole);
        for (const name of adds) {
            if (!ids.has(name))
                throw new Error(`Step ${i + 1} adds ${name}, which is gone`);
            here.add(name);
        }
        return without(
            whole,
            here,
            (part, entry) => (waits?.(part, entry) ?? 0) <= i,
        );
    });
}

/** A line of code, and whether it is new. */
export type Line = Readonly<{ text: string; fresh: boolean }>;

/** What tells one rule of a part from another, in words. */
export function nameOf(entry: Data): string {
    const { id, first, second, at, every, from, to, result } = entry;
    const during = entry.state ? ` in ${entry.state}` : '';
    if (id) return `${id}`;
    if (first)
        return `${first} and ${second}${
            entry.speed ? ', with a speed' : ''
        }${during}`;
    if (result) return `${result}: ${JSON.stringify(entry.when)}`;
    if (to) return `from ${from ?? 'any state'} to ${to}`;
    return `at ${at}${every ? `, every ${every}` : ''}${during}`;
}

/** One rule that is new, or that takes the place of another. */
type Change = Readonly<{ part: Part; entry: Data; old?: Data }>;

/** Which rules are new or different. Nothing ever goes away. */
export function difference(
    before: GameSpec | undefined,
    after: GameSpec,
): Change[] {
    return PARTS.flatMap((part) => {
        const left = before ? [...listOf(before, part)] : [];
        const fresh = listOf(after, part).filter((entry) => {
            const text = JSON.stringify(entry);
            const at = left.findIndex((one) => JSON.stringify(one) === text);
            if (at >= 0) left.splice(at, 1);
            return at < 0;
        });
        return fresh.map((entry) => {
            const at =
                part === 'spawns'
                    ? -1
                    : left.findIndex((one) => nameOf(one) === nameOf(entry));
            const [old] = at < 0 ? [] : left.splice(at, 1);
            return { part, entry, ...(old && { old }) };
        });
    });
}

/** The lines of `after`, and which of them `before` doesn't have. */
function compare(before: readonly string[], after: readonly string[]): Line[] {
    const same = before.map(() => after.map(() => 0));
    for (let i = before.length - 1; i >= 0; i--)
        for (let j = after.length - 1; j >= 0; j--)
            same[i][j] =
                before[i] === after[j]
                    ? 1 + (same[i + 1]?.[j + 1] ?? 0)
                    : Math.max(same[i + 1]?.[j] ?? 0, same[i][j + 1] ?? 0);
    let i = 0;
    return after.map((text, j) => {
        while (
            i < before.length &&
            before[i] !== text &&
            (same[i + 1]?.[j] ?? 0) >= (same[i]?.[j + 1] ?? 0)
        )
            i++;
        const fresh = before[i] !== text;
        if (!fresh) i++;
        return { text, fresh };
    });
}

/** So many of one kind are placed that a list of them teaches nothing. */
const MANY = 3;
/** Leaves out what is empty, and digits that nobody typed. */
const short = (_: string, value: unknown) =>
    typeof value === 'number'
        ? Number(value.toFixed(3))
        : Array.isArray(value) && value.length === 0
          ? undefined
          : value;

/** What changed from one version of the rules to the next, as code. */
export function changes(before: GameSpec | undefined, after: GameSpec): Line[] {
    const lines: Line[] = [];
    const say = (text: string, fresh = true) =>
        lines.push(...text.split('\n').map((line) => ({ text: line, fresh })));
    const { arena, seed } = after;
    const old = JSON.stringify(before?.arena);
    if (old !== JSON.stringify(arena)) say(`arena: ${print(arena)},`);
    if (seed !== undefined && !before) say(`seed: ${seed},`);

    const counters = Object.entries(after.counters).filter(
        ([name, value]) => before?.counters[name] !== value,
    );
    if (counters.length > 0)
        say(`counters: ${print(Object.fromEntries(counters))},`);
    const states = after.states?.filter(
        (state) => !before?.states?.includes(state),
    );
    if (states?.length) say(`states: ${print(states)},`);
    if (JSON.stringify(before?.limits) !== JSON.stringify(after.limits))
        say(`limits: ${print(after.limits)},`);

    const all = difference(before, after);
    for (const part of PARTS) {
        const fresh = all.filter((one) => one.part === part);
        if (fresh.length === 0) continue;
        say(`${part}: [`, false);
        const counts = new Map<unknown, number>();
        for (const { entry, old } of fresh) {
            if (part === 'spawns') {
                const { kind } = entry;
                const so = (counts.get(kind) ?? 0) + 1;
                counts.set(kind, so);
                const many = fresh.filter((one) => one.entry.kind === kind);
                if (many.length > MANY && so === 3)
                    say(`    // and ${many.length - 2} more of ${kind}`);
                if (many.length > MANY && so > 2) continue;
            }
            const write = (one: Data) =>
                `    ${print(
                    JSON.parse(JSON.stringify(one, short)),
                    58,
                    '    ',
                )},`.split('\n');
            if (old) say(`    // Changed: ${nameOf(old)}`);
            lines.push(...compare(old ? write(old) : [], write(entry)));
        }
        say('],', false);
    }
    return lines;
}

/** The rules with one entry changed, found by its id. */
export const edit = (
    spec: GameSpec,
    part: 'kinds' | 'statuses',
    id: string,
    change: (entry: Data) => Data,
): GameSpec => {
    const all = listOf(spec, part);
    if (!all.some((entry) => entry.id === id))
        throw new Error(`There is no ${id} among the ${part}`);
    return {
        ...spec,
        [part]: all.map((entry) => (entry.id === id ? change(entry) : entry)),
    };
};

/** A copy with one value changed, such as the one at `movement.0.speed`. */
export function set(entry: Data, path: string, value: unknown): Data {
    const copy = JSON.parse(JSON.stringify(entry));
    const keys = path.split('.');
    const last = keys.pop() as string;
    let at = copy;
    for (const key of keys) {
        at = at[key];
        if (at === undefined) throw new Error(`There is no ${path}`);
    }
    at[last] = value;
    return copy;
}
