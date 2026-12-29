#!/usr/bin/env node
/** The command line that games in their own folder use. */
import { spawnSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const { version, devDependencies } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
);

const HELP = `web-game-dsl ${version}

  web-game-dsl new <folder>                Start a game in a new folder
  web-game-dsl new <folder> --from pond    Start from a copy of an example
  web-game-dsl examples                    List the examples
  web-game-dsl dev [game.ts]               Show the game in a browser, and again after every change
                                           --phone lets phones on this Wi-Fi open it, --no-open opens nothing
  web-game-dsl build [game.ts] [out.html]  Check the rules and make one HTML file (dist/index.html)
  web-game-dsl check [game.ts]             Play the game with bots and refuse it if it is broken (needs bot.ts)
  web-game-dsl fps [page.html]             Play the page and measure its frame rate (needs Chrome)
  web-game-dsl trials [bot.ts] [runs]      Play the game many times with its bots

Guides: ${join(root, 'docs')}`;

function fail(message) {
    console.error(message);
    process.exit(1);
}

/** The demos that are only a game definition, so that a copy works anywhere. */
const examples = readdirSync(join(root, 'demos')).filter(
    (id) =>
        existsSync(join(root, 'demos', id, 'game.ts')) &&
        !['build.mjs', 'index.html'].some((file) =>
            existsSync(join(root, 'demos', id, file)),
        ),
);

/**
 * Copies an example's files, with their imports as a game in its own folder has them.
 * One that builds on another example gets that one too, in a folder inside.
 */
function copyExample(from, target, within = []) {
    if (within.includes(from))
        throw new Error(
            `The examples ${from} and ${within.at(-1)} need each other`,
        );
    const own = join(root, 'demos', from);
    const others = new Set();
    /** What an import in one of its folders is called in the copy. */
    const renamed = (whole, path, folder) => {
        const [place, name, ...rest] = relative(root, resolve(folder, path))
            .replace(/\.js$/, '')
            .split(sep);
        if (place === 'src' && name === 'gamespec')
            return `'web-game-dsl/${rest.join('/')}'`;
        if (place === 'scaffold' && name === 'definition')
            return "'web-game-dsl'";
        if (place !== 'demos' || name === from || !rest.length) return whole;
        others.add(name);
        const up = relative(folder, own).split(sep).join('/') || '.';
        return `'${up}/${name}/${rest.join('/')}'`;
    };
    const copy = (folder, to) => {
        mkdirSync(to, { recursive: true });
        for (const entry of readdirSync(folder, { withFileTypes: true })) {
            const { name } = entry;
            if (/\.test\.ts$|\.md$/.test(name)) continue;
            if (entry.isDirectory()) {
                copy(join(folder, name), join(to, name));
                continue;
            }
            const text = readFileSync(join(folder, name), 'utf8')
                .replace(
                    `npm run trials -- ${from}`,
                    'npm run trials -- bot.ts',
                )
                .replace(/'(\.\.\/[^'\s]+)'/g, (whole, path) =>
                    renamed(whole, path, folder),
                );
            writeFileSync(join(to, name), text);
        }
    };
    copy(own, target);
    for (const other of others)
        copyExample(other, join(target, other), [...within, from]);
}

/** Whether a game draws in 3D, which needs ThreeJS. */
const drawsIn3D = (target) =>
    readdirSync(target)
        .filter((name) => name.endsWith('.ts'))
        .some((name) =>
            /'web-game-dsl\/(scene3d|backdrop|models)'/.test(
                readFileSync(join(target, name), 'utf8'),
            ),
        );

/**
 * Puts the skill where coding agents look for one. Claude Code looks in a folder
 * of its own, so that gets a pointer: links between folders don't work everywhere.
 */
function addSkill(target) {
    // A clone on Windows may have other line endings.
    const skill = readFileSync(
        join(root, 'template/skill/SKILL.md'),
        'utf8',
    ).replaceAll('\r\n', '\n');
    const [heading] = skill.match(/^---\n[\s\S]*?\n---\n/);
    const texts = {
        '.agents': skill,
        '.claude': `${heading}\nRead \`.agents/skills/make-game/SKILL.md\` in this game's folder, and follow it.\n`,
    };
    for (const [place, text] of Object.entries(texts)) {
        const folder = join(target, place, 'skills/make-game');
        mkdirSync(folder, { recursive: true });
        writeFileSync(join(folder, 'SKILL.md'), text);
    }
}

function create(folder, from) {
    if (!folder) fail('Pass a folder for the new game');
    const target = resolve(folder);
    if (existsSync(target) && !statSync(target).isDirectory())
        fail(`${target} is a file. Pass a new folder`);
    if (existsSync(target) && readdirSync(target).length)
        fail(`${target} already has files in it. Pass a new folder`);
    if (from !== undefined && !examples.includes(from))
        fail(
            `No example "${from}" can be copied. Use one of: ${examples.join(
                ', ',
            )}`,
        );

    mkdirSync(target, { recursive: true });
    for (const name of ['AGENTS.md', 'CLAUDE.md', 'tsconfig.json'])
        cpSync(join(root, 'template', name), join(target, name));
    addSkill(target);
    cpSync(join(root, 'template/NOTES.md'), join(target, 'NOTES.md'));
    // npm leaves out a file with this name when it publishes a package.
    writeFileSync(join(target, '.gitignore'), 'node_modules/\ndist/\n');
    if (from === undefined)
        cpSync(join(root, 'template/game.ts'), join(target, 'game.ts'));
    else copyExample(from, target);

    // In a clone, the game uses that clone. npm would link to it, and an agent that
    // reads a guide through the link would also get the clone's AGENTS.md, which is
    // for work on the library. A copy has only what the package has.
    const clone = existsSync(join(root, '.git'));
    if (clone) writeFileSync(join(target, '.npmrc'), 'install-links=true\n');
    const path = relative(target, root).split(sep).join('/');
    const name = basename(target)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const about = {
        name: name || 'my-game',
        private: true,
        type: 'module',
        scripts: {
            dev: 'web-game-dsl dev',
            build: 'web-game-dsl build',
            'check:types': 'tsc',
            'check:game': 'web-game-dsl check',
            'check:fps': 'web-game-dsl fps',
            check: 'npm run check:types && npm run build && npm run check:fps && npm run check:game',
            trials: 'web-game-dsl trials',
        },
        dependencies: {
            'web-game-dsl': clone ? `file:${path}` : `^${version}`,
            ...(drawsIn3D(target) && { three: devDependencies.three }),
        },
        devDependencies: {
            typescript: '^5.4.2',
            ...(drawsIn3D(target) && {
                '@types/three': devDependencies['@types/three'],
            }),
        },
    };
    writeFileSync(
        join(target, 'package.json'),
        `${JSON.stringify(about, null, 2)}\n`,
    );
    console.log(`Made a game in ${target}. Next:

  cd "${folder}"
  npm install
  npm run dev     # shows the game in your browser

AGENTS.md there tells a coding agent how to go on.`);
}

/** Runs a script of this package on files of the game. */
function script(name, ...values) {
    const { status } = spawnSync(
        process.execPath,
        [join(root, 'scripts', name), ...values],
        { stdio: 'inherit' },
    );
    process.exitCode = status ?? 1;
}

/** Reads the command line, and explains a flag that doesn't exist in one line. */
function read() {
    try {
        return parseArgs({
            allowPositionals: true,
            options: {
                from: { type: 'string' },
                help: { type: 'boolean', short: 'h' },
                phone: { type: 'boolean' },
                'no-open': { type: 'boolean' },
            },
        });
    } catch (error) {
        return fail(`${error.message}\n\n${HELP}`);
    }
}
const { values, positionals } = read();
const [command, ...rest] = positionals;
const existing = (path) => {
    const file = resolve(path);
    return existsSync(file) ? file : fail(`There is no ${file}`);
};

if (values.help || !command) console.log(HELP);
else if (command === 'new') create(rest[0], values.from);
else if (command === 'examples') console.log(examples.join('\n'));
else if (command === 'build') {
    const { buildPage } = await import('../scaffold/page.mjs');
    const { html } = await buildPage(existing(rest[0] ?? 'game.ts'));
    const output = resolve(rest[1] ?? 'dist/index.html');
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, html);
    console.log(`Made ${output}. Open it in a browser`);
} else if (command === 'dev') {
    const { serve } = await import('../scripts/dev-server.mjs');
    await serve(existing(rest[0] ?? 'game.ts'), {
        phone: values.phone,
        open: !values['no-open'],
    });
} else if (command === 'check')
    script('check-game.mjs', existing(rest[0] ?? 'game.ts'));
else if (command === 'fps')
    script('check-frame-rate.mjs', existing(rest[0] ?? 'dist/index.html'));
else if (command === 'trials')
    script('trials.mjs', existing(rest[0] ?? 'bot.ts'), rest[1] ?? '100');
else fail(`There is no command "${command}".\n\n${HELP}`);
