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
            `/** A kind. */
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

    test('refuses an example that does not fit its type', () => {
        const errors = complaints(
            'example',
            `/**
 * A kind.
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

/** Every relative link in a Markdown file that leads nowhere. */
function brokenLinks(file: string) {
    const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
    return [...text.matchAll(/\]\(([^)\s]+)\)/g)].flatMap(([, link]) => {
        if (/^[a-z]+:/.test(link)) return [];
        const [path, anchor] = link.split('#');
        const target = path ? resolve(dirname(file), path) : file;
        if (!existsSync(target)) return [link];
        if (!anchor || statSync(target).isDirectory()) return [];
        const anchors = [
            ...readFileSync(target, 'utf8').matchAll(/^#+ (.+)$/gm),
        ].map(([, heading]) =>
            heading
                .toLowerCase()
                .replace(/[^\w\- ]/g, '')
                .replace(/ /g, '-'),
        );
        return anchors.includes(anchor) ? [] : [link];
    });
}

describe('links', () => {
    test.each([
        'README.md',
        'AGENTS.md',
        'docs/gamespec-authoring.md',
        'docs/gamespec-reference.md',
        'src/gamespec/README.md',
        '.agents/skills/gamespec-build/SKILL.md',
        '.agents/skills/gamespec-qa/SKILL.md',
    ])('in %s lead somewhere', (path) => {
        const known = path === 'README.md' ? ['LICENSE'] : [];
        expect(brokenLinks(join(root, path))).toEqual(known);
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

    test('a dropped tally counts each defeat once', () => {
        const states = play(8, {
            counters: { defeated: 0 },
            kinds: [
                { id: 'fire', radius: 1 },
                {
                    id: 'imp',
                    radius: 1,
                    health: 3,
                    drops: [{ on: 'defeat', kind: 'tally' }],
                },
                { id: 'tally', radius: 0.1, lifetime: 2 },
            ],
            spawns: [
                place('fire', 5, 5),
                place('imp', 5, 5),
                place('imp', 6, 5),
                place('imp', 35, 35),
            ],
            contacts: [
                {
                    first: 'fire',
                    second: 'imp',
                    effects: [{ type: 'damage', side: 'second', amount: 1 }],
                },
            ],
            proximity: [
                {
                    first: 'fire',
                    second: 'tally',
                    range: 60,
                    enter: [{ type: 'add', counter: 'defeated', amount: 1 }],
                },
            ],
        });
        expect(count(end(states), 'imp')).toBe(1);
        expect(end(states).counters.defeated).toBe(2);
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
});
