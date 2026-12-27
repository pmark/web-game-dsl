/**
 * Keeps the path of someone new true: what llms.txt says works, each example it
 * offers can be copied out of the repository, and the npm package is complete.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { COMMANDS } from '../../site/home-rules';

const root = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const cli = (cwd: string, ...values: string[]) =>
    spawnSync(
        process.execPath,
        [join(root, 'bin/web-game-dsl.mjs'), ...values],
        { cwd, encoding: 'utf8' },
    );

let scratch: string;
beforeAll(() => {
    scratch = mkdtempSync(join(tmpdir(), 'package-'));
    // As `npm install` in a game's folder would do.
    mkdirSync(join(scratch, 'node_modules'));
    symlinkSync(root, join(scratch, 'node_modules/web-game-dsl'));
});
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const examples = cli(root, 'examples').stdout.trim().split('\n');

describe('llms.txt', () => {
    const text = read('llms.txt');

    test('has the same commands as the homepage', () => {
        expect(text).toContain(COMMANDS);
    });

    test('links to files that exist', () => {
        const files = [
            ...text.matchAll(
                /raw\.githubusercontent\.com\/[^)]*?\/main\/([^)]+)/g,
            ),
        ].map(([, path]) => path);
        expect(files.length).toBeGreaterThan(3);
        expect(files.filter((path) => !existsSync(join(root, path)))).toEqual(
            [],
        );
    });

    test('offers examples that can be copied', () => {
        const offered = [...text.matchAll(/^ {3}- `([\w-]+)`:/gm)].map(
            ([, id]) => id,
        );
        expect(offered.length).toBeGreaterThan(5);
        expect(offered.filter((id) => !examples.includes(id))).toEqual([]);
    });
});

test('the starter is the game that the README shows', () => {
    expect(read('README.md')).toContain(read('template/game.ts').trim());
});

test('the starter and every example build and have right types in a folder of their own', () => {
    const wrong: string[] = [];
    for (const id of ['starter', ...examples]) {
        const from = id === 'starter' ? [] : ['--from', id];
        expect(cli(scratch, 'new', id, ...from).status).toBe(0);
        const { status, stderr } = cli(join(scratch, id), 'build');
        if (status || !existsSync(join(scratch, id, 'dist/index.html')))
            wrong.push(`${id}: ${stderr}`);
    }
    expect(wrong).toEqual([]);
    const config = JSON.parse(read('template/tsconfig.json'));
    writeFileSync(
        join(scratch, 'tsconfig.json'),
        JSON.stringify({ ...config, include: ['*/*.ts'] }),
    );
    const types = spawnSync(
        process.execPath,
        [join(root, 'node_modules/typescript/bin/tsc'), '-p', scratch],
        { encoding: 'utf8' },
    );
    expect(types.stdout).toBe('');
}, 120_000);

describe('the make-game skill', () => {
    const at = (place: string) =>
        readFileSync(
            join(scratch, 'skilled', place, 'skills/make-game/SKILL.md'),
            'utf8',
        );
    beforeAll(() => {
        cli(scratch, 'new', 'skilled');
    });

    test('is where agents look, with one name and description', () => {
        const heading = /^---\nname: make-game\ndescription: .+\n---\n/;
        expect(at('.agents')).toBe(read('template/skill/SKILL.md'));
        expect(at('.agents').match(heading)?.[0]).toBeDefined();
        expect(at('.claude').match(heading)?.[0]).toBe(
            at('.agents').match(heading)?.[0],
        );
        expect(at('.claude')).toContain('.agents/skills/make-game/SKILL.md');
        expect(
            readFileSync(join(scratch, 'skilled/AGENTS.md'), 'utf8'),
        ).toContain('(.agents/skills/make-game/SKILL.md)');
    });

    test('names sections that the guides have', () => {
        const guides =
            read('docs/gamespec-authoring.md') +
            read('docs/gamespec-reference.md');
        const named = [
            ...(at('.agents') + read('template/AGENTS.md')).matchAll(
                /(?:guide's|reference's|read|search)\s+"([^"]+)"/gi,
            ),
        ].map(([, name]) => name.replace(/\s+/g, ' '));
        expect(named.length).toBeGreaterThan(3);
        expect(named.filter((name) => !guides.includes(`# ${name}\n`))).toEqual(
            [],
        );
    });

    test('is made from a clone with Windows line endings too', () => {
        const clone = join(scratch, 'windows');
        for (const part of ['bin', 'template'])
            cpSync(join(root, part), join(clone, part), { recursive: true });
        cpSync(join(root, 'package.json'), join(clone, 'package.json'));
        mkdirSync(join(clone, 'demos'));
        const skill = join(clone, 'template/skill/SKILL.md');
        writeFileSync(
            skill,
            readFileSync(skill, 'utf8').replaceAll('\n', '\r\n'),
        );
        const { status } = spawnSync(process.execPath, [
            join(clone, 'bin/web-game-dsl.mjs'),
            'new',
            join(scratch, 'from-windows'),
        ]);
        expect(status).toBe(0);
        expect(
            readFileSync(
                join(scratch, 'from-windows/.agents/skills/make-game/SKILL.md'),
                'utf8',
            ),
        ).toBe(at('.agents'));
    });

    test('sends nobody to tools that only this repository has', () => {
        const told = at('.agents') + read('template/AGENTS.md');
        expect(told).not.toMatch(/arcadia|tailnet|scaffold:stage/i);
    });

    test('has bots that fit the starter, and says rightly how they do', () => {
        const folder = join(scratch, 'skilled');
        const [, code] = at('.agents').match(/```ts\n([\s\S]*?)```/) ?? [];
        writeFileSync(join(folder, 'bot.ts'), code);
        const { stdout } = cli(folder, 'trials', 'bot.ts', '3');
        expect(stdout).toMatch(/idle +won 0, lost 0, stuck 3/);
        expect(stdout).toMatch(/collector +won 3, lost 0, stuck 0/);
        const types = spawnSync(
            process.execPath,
            [join(root, 'node_modules/typescript/bin/tsc'), '-p', folder],
            { encoding: 'utf8' },
        );
        expect(types.stdout).toBe('');
    });
});

test('a new game never overwrites a folder with files in it', () => {
    const folder = join(scratch, 'taken');
    mkdirSync(folder);
    writeFileSync(join(folder, 'notes.txt'), 'mine');
    expect(cli(scratch, 'new', 'taken').status).toBe(1);
    expect(readdirSync(folder)).toEqual(['notes.txt']);
});

test('a mistake in the rules is explained, and nothing is built', () => {
    cli(scratch, 'new', 'mistaken');
    const game = join(scratch, 'mistaken/game.ts');
    writeFileSync(
        game,
        readFileSync(game, 'utf8').replace("second: 'coin'", "second: 'coins'"),
    );
    const { status, stderr } = cli(join(scratch, 'mistaken'), 'build');
    expect(status).toBe(1);
    expect(stderr).toBe(
        'TypeError: Invalid GameSpec at contacts[0].second: expected a declared kind or tag (hero or coin), but got "coins"\n',
    );
    expect(existsSync(join(scratch, 'mistaken/dist'))).toBe(false);
});

test('the npm package has everything a game needs and no tests', () => {
    const [{ files }] = JSON.parse(
        execFileSync(
            'npm',
            ['pack', '--dry-run', '--json', '--ignore-scripts'],
            {
                cwd: root,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'ignore'],
            },
        ),
    );
    const paths: string[] = files.map(({ path }: { path: string }) => path);
    expect(paths).toEqual(
        expect.arrayContaining([
            'LICENSE',
            'bin/web-game-dsl.mjs',
            'demos/pond/game.ts',
            'docs/gamespec-authoring.md',
            'docs/gamespec-reference.md',
            'docs/gamespec-triggers.md',
            'lib/scaffold/index.d.ts',
            'lib/src/gamespec/simulation.js',
            'llms.txt',
            'scaffold/index.html',
            'scaffold/page.mjs',
            'scripts/check-frame-rate.mjs',
            'scripts/trials.mjs',
            'src/gamespec/simulation.ts',
            'template/AGENTS.md',
            'template/game.ts',
            'template/skill/SKILL.md',
        ]),
    );
    expect(paths.filter((path) => /\.test\.|deprecated/.test(path))).toEqual(
        [],
    );
});
