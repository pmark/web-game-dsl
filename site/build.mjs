/**
 * Builds the public site: the library's homepage, a page about making a game with a
 * coding agent, every game under demos/, a page that lists them, one for the
 * tributes to retro games and one that announces them.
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

/** `up` leads from the page that shows the card to the top of the site. */
const card = ({ id, title, about, inspiredBy }, up = '', heading = 'h2') => `
<li><a href="${up}${id}/">
<img src="${up}${id}/picture.jpg" alt="" loading="lazy">
<${heading}>${escapeHtml(title)}</${heading}>
<p>${escapeHtml(about)}</p>${
    inspiredBy
        ? `\n<p class="credit">Inspired by ${escapeHtml(inspiredBy)}</p>`
        : ''
}
</a></li>`;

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
    const first = shown.filter(({ featured }) => featured);
    const rest = shown.filter(({ featured }) => !featured);
    mkdirSync(join(destination, 'play'));
    writePage('play.html', 'play', {
        PREVIEW: linkPreview({
            title: 'Play the games: Web Game DSL',
            about: 'Small games for phones and the web. Each one is mostly a short list of rules.',
            path: 'play/',
            picture: `${first[0].id}/picture.jpg`,
        }),
        FEATURED: first
            .map(
                ({ id, title, about }) => `
<a class="first" href="../${id}/">
<img src="../${id}/picture.jpg" alt="">
<div>
<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(about)}</p>
<span class="play">Play</span>
</div>
</a>`,
            )
            .join(''),
        CARDS: rest.map((game) => card(game, '../')).join(''),
    });
}

/** The screens at the top of the homepage. One that isn't published is left out. */
const WALL = [
    'polar-eddy',
    'fathom',
    'honey-hurry',
    'moth-hour',
    'crater-post',
    'pocket-comet',
    'lantern-dragon',
    'yeti-airlift',
    'ember-road',
    'rose-window',
    'undertow',
    'lambs-away',
];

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
async function writeHome(browser, origin, published, rules) {
    const script = await bundle('site/home.ts', {
        format: 'iife',
        minify: true,
    });
    const title = 'Web Game DSL';
    const about =
        'Describe a game as a short list of rules. The engine plays it, on a phone or a computer.';
    const { rule, message } = rules.mistake();
    const titleOf = (id) => {
        const game = published.find((one) => one.id === id);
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
        WALL: WALL.filter((id) => published.some((game) => game.id === id))
            .map(
                // Not a stop for the Tab key, as those that don't fit are out of
                // sight. The list of games has them all.
                (id) =>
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
            .fromGames()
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
        COUNT: String(published.filter(({ inspiredBy }) => !inspiredBy).length),
        TRIBUTES: String(
            published.filter(({ inspiredBy }) => inspiredBy).length,
        ),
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

/** Writes the page of tributes, then takes its own picture for link previews. */
async function writeRetro(browser, origin, tributes) {
    const about =
        'Tributes to simple arcade games, each rebuilt from a short list of rules.';
    mkdirSync(join(destination, 'retro'));
    writePage('retro.html', 'retro', {
        ABOUT: about,
        PREVIEW: linkPreview({
            title: 'Retro games',
            about,
            path: 'retro/',
            picture: 'retro/picture.jpg',
        }),
        GAMES: tributes.length
            ? `<ul>${tributes.map((game) => card(game, '../')).join('')}\n</ul>`
            : `<div class="empty">
<p>The first tribute isn’t ready yet. There are other games to play until then.</p>
<a class="play" href="../play/">See all games</a>
</div>`,
    });
    const page = await browser.newPage({
        viewport: { width: 800, height: 420 },
        deviceScaleFactor: 2,
    });
    await page.goto(`${origin}retro/`);
    await page.screenshot({
        path: join(destination, 'retro/picture.jpg'),
        type: 'jpeg',
        quality: 82,
    });
    await page.close();
}

/**
 * Writes the page that announces the retro games, by the year of each original.
 * People share this one, so its picture is a file someone has looked at. To take
 * it again, such as when the number of games in it changes, open the page at 1200 by 630 and save a screenshot as site/arcade.jpg.
 */
function writeArcade(tributes, others) {
    const years = {};
    for (const game of tributes) {
        const [year] = game.inspiredBy.match(/\d{4}/) ?? [];
        if (!year) throw new Error(`${game.id}: inspiredBy needs a year`);
        years[year] = [...(years[year] ?? []), game];
    }
    const order = Object.keys(years);
    const title = 'The arcade is open';
    const about = `${tributes.length} new games in the spirit of the arcade classics. Free, right in your browser.`;
    mkdirSync(join(destination, 'arcade'));
    cpSync(
        join(root, 'site/arcade.jpg'),
        join(destination, 'arcade/picture.jpg'),
    );
    writePage('arcade.html', 'arcade', {
        TITLE: title,
        ABOUT: about,
        PREVIEW: `${linkPreview({
            title,
            about,
            path: 'arcade/',
            picture: 'arcade/picture.jpg',
        })}
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The arcade is open, in colored bricks under a row of game screens">`,
        WALL: tributes
            .map(({ id }) => `\n<img src="../${id}/picture.jpg" alt="">`)
            .join(''),
        COUNT: String(tributes.length),
        FROM: order[0],
        TO: order.at(-1),
        YEARS: order
            .map(
                (year) => `<section class="year">
<h2>${year}</h2>
<ul>${years[year].map((game) => card(game, '../', 'h3')).join('')}
</ul>
</section>`,
            )
            .join('\n'),
        OTHERS: String(others),
    });
}

const demos = readdirSync(join(root, 'demos'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
for (const page of ['play', 'retro', 'arcade', 'agents'])
    if (demos.includes(page))
        throw new Error(`demos/${page} would replace the page at ${page}/`);
const games = [
    ...listed.filter(({ id }) => demos.includes(id)),
    ...demos
        .filter((id) => !listed.some((game) => game.id === id))
        .map((id) => ({ id, about: '' })),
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
    const tributes = published.filter(({ inspiredBy }) => inspiredBy);
    const others = published.filter(({ inspiredBy }) => !inspiredBy);
    playerScript = (
        await bundle('site/player.ts', { format: 'iife', minify: true })
    ).replace(/<\/script/gi, '<\\/script');
    writePlay(others);
    const rules = await import(
        `data:text/javascript;base64,${Buffer.from(
            await bundle('site/home-rules.ts', {
                format: 'esm',
                platform: 'node',
            }),
        ).toString('base64')}`
    );
    await writeHome(browser, origin, published, rules);
    writeAgents(rules);
    await writeRetro(browser, origin, tributes);
    if (tributes.length) writeArcade(tributes, others.length);
    cpSync(join(root, 'llms.txt'), join(destination, 'llms.txt'));
    // GitHub Pages would otherwise run the files through Jekyll.
    writeFileSync(join(destination, '.nojekyll'), '');
} finally {
    await browser?.close();
    server?.httpServer.close();
    rmSync(scratch, { recursive: true, force: true });
}
