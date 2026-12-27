/**
 * Keeps the path of someone new true: what llms.txt says works, each example it
 * offers can be copied out of the repository, and the npm package is complete.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import {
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
        ]),
    );
    expect(paths.filter((path) => /\.test\.|deprecated/.test(path))).toEqual(
        [],
    );
});
