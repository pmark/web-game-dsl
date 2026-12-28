/**
 * Keeps the GameSpec guides true: the reference matches the source, links
 * work, and the workarounds the authoring guide offers do what it says.
 */
import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { type GameSnapshot, createSimulation } from '../gamespec/simulation';
import type { EntityKind, GameSpec, Point } from '../gamespec/spec';

const root = resolve(__dirname, '../..');
const scratch = mkdtempSync(join(tmpdir(), 'gamespec-docs-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

function run(script: string, ...args: string[]) {
    const result = spawnSync(process.execPath, [join(root, script), ...args], {
        cwd: root,
        encoding: 'utf8',
    });
    return { code: result.status, errors: result.stderr };
}

describe('the reference', () => {
    const script = 'scripts/gamespec-reference.mjs';

    test('is up to date and describes every option', () => {
        expect(run(script, '--check')).toEqual({ code: 0, errors: '' });
    });

    test('indexes shot costs and cup swaps', () => {
        const reference = readFileSync(
            join(root, 'docs/gamespec-reference.md'),
            'utf8',
        );
        expect(reference).toContain(
            '| show what a shot costs | [Gauge](#gauge) |',
        );
        expect(reference).toContain(
            '| shuffle cups | [ContactEffect: swap](#contacteffect-swap) |',
        );
    });

    test('indexes seeded chance and shows where each option belongs', () => {
        const reference = readFileSync(
            join(root, 'docs/gamespec-reference.md'),
            'utf8',
        );
        expect(reference).toContain('| critical hits | [Chance](#chance) |');
        expect(reference).toContain('| random spawns | [Emitter](#emitter) |');
        expect(reference).toContain('| coin chime | [Cue: counter]');
        const sections = reference.split(/^#{2,4} /m);
        const section = (heading: string) =>
            sections.find((part) => part.startsWith(`${heading}\n`)) ?? '';
        for (const heading of [
            'EntityDrop',
            'CounterDrop',
            'Emitter',
            'ContactEffect: add',
            'ContactEffect: remove',
            'ContactEffect: damage and heal',
            'Bounce',
            'Launch',
            'ContactEffect: apply',
            'ContactEffect: clear',
            'ContactEffect: spawn',
            'ContactEffect: become',
            'Push',
        ]) {
            expect(section(heading)).toContain('| `chance` | `Chance` | no |');
        }
        expect(section('Emitter')).toContain('| `place` |');
        expect(section('GameSpec')).toContain('| `seed` | `number` | no |');
    });

    /** The script's complaints about a source file holding `text`. */
    function complaints(name: string, text: string) {
        const directory = mkdtempSync(join(scratch, `${name}-`));
        writeFileSync(join(directory, 'spec.ts'), text);
        const { code, errors } = run(script, '--check', directory);
        expect(code).toBe(1);
        return errors;
    }

    test('refuses an option nobody described, however deep', () => {
        const errors = complaints(
            'missing',
            `/** A kind. 
 * @plain
 */
export type Kind = Readonly<{
    /** Its name. */
    id: string;
    glow: number;
    /** Shoots. */
    emitter?: Readonly<{ rate: number }>;
}>;
/** Ways to move. */
export type Move =
    /**
     * Hops.
     * @ideas frog
     * @example { type: 'hop', height: 1 }
     */
    | Readonly<{ type: 'hop'; height: number }>
    | Readonly<{ type: 'dig' }>;
/** \`near\` is one way to pick. */
export type Pick = 'near' | 'far';
export function start() {}
`,
        );
        for (const problem of [
            'describe `glow`',
            'describe `emitter.rate`',
            'describe `height`',
            'describe Move: dig',
            'add an @example to Move: dig',
            "describe `far` in Pick's comment",
            'describe start',
        ])
            expect(errors).toContain(problem);
        expect(errors).not.toContain('`id`');
        expect(errors.trim().split('\n')).toHaveLength(7);
    });

    test.each([
        ['export { a };', 'export a where it is declared'],
        ['export default a;', 'export default where it is declared'],
        ["export * from './other';", 'export b where it is declared'],
        ['/** A. */ export const f = () => 1;', 'can only show a const'],
        ['/** A. */ export type T = Hidden;', "can't show the type Hidden"],
        ['/** A. */ export type T = Pick<Hidden, "x">;', 'type Hidden'],
        ['/** A. */ export type T = { /** B. */ b: Hidden };', 'type Hidden'],
        ['/** A. */ export type T = { /** B. */ b: 1 };', 'or @plain'],
        [
            '/** A. @plain */ export type T = { /** B. */ b: Record<string, { c: 1 }> };',
            'describe `b.*.c`',
        ],
        [
            '/** A. @plain */ export type T = { /** B. */ b: 1 | { c: 1 } };',
            'describe `b.c`',
        ],
        [
            "/** A. @plain */ export type T = { /** B. */ b: 'on' | 'off' };",
            "describe `on` in `b`'s comment",
        ],
        ['/** A. */ export type T = { b: 1 } & { c: 1 };', "can't show"],
        [
            '/** A. */ export type T = /** B. */ | { type: "b"; c: 1 } | "d";',
            'describe `c`',
        ],
        [
            '/** A. */ export type T = /** B. */ | { b: 1 } | { type: "c" };',
            'or a name of its own',
        ],
        [
            '/** A. */ export function f(): { b: 1 } { return { b: 1 }; }',
            'give what f returns',
        ],
        [
            '/** A. @plain */ export type T = { /** B. */ b: (c: Hidden) => void };',
            "can't show the type Hidden",
        ],
        [
            '/** A. @plain */ export type T = { /** B. */ b: (c: { d: 1 }) => void };',
            'give the objects in this function type an exported type',
        ],
    ])('leaves nothing out in silence: %s', (line, problem) => {
        const directory = mkdtempSync(join(scratch, 'silence-'));
        writeFileSync(
            join(directory, 'spec.ts'),
            `const a = 1;\ntype Hidden = { x: 1 };\n${line}\n`,
        );
        if (line.includes('other'))
            writeFileSync(
                join(directory, 'other.ts'),
                '/** B. */ export function b(): void {}',
            );
        const { code, errors } = run(script, '--check', directory);
        expect(code).toBe(1);
        expect(errors).toContain(problem);
        expect(errors).not.toContain('at build');
    });

    test('refuses a type that would show a path on this computer', () => {
        const directory = mkdtempSync(join(scratch, 'path-'));
        writeFileSync(
            join(directory, 'other.ts'),
            `/** A side. \`left\` or \`right\`. */
export type Side = 'left' | 'right';
/** Picks a side. */
export function pick(): Side { return 'left'; }
`,
        );
        writeFileSync(
            join(directory, 'spec.ts'),
            `import { pick } from './other';
/** Starts. */
export function start() {
    return {
        /** The side. */
        side: () => pick(),
    };
}
`,
        );
        const { code, errors } = run(script, '--check', directory);
        expect(code).toBe(1);
        expect(errors).toContain('write out the type of start().side');
    });

    test('shows callbacks, page elements and type parameters', () => {
        const directory = mkdtempSync(join(scratch, 'page-'));
        writeFileSync(
            join(directory, 'spec.ts'),
            `import type { Scene } from 'some-package';
/** Options.
 * @plain
 */
export type Options = Readonly<{
    /** Where to draw. */
    canvas: HTMLCanvasElement;
    /** Runs after each tick. */
    ticked?: (count: number) => void;
}>;
/** A page. */
export type Page = ReturnType<typeof start>;
/** Loads a picture of some size. */
export type Load = (size: [number, ...number[]]) => Promise<Pick<Options, 'canvas'>>;
/** Starts. */
export function start(options: Options) { return () => {}; }
/** Makes a world. */
export function world() {
    /** What it holds. */
    const scene: Scene | undefined = undefined;
    return { scene };
}
/** Reads. */
export function read<T>(pick: (page: Page) => T): T { return pick(start); }
`,
        );
        expect(run(script, '--check', directory)).toEqual({
            code: 0,
            errors: '',
        });
    });

    test('refuses an example that does not fit its type', () => {
        const errors = complaints(
            'example',
            `/**
 * A kind.
 * @ideas hero
 * @example { id: 'hero', size: 1 }
 */
export type Kind = Readonly<{
    /** Its name. */
    id: string;
}>;
`,
        );
        expect(errors).toContain("@example doesn't fit Kind");
        expect(errors).toContain("'size' does not exist");
    });
});

const proseOf = (file: string) =>
    readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');

/** Every relative link in a Markdown file that leads nowhere. */
function brokenLinks(file: string) {
    const text = proseOf(file);
    return [...text.matchAll(/\]\(([^)\s]+)\)/g)].flatMap(([, link]) => {
        if (/^[a-z]+:/.test(link)) return [];
        const [path, anchor] = link.split('#');
        const target = path ? resolve(dirname(file), path) : file;
        if (!existsSync(target)) return [link];
        if (!anchor || statSync(target).isDirectory()) return [];
        const anchors = [...proseOf(target).matchAll(/^#+ (.+)$/gm)].map(
            ([, heading]) =>
                heading
                    .toLowerCase()
                    .replace(/[^\w\- ]/g, '')
                    .replace(/ /g, '-'),
        );
        return anchors.includes(anchor) ? [] : [link];
    });
}

test('staging a wrong spec prints only what to fix', () => {
    const game = join(scratch, 'wrong-game.ts');
    writeFileSync(
        game,
        `import { game as good } from '${join(root, 'scaffold/game')}';
export const game = { ...good, spec: { ...good.spec, timers: [{ at: 1, target: 'coinn', effects: [] }] } };
`,
    );
    const output = join(scratch, 'refused');
    expect(run('scaffold/build.mjs', output, game)).toEqual({
        code: 1,
        errors: 'TypeError: Invalid GameSpec at timers[0].target: expected a declared kind or tag (cursor, coin or sprite), but got "coinn"\n',
    });
});

test('staging refuses a flick that nothing answers', () => {
    const game = join(scratch, 'wrong-flick.ts');
    writeFileSync(
        game,
        `import { game as good } from '${join(root, 'demos/star-tug/game')}';
export const game = { ...good, flick: { command: 'flik', reach: 7 } };
`,
    );
    expect(run('scaffold/build.mjs', join(scratch, 'no-flick'), game)).toEqual({
        code: 1,
        errors: 'TypeError: Invalid flick.command: expected a command with a launch effect, but got "flik"\n',
    });
});

describe('links', () => {
    test.each([
        'README.md',
        'AGENTS.md',
        'docs/gamespec-authoring.md',
        'docs/gamespec-reference.md',
        'docs/gamespec-triggers.md',
        'src/gamespec/README.md',
        '.agents/skills/gamespec-build/SKILL.md',
        '.agents/skills/gamespec-qa/SKILL.md',
    ])('in %s lead somewhere', (path) => {
        // The old README links to a license file that was never added.
        const links = brokenLinks(join(root, path));
        expect(links.filter((link) => link !== 'LICENSE')).toEqual([]);
    });

    test('still work in a staged copy', () => {
        const staged = join(scratch, 'staged');
        expect(run('scaffold/build.mjs', staged).code).toBe(0);
        const guides = readdirSync(staged, { recursive: true })
            .map(String)
            .filter((path) => path.endsWith('.md'));
        expect(guides).toContain(join('docs', 'gamespec-reference.md'));
        for (const path of guides)
            expect([path, brokenLinks(join(staged, path))]).toEqual([path, []]);
    });
});

test('the smallest game in the guide is won', () => {
    const guide = readFileSync(
        join(root, 'docs/gamespec-authoring.md'),
        'utf8',
    );
    const code = guide.match(/```ts\n([\s\S]*?)```/)?.[1] ?? '';
    const { outputText } = ts.transpileModule(
        code.replace(/^import .*$/gm, ''),
        {
            compilerOptions: { target: ts.ScriptTarget.ES2022 },
        },
    );
    const play = new Function('createSimulation', `${outputText}; return now;`);
    expect(play(createSimulation)).toMatchObject({
        status: 'won',
        counters: { coins: 1 },
    });
});

describe('ways around what GameSpec cannot do', () => {
    /** Plays a 40 by 40 room and returns every snapshot. */
    function play(
        ticks: number,
        parts: Partial<GameSpec> & Pick<GameSpec, 'kinds' | 'spawns'>,
        pointer?: Point,
    ): GameSnapshot[] {
        const sim = createSimulation({
            version: 1,
            arena: { width: 40, height: 40 },
            counters: {},
            contacts: [],
            outcomes: [],
            ...parts,
        } satisfies GameSpec);
        const states = [sim.snapshot()];
        for (let index = 0; index < ticks; index++)
            states.push(sim.step(pointer));
        return states;
    }
    const end = (states: GameSnapshot[]) => states[states.length - 1];
    const count = ({ entities }: GameSnapshot, kind: string) =>
        entities.filter((entity) => entity.kind === kind).length;
    const place = (kind: string, x: number, y: number) => ({
        kind,
        tick: 0,
        at: { x, y },
    });

    const hero: EntityKind = { id: 'hero', radius: 1, health: 10 };
    const spikes: EntityKind = { id: 'spikes', radius: 1 };
    const healths = (states: GameSnapshot[]) =>
        states.map(({ entities }) => entities[0].health);

    test('proximity hurts once per approach', () => {
        const states = play(6, {
            kinds: [hero, spikes],
            spawns: [place('hero', 5, 5), place('spikes', 6, 5)],
            proximity: [
                {
                    first: 'hero',
                    second: 'spikes',
                    range: 2,
                    enter: [{ type: 'damage', side: 'first', amount: 1 }],
                },
            ],
        });
        expect(healths(states)).toEqual([10, 9, 9, 9, 9, 9, 9]);
    });

    test('a short status hurts every few ticks while they touch', () => {
        const states = play(8, {
            statuses: [
                { id: 'hurt', duration: 1, damage: { amount: 1, every: 3 } },
            ],
            kinds: [hero, spikes],
            spawns: [place('hero', 5, 5), place('spikes', 6, 5)],
            contacts: [
                {
                    first: 'hero',
                    second: 'spikes',
                    effects: [{ type: 'apply', side: 'first', status: 'hurt' }],
                },
            ],
        });
        // Applied on tick 1, so it hurts on ticks 4 and 7.
        expect(healths(states)).toEqual([10, 10, 10, 10, 9, 9, 9, 8, 8]);
    });

    test('carried kinds add a second weapon and an aura that stay put', () => {
        const attached = {
            type: 'orbit',
            distance: 0.01,
            period: 100,
        } as const;
        const states = play(
            12,
            {
                kinds: [
                    {
                        id: 'hero',
                        radius: 1,
                        movement: [{ type: 'pointer', speed: 1 }],
                        emitter: { kind: 'arrow', cooldown: 4 },
                        carries: [{ kind: 'bow' }, { kind: 'aura' }],
                    },
                    {
                        id: 'bow',
                        radius: 0.1,
                        movement: [attached],
                        emitter: { kind: 'bomb', cooldown: 6 },
                    },
                    { id: 'aura', radius: 5, movement: [attached] },
                    { id: 'arrow', radius: 0.2 },
                    { id: 'bomb', radius: 0.2 },
                ],
                spawns: [place('hero', 5, 5)],
            },
            { x: 30, y: 5 },
        );
        const last = end(states);
        expect(count(last, 'arrow')).toBe(3);
        expect(count(last, 'bomb')).toBe(2);
        for (const { kind, at } of last.entities)
            if (kind === 'aura' || kind === 'bow')
                expect(Math.hypot(at.x - 17, at.y - 5)).toBeCloseTo(0.01);
    });

    test('states in a row need both goals, in either order', () => {
        const reach = (counter: string) =>
            ({
                type: 'counter',
                counter,
                comparison: 'at-least',
                value: 1,
            }) as const;
        for (const [coin, key] of [
            [2, 5],
            [5, 2],
        ]) {
            const states = play(8, {
                counters: { coins: 0, keys: 0 },
                states: ['coins', 'keys', 'done'],
                kinds: [],
                spawns: [],
                timers: [
                    {
                        at: coin,
                        effects: [{ type: 'add', counter: 'coins', amount: 1 }],
                    },
                    {
                        at: key,
                        effects: [{ type: 'add', counter: 'keys', amount: 1 }],
                    },
                ],
                transitions: [
                    { from: 'coins', to: 'keys', when: reach('coins') },
                    { from: 'keys', to: 'done', when: reach('keys') },
                ],
                outcomes: [
                    { result: 'won', when: { type: 'state', state: 'done' } },
                ],
            });
            expect(states[4].status).toBe('running');
            expect(end(states).status).toBe('won');
        }
    });

    test('a still emitter with a limit sends endless waves', () => {
        const states = play(40, {
            limits: { entities: 4 },
            kinds: [
                {
                    id: 'nest',
                    radius: 1,
                    emitter: { kind: 'imp', cooldown: 5 },
                },
                { id: 'imp', radius: 1, lifetime: 12 },
            ],
            spawns: [place('nest', 20, 20)],
        });
        const imps = states.map((state) => count(state, 'imp'));
        expect(Math.max(...imps)).toBeLessThanOrEqual(3);
        expect(imps.slice(-10).every((amount) => amount > 0)).toBe(true);
    });

    test('two states that lead to each other repeat their waves', () => {
        const next = (from: string, to: string) => ({
            from,
            to,
            when: {
                type: 'count',
                of: 'imp',
                comparison: 'at-most',
                value: 0,
            } as const,
        });
        const wave = (state: string) => ({ ...place('imp', 9, 9), state });
        const states = play(40, {
            states: ['odd', 'even'],
            kinds: [{ id: 'imp', radius: 1, lifetime: 5 }],
            spawns: [wave('odd'), wave('even')],
            transitions: [next('odd', 'even'), next('even', 'odd')],
        });
        const ids = states.flatMap(({ entities }) =>
            entities.map(({ id }) => id),
        );
        expect(new Set(ids).size).toBeGreaterThan(4);
    });

    test('an unseen finger makes a button', () => {
        const sim = createSimulation({
            version: 1,
            arena: { width: 40, height: 40 },
            counters: { presses: 0 },
            kinds: [
                {
                    id: 'finger',
                    radius: 0.1,
                    movement: [{ type: 'pointer', speed: 60 }],
                },
                {
                    id: 'hero',
                    radius: 1,
                    movement: [
                        { type: 'seek', target: 'finger', range: 25, speed: 1 },
                    ],
                },
                { id: 'button', radius: 1 },
            ],
            spawns: [
                place('finger', 5, 5),
                place('hero', 5, 5),
                place('button', 38, 38),
            ],
            contacts: [],
            proximity: [
                {
                    first: 'finger',
                    second: 'button',
                    range: 2,
                    enter: [{ type: 'add', counter: 'presses', amount: 1 }],
                },
            ],
            outcomes: [],
        } satisfies GameSpec);
        const at = ({ entities }: GameSnapshot) => entities[1].at;
        expect(at(sim.step({ x: 10, y: 5 })).x).toBe(5);
        expect(at(sim.step()).x).toBe(6);
        // The button is out of the hero's range, so pressing it doesn't steer.
        for (const presses of [1, 2]) {
            const before = at(sim.step({ x: 10, y: 5 }));
            const pressed = sim.step({ x: 38, y: 38 });
            expect(pressed.counters.presses).toBe(presses);
            expect(at(sim.step({ x: 38, y: 38 }))).toEqual(at(pressed));
            expect(at(pressed).x).toBeGreaterThanOrEqual(before.x);
        }
    });

    test('a pickup swaps the hero for a stronger one', () => {
        const states = play(6, {
            kinds: [
                {
                    ...hero,
                    drops: [{ on: 'remove', kind: 'knight' }],
                },
                {
                    id: 'knight',
                    radius: 1,
                    emitter: { kind: 'arrow', cooldown: 3 },
                },
                { id: 'sword', radius: 1 },
                { id: 'arrow', radius: 0.2 },
            ],
            spawns: [place('hero', 5, 5), place('sword', 6, 5)],
            contacts: [
                {
                    first: 'hero',
                    second: 'sword',
                    effects: [
                        { type: 'remove', side: 'first' },
                        { type: 'remove', side: 'second' },
                    ],
                },
            ],
        });
        expect(states[1].entities.map(({ kind }) => kind)).toEqual(['knight']);
        expect(count(end(states), 'arrow')).toBe(1);
    });

    test('clearing a status takes its weapon away', () => {
        const states = play(20, {
            statuses: [
                { id: 'armed', emitter: { kind: 'arrow', cooldown: 4 } },
                { id: 'disarmed', duration: 1, clears: ['armed'] },
            ],
            kinds: [
                {
                    ...hero,
                    movement: [{ type: 'patrol', axis: 'x', speed: 1 }],
                },
                { id: 'bow', radius: 1 },
                { id: 'magnet', radius: 1 },
                { id: 'arrow', radius: 0.2 },
            ],
            spawns: [
                place('hero', 5, 5),
                place('bow', 5, 5),
                place('magnet', 18, 5),
            ],
            contacts: [
                {
                    first: 'hero',
                    second: 'bow',
                    effects: [
                        { type: 'apply', side: 'first', status: 'armed' },
                        { type: 'remove', side: 'second' },
                    ],
                },
                {
                    first: 'hero',
                    second: 'magnet',
                    effects: [
                        { type: 'apply', side: 'first', status: 'disarmed' },
                    ],
                },
            ],
        });
        // Armed on tick 1 and disarmed on tick 11, so it fires on 5 and 9.
        const arrows = states.map((state) => count(state, 'arrow'));
        expect([arrows[4], arrows[5], arrows[9]]).toEqual([0, 1, 2]);
        expect(arrows[20]).toBe(2);
    });
});
