/**
 * Builds the public site: the library's homepage, a page about making a game with a
 * coding agent, every game under demos/, a page that lists the case studies among
 * them, and one at each address of a game that moved to the arcade.
 *
 *   npm run site:build -- <new-output-dir>
 *
 * Each game is played for a few seconds to take its picture, so one that throws
 * or never starts fails the build and is not published.
 */
import { execFileSync } from 'node:child_process';
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { games as listed } from './games.mjs';
import { arcade, moved } from './moved.mjs';

/** Where the site is served. Link previews need whole addresses. */
const address = 'https://pmark.github.io/web-game-dsl/';
const repository = 'https://github.com/pmark/web-game-dsl';

const root = fileURLToPath(new URL('../', import.meta.url));
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || existsSync(destination))
    throw new Error('Pass a new output directory');

const escapeHtml = (text) =>
    text.replace(
        /[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );

/** Builds one game the way its directory says to, and publishes only its page. */
function buildGame(id, scratch) {
    const has = (file) => existsSync(join(root, 'demos', id, file));
    const output = join(scratch, id);
    const command = has('build.mjs')
        ? [`demos/${id}/build.mjs`, output]
        : has('index.html')
          ? [
                  'node_modules/vite/bin/vite.js',
                  'build',
                  `demos/${id}`,
                  '--base=./',
                  `--outDir=${output}`,
              ]
          : ['scaffold/build.mjs', output, `demos/${id}/game.ts`];
    execFileSync(process.execPath, command, {
        cwd: root,
        stdio: ['ignore', 'ignore', 'inherit'],
    });
    // The scaffold also stages source files, which the site has no use for.
    const staged = command[0] === 'scaffold/build.mjs';
    mkdirSync(join(destination, id), { recursive: true });
    for (const name of staged ? ['index.html'] : readdirSync(output))
        cpSync(join(output, name), join(destination, id, name), {
            recursive: true,
        });
}

/** Plays a game for a few seconds, saves its picture and returns its title. */
async function takePicture(browser, origin, { id, picture = {} }) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
        await page.goto(`${origin}${id}/${picture.open ?? ''}`);
        const title = await page.title();
        if (!picture.open)
            await page
                .locator(
                    picture.press ??
                        'button:visible:enabled:not([data-player])',
                )
                .first()
                .click();
        const canvas = page
            .locator('canvas:visible:not([aria-hidden])')
            .first();
        await canvas.scrollIntoViewIfNeeded();
        const box = await canvas.boundingBox();
        if (!box) throw new Error('No visible canvas after pressing start');
        const end = Date.now() + (picture.seconds ?? 4) * 1000;
        const steer = !picture.open && !picture.press;
        if (steer) {
            await page.mouse.move(
                box.x + box.width / 2,
                box.y + box.height / 2,
            );
            await page.mouse.down();
        }
        for (let angle = 0; Date.now() < end; angle += 0.15) {
            if (steer)
                await page.mouse.move(
                    box.x + box.width * (0.5 + 0.3 * Math.cos(angle)),
                    box.y + box.height * (0.5 + 0.3 * Math.sin(angle)),
                );
            await page.waitForTimeout(50);
        }
        await page.screenshot({
            path: join(destination, id, 'picture.jpg'),
            type: 'jpeg',
            quality: 82,
            clip: box,
            // A short game may be over by now, but its picture is of the game.
            style: '[data-menu] { display: none !important; }',
        });
        if (errors.length) throw new Error(errors.join('\n'));
        return title;
    } catch (error) {
        throw new Error(`${id}: ${error.message}`);
    } finally {
        await page.close();
    }
}

/** What a chat app shows when someone shares the link. */
const linkPreview = ({ title, about, path, picture }) =>
    Object.entries({
        'og:type': 'website',
        'og:title': title,
        'og:description': about,
        'og:url': address + path,
        'og:image': address + picture,
        'twitter:card': 'summary_large_image',
    })
        .map(([name, value]) => {
            const key = name.startsWith('og:') ? 'property' : 'name';
            return `<meta ${key}="${name}" content="${escapeHtml(value)}">`;
        })
        .join('\n');

function addLinkPreview(game) {
    const file = join(destination, game.id, 'index.html');
    const html = readFileSync(file, 'utf8');
    if (!html.includes('</title>')) throw new Error(`${game.id} has no title`);
    const tags = linkPreview({
        ...game,
        path: `${game.id}/`,
        picture: `${game.id}/picture.jpg`,
    });
    writeFileSync(
        file,
        html.replace(
            /<title>[^<]*<\/title>/,
            () => `<title>${escapeHtml(game.title)}</title>\n${tags}`,
        ),
    );
}

/** What shows who plays, on the pages that list games. */
let playerScript = '';

/** Fills in a page from site/ and publishes it. */
function writePage(template, path, parts) {
    const filled = {
        PLAYER: playerScript,
        ...parts,
        STYLE: readFileSync(join(root, 'site/site.css'), 'utf8'),
    };
    writeFileSync(
        join(destination, path, 'index.html'),
        readFileSync(join(root, 'site', template), 'utf8').replace(
            /\{\{(\w+)\}\}/g,
            (_, name) => filled[name],
        ),
    );
}

function writePlay(shown) {
    mkdirSync(join(destination, 'play'));
    writePage('play.html', 'play', {
        PREVIEW: linkPreview({
            title: 'Case studies: Web Game DSL',
            about: 'Small games, each here to show one thing that a short list of rules can do.',
            path: 'play/',
            picture: `${shown[0].id}/picture.jpg`,
        }),
        GAMES: shown
            .map(
                ({ id, title, shows, about }) => `
<div class="first">
<a href="../${id}/"><img src="../${id}/picture.jpg" alt=""></a>
<div>
<h2>${escapeHtml(title)}</h2>
<h3>${escapeHtml(shows)}</h3>
<p>${escapeHtml(about)}</p>
<a class="play" href="../${id}/">Play</a>
<a href="${repository}/tree/main/demos/${id}">See how it works</a>
</div>
</div>`,
            )
            .join(''),
    });
}

/** Answers at the old address of each game that moved to the arcade. */
function writeMoved() {
    for (const [id, to] of Object.entries(moved)) {
        const open = arcade && to;
        const address = escapeHtml(arcade + to);
        mkdirSync(join(destination, id));
        writePage('moved.html', id, {
            FORWARD: open
                ? `<meta http-equiv="refresh" content="0; url=${address}">\n<link rel="canonical" href="${address}">`
                : '',
            TITLE: to ? 'This moved to the arcade' : 'This game has retired',
            SAYS: open
                ? 'You should be there in a moment.'
                : to
                  ? 'The arcade opens soon. Until then, there are a few games to play here.'
                  : 'There are a few other games to play here.',
            LINK: open
                ? `<a class="play" href="${address}">Go to the arcade</a>`
                : '<a class="play" href="../play/">Play</a>',
        });
    }
}

/** Prints code for a page, with its text values colored. */
const code = (text) =>
    escapeHtml(text).replace(/'[^'\n]*'/g, (value) => `<i>${value}</i>`);

/** Bundles a file of the site, and returns the code. */
async function bundle(file, options) {
    const { outputFiles } = await build({
        absWorkingDir: root,
        entryPoints: [file],
        bundle: true,
        write: false,
        target: 'es2020',
        ...options,
    });
    return outputFiles[0].text;
}

/**
 * Writes the library's homepage. Its rules come from the code that runs them, in
 * site/home-rules.ts. People share this page, so its picture is a file someone
 * has looked at: the page at 1200 by 630, saved as site/home.jpg.
 */
async function writeHome(browser, origin, studies, rules) {
    const script = await bundle('site/home.ts', {
        format: 'iife',
        minify: true,
    });
    const title = 'Web Game DSL';
    const about =
        'Describe a game as a short list of rules. The engine plays it, on a phone or a computer.';
    const { rule, message } = rules.mistake();
    const titleOf = (id) => {
        const game = studies.find((one) => one.id === id);
        if (!game) throw new Error(`The homepage shows ${id}, which is gone`);
        return game.title;
    };
    cpSync(join(root, 'site/home.jpg'), join(destination, 'picture.jpg'));
    writePage('home.html', '', {
        TITLE: `${title}: games from a short list of rules`,
        ABOUT: about,
        PREVIEW: `${linkPreview({
            title,
            about,
            path: '',
            picture: 'picture.jpg',
        })}
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Web Game DSL, in colored bricks under a row of game screens">`,
        REPOSITORY: repository,
        DOCS: `${repository}/blob/main/docs/`,
        WALL: studies
            .map(
                // Not a stop for the Tab key, as those that don't fit are out of
                // sight. The list of games has them all.
                ({ id }) =>
                    `\n<a href="${id}/" tabindex="-1"><img src="${id}/picture.jpg" alt=""></a>`,
            )
            .join(''),
        STEPS: rules.steps
            .map(
                (step, i) => `
<li${
                    i ? '' : ' class="in"'
                }><button type="button" aria-expanded="${!i}">${escapeHtml(
                    step.title,
                )}</button>
<div><p>${escapeHtml(step.about)}</p>
<pre tabindex="0"><code>${code(
                    rules.printInside(step.adds),
                )}</code></pre></div></li>`,
            )
            .join(''),
        RULES: rules
            .caseStudies()
            .map(
                (one) => `
<li><a href="${one.id}/"><img src="${
                    one.id
                }/picture.jpg" alt="Play ${escapeHtml(titleOf(one.id))}" loading="lazy"></a>
<div><h3>${escapeHtml(one.title)}</h3>
<p>${escapeHtml(one.about)}</p>
<p class="credit"><a href="${one.id}/">Play ${escapeHtml(titleOf(one.id))}</a></p></div>
<pre tabindex="0"><code>${code(rules.print(one.rule, 36))}</code></pre></li>`,
            )
            .join(''),
        WRONG: code(rules.print(rule, 50)),
        MESSAGE: escapeHtml(message),
        COMMANDS: escapeHtml(rules.COMMANDS),
        PROMPT: escapeHtml(rules.PROMPT),
        SCRIPT: script.replace(/<\/script/gi, '<\\/script'),
    });
    // Open every step, so one whose game doesn't run is never published.
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(origin);
    for (const button of await page.locator('.steps button').all()) {
        const before = await page.locator('#game').screenshot();
        await button.click();
        await page.waitForTimeout(500);
        if (before.equals(await page.locator('#game').screenshot()))
            errors.push(`Nothing moves in "${await button.textContent()}"`);
    }
    await page.close();
    if (errors.length) throw new Error(`homepage: ${errors.join('\n')}`);
}

/** Writes the page about making a game with a coding agent, from nothing to a link. */
function writeAgents({ PROMPT, RAIN }) {
    const title = 'Ask for a game';
    const about =
        'How to make a game with your own coding agent, from the first prompt to a link you can share.';
    mkdirSync(join(destination, 'agents'));
    cpSync(join(root, 'site/rain.jpg'), join(destination, 'agents/rain.jpg'));
    writePage('agents.html', 'agents', {
        TITLE: title,
        ABOUT: about,
        PREVIEW: linkPreview({
            title: `${title}: Web Game DSL`,
            about,
            path: 'agents/',
            picture: 'picture.jpg',
        }),
        REPOSITORY: repository,
        DOCS: `${repository}/blob/main/docs/`,
        PROMPT: escapeHtml(PROMPT),
        RAIN: code(RAIN),
    });
}

const demos = readdirSync(join(root, 'demos'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
for (const page of ['play', 'agents', ...Object.keys(moved)])
    if (demos.includes(page))
        throw new Error(`demos/${page} would replace the page at ${page}/`);
const games = [
    ...listed.filter(({ id }) => demos.includes(id)),
    ...demos
        .filter((id) => !listed.some((game) => game.id === id))
        .map((id) => ({ id, about: '', unlisted: true })),
];

const scratch = mkdtempSync(join(tmpdir(), 'site-'));
let server;
let browser;
try {
    for (const { id } of games) buildGame(id, scratch);
    server = await preview({
        root,
        logLevel: 'error',
        build: { outDir: destination },
        preview: { port: 0 },
    });
    browser = await chromium.launch(
        process.env.CHROME_PATH
            ? { executablePath: process.env.CHROME_PATH }
            : { channel: 'chrome' },
    );
    const origin = server.resolvedUrls.local[0];
    const published = [];
    for (const game of games) {
        const title = await takePicture(browser, origin, game);
        published.push({ ...game, title });
        addLinkPreview(published.at(-1));
        console.log(`ok   ${game.id}: ${title}`);
    }
    const studies = published.filter(({ unlisted }) => !unlisted);
    playerScript = (
        await bundle('site/player.ts', { format: 'iife', minify: true })
    ).replace(/<\/script/gi, '<\\/script');
    writePlay(studies);
    writeMoved();
    const rules = await import(
        `data:text/javascript;base64,${Buffer.from(
            await bundle('site/home-rules.ts', {
                format: 'esm',
                platform: 'node',
            }),
        ).toString('base64')}`
    );
    await writeHome(browser, origin, studies, rules);
    writeAgents(rules);
    cpSync(join(root, 'llms.txt'), join(destination, 'llms.txt'));
    // GitHub Pages would otherwise run the files through Jekyll.
    writeFileSync(join(destination, '.nojekyll'), '');
} finally {
    await browser?.close();
    server?.httpServer.close();
    rmSync(scratch, { recursive: true, force: true });
}
