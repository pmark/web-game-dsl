/**
 * Keeps the path of someone new true: what llms.txt says works, each example it
 * offers can be copied out of the repository, and the npm package is complete.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
    cpSync,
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
import { players, specFor } from '../../demos/honey-hurry/bot';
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
        const [, was, is] = text.match(/`drop`, change `(.*)` to `(.*)`/) ?? [];
        const rules = read('demos/honey-hurry/spec.ts');
        expect(rules.split(`id: 'drop', radius: 0.3, ${was} }`)).toHaveLength(
            2,
        );
        const spec = specFor(1);
        const kinds = spec.kinds.map((kind) =>
            kind.id === 'drop'
                ? { ...kind, ...new Function(`return {${is}}`)() }
                : kind,
        );
        /** The most flowers and the most workers there are at once in 15 seconds. */
        const most = (played: typeof spec) => {
            const { step, snapshot, order, can } = createSimulation(played);
            const player = players.keeper();
            const seen = { flower: 0, worker: 0 };
            for (let tick = 0; tick < 300; tick++) {
                const { entities } = step(player(snapshot(), order, can));
                for (const id of ['flower', 'worker'] as const)
                    seen[id] = Math.max(
                        seen[id],
                        entities.filter(({ kind }) => kind === id).length,
                    );
            }
            return seen;
        };
        const before = most(spec);
        const after = most({ ...spec, kinds });
        expect(after.flower).toBeGreaterThan(before.flower * 3);
        expect(after.worker).toBeGreaterThan(before.worker * 1.5);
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
        const offered = [...text.matchAll(/^ {3}- \[`([\w-]+)`\].*$/gm)];
        expect(offered).toHaveLength(8);
        // The others say that they are only to read.
        const copied = offered
            .filter(([line]) => !line.endsWith('(to read, not to copy)'))
            .map(([, id]) => id);
        expect(copied).toHaveLength(5);
        expect(copied.filter((id) => !examples.includes(id))).toEqual([]);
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

test('the types of a flat game need nothing from ThreeJS', () => {
    const seen = new Set<string>();
    const visit = (path: string) => {
        if (seen.has(path)) return;
        seen.add(path);
        for (const [, from] of read(path).matchAll(
            // Not the ones in comments, which are examples.
            /^(?:import|export|}).* from '([^']+)'/gm,
        )) {
            expect([path, from]).not.toEqual([path, 'three']);
            if (from.startsWith('.'))
                visit(join(path, '..', from.replace(/\.js$/, '.ts')));
        }
    };
    visit('scaffold/index.ts');
    expect(seen).toContain('src/gamespec/chase.ts');
});

test('a 3D example brings ThreeJS, and the example that it builds on', () => {
    const at = join(scratch, 'three-dee');
    cli(scratch, 'new', 'three-dee', '--from', 'sheepdog-3d');
    const { dependencies, devDependencies } = JSON.parse(
        readFileSync(join(at, 'package.json'), 'utf8'),
    );
    expect(dependencies.three).toBeDefined();
    expect(devDependencies['@types/three']).toBeDefined();
    expect(existsSync(join(at, 'sheepdog/spec.ts'))).toBe(true);
    cli(scratch, 'new', 'two-dee');
    expect(
        readFileSync(join(scratch, 'two-dee/package.json'), 'utf8'),
    ).not.toContain('three');
});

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

    test('has an agent build on ideas, whichever file it starts from', () => {
        for (const start of [
            'llms.txt',
            'template/AGENTS.md',
            'template/skill/SKILL.md',
            'docs/gamespec-authoring.md',
            '.agents/skills/gamespec-build/SKILL.md',
        ]) {
            const text = read(start).replace(/\s+/g, ' ');
            expect([start, /yes, and/i.test(text)]).toEqual([start, true]);
            expect(text).toMatch(/one easy question|Ask one question/);
            expect(text).toMatch(/without waiting/);
        }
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
        const told =
            at('.agents') +
            read('template/AGENTS.md') +
            read('template/NOTES.md') +
            read('template/GAME-TASTE.md');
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

test('a new game writes nothing outside its own folder', () => {
    const games = join(scratch, 'games');
    mkdirSync(games);
    expect(cli(games, 'new', 'one').status).toBe(0);
    expect(cli(games, 'new', 'two', '--from', 'pond').status).toBe(0);
    expect(readdirSync(games).sort()).toEqual(['one', 'two']);
    for (const id of ['one', 'two'])
        expect(readFileSync(join(games, id, 'NOTES.md'), 'utf8')).toBe(
            read('template/NOTES.md'),
        );
    // The agent makes the shared file from this one, when there is something to write.
    const skill = readFileSync(
        join(games, 'two/.agents/skills/make-game/SKILL.md'),
        'utf8',
    );
    const [, from] =
        skill.match(/node_modules\/web-game-dsl\/(\S+\.md)`/) ?? [];
    expect(existsSync(join(root, from))).toBe(true);
    for (const text of [skill, read('template/AGENTS.md')])
        expect(text).toContain('`../GAME-TASTE.md`');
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

test('a later level that the page could not draw is refused', () => {
    cli(scratch, 'new', 'levels');
    const game = join(scratch, 'levels/game.ts');
    const good = readFileSync(game, 'utf8');
    const build = (next: string) => {
        writeFileSync(
            game,
            good.replace('    spec: {', `    next: ${next},\n    spec: {`),
        );
        return cli(join(scratch, 'levels'), 'build');
    };
    expect(
        build('(n) => (n < 4 ? { ...game.spec, seed: n } : undefined)').status,
    ).toBe(0);
    expect(
        build('(n) => ({ ...game.spec, counters: { coins: 0, extra: n } })')
            .stderr,
    ).toBe(
        'TypeError: Invalid next: level 2 needs the same kinds, statuses, counters and arena as the first\n',
    );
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
            'scaffold/check.ts',
            'scripts/check-buttons.mjs',
            'scripts/check-frame-rate.mjs',
            'scripts/check-game.mjs',
            'scripts/dev-server.mjs',
            'scripts/load.mjs',
            'scripts/trials.mjs',
            'src/gamespec/simulation.ts',
            'template/AGENTS.md',
            'template/NOTES.md',
            'template/GAME-TASTE.md',
            'template/game.ts',
            'template/skill/SKILL.md',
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
