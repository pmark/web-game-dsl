/**
 * Keeps the path of someone new true: what llms.txt says works, each example it
 * offers can be copied out of the repository, and the npm package is complete.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    renameSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { players, specFor } from '../../demos/lantern-dragon/bot';
import { COMMANDS } from '../../site/home-rules';
import { createSimulation } from '../gamespec/simulation';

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

    test('has a first change that does what it says', () => {
        const [, line] = text.match(/one more line: `(emitter: .*),`/) ?? [];
        expect(line).toBe("emitter: { kind: 'spark', cooldown: 2 }");
        const rules = read('demos/lantern-dragon/spec.ts');
        expect(rules).toContain("id: 'spark', radius: 0.3, lifetime: 24 ");
        const spec = specFor(1);
        const kinds = spec.kinds.map((kind) =>
            kind.id === 'head'
                ? { ...kind, emitter: { kind: 'spark', cooldown: 2 } }
                : kind.id === 'spark'
                  ? { ...kind, lifetime: 90 }
                  : kind,
        );
        /** The most fire there is at once, and the most that wind fans, in ten seconds. */
        const fire = (played: typeof spec) => {
            const sim = createSimulation(played);
            const player = players.keeper();
            let [sparks, fanned] = [0, 0];
            for (let tick = 0; tick < 300; tick++) {
                const { entities } = sim.step(
                    player(sim.snapshot(), sim.order, sim.can),
                );
                const lit = entities.filter(({ kind }) => kind === 'spark');
                sparks = Math.max(sparks, lit.length);
                fanned = Math.max(
                    fanned,
                    lit.filter(({ statuses }) => statuses?.includes('fanned'))
                        .length,
                );
            }
            return { sparks, fanned };
        };
        expect(fire(spec).sparks).toBeLessThan(5);
        expect(fire({ ...spec, kinds }).sparks).toBeGreaterThan(30);
        expect(fire({ ...spec, kinds }).fanned).toBeGreaterThan(15);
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

test('a game made in a clone copies the package, and never links to the clone', () => {
    // A link would lead an agent to the clone's AGENTS.md, about Arcadia.
    cli(scratch, 'new', 'copied');
    const made = (name: string) =>
        readFileSync(join(scratch, 'copied', name), 'utf8');
    expect(made('.npmrc')).toBe('install-links=true\n');
    expect(made('AGENTS.md')).not.toMatch(/arcadia/i);
});

test('a new game never overwrites a folder with files in it', () => {
    const folder = join(scratch, 'taken');
    mkdirSync(folder);
    writeFileSync(join(folder, 'notes.txt'), 'mine');
    expect(cli(scratch, 'new', 'taken').status).toBe(1);
    expect(readdirSync(folder)).toEqual(['notes.txt']);
});

test('a wrong flag or a file in the way is explained in one line', () => {
    expect(cli(scratch, 'new', 'x', '--form', 'pond').stderr).toMatch(
        /^Unknown option '--form'/,
    );
    writeFileSync(join(scratch, 'file'), '');
    expect(cli(scratch, 'new', 'file').stderr).toMatch(/is a file/);
});

test('the live server shows each save, and keeps the game when one is wrong', async () => {
    cli(scratch, 'new', 'live');
    const game = join(scratch, 'live/game.ts');
    const good = readFileSync(game, 'utf8');
    // Two at once, as when a second game is started while the first one is open.
    cli(scratch, 'new', 'other', '--from', 'pond');
    const serve = (id: string) => {
        const server = spawn(
            process.execPath,
            [join(root, 'bin/web-game-dsl.mjs'), 'dev', '--no-open'],
            { cwd: join(scratch, id) },
        );
        const address = new Promise<string>((done) => {
            let said = '';
            server.stdout.on('data', (text) => {
                said += text;
                const [, found] = said.match(/live at (\S+)\n/) ?? [];
                if (found) done(found);
            });
        });
        return { server, address };
    };
    const other = serve('other');
    await other.address;
    const live = serve('live');
    try {
        const address = await live.address;
        const page = async () => (await fetch(address)).text();
        expect(await page()).toContain('Fox and Fire');
        const { body } = await fetch(new URL('/events', address));
        const events = body?.getReader();
        const next = async () => {
            const { value } = (await events?.read()) ?? {};
            return JSON.parse(new TextDecoder().decode(value).slice(6));
        };
        const first = await next();
        writeFileSync(game, good.replace("second: 'coin'", "second: 'coins'"));
        const wrong = await next();
        expect(wrong.problem).toContain('but got "coins"');
        expect(wrong.version).toBe(first.version);
        expect(await page()).toContain('Fox and Fire');
        writeFileSync(game, good.replace('Fox and Fire', 'Wolf and Fire'));
        const right = await next();
        expect(right.problem).toBeUndefined();
        expect(right.version).not.toBe(first.version);
        expect(await page()).toContain('Wolf and Fire');
        // Many editors save by putting a new file in the place of the old one.
        for (const name of ['Otter', 'Heron', 'Badger']) {
            writeFileSync(`${game}.new`, good.replace('Fox', name));
            renameSync(`${game}.new`, game);
            let shown = await next();
            while (!(await page()).includes(`${name} and Fire`))
                shown = await next();
            expect(shown.problem).toBeUndefined();
        }
        await events?.cancel();
    } finally {
        live.server.kill();
        other.server.kill();
    }
}, 30_000);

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
            'scripts/dev-server.mjs',
            'scripts/trials.mjs',
            'src/gamespec/simulation.ts',
            'template/AGENTS.md',
            'template/game.ts',
        ]),
    );
    expect(paths.filter((path) => /\.test\.|deprecated/.test(path))).toEqual(
        [],
    );
    // The repository's own instructions are for work on the library.
    expect(paths.filter((path) => /(AGENTS|CLAUDE)\.md$/.test(path))).toEqual([
        'template/AGENTS.md',
        'template/CLAUDE.md',
    ]);
});
