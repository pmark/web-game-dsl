/**
 * Builds the public site: every game under demos/, a page that lists them and
 * a page for the tributes to retro games.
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
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { games as listed } from './games.mjs';

/** Where the site is served. Link previews need whole addresses. */
const address = 'https://pmark.github.io/web-game-dsl/';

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
                .locator(picture.press ?? 'button:visible:enabled')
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
const card = ({ id, title, about, inspiredBy }, up = '') => `
<li><a href="${up}${id}/">
<img src="${up}${id}/picture.jpg" alt="" loading="lazy">
<h2>${escapeHtml(title)}</h2>
<p>${escapeHtml(about)}</p>${
    inspiredBy
        ? `\n<p class="credit">Inspired by ${escapeHtml(inspiredBy)}</p>`
        : ''
}
</a></li>`;

/** Fills in a page from site/ and publishes it. */
function writePage(template, path, parts) {
    const filled = {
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

function writeIndex([first, ...rest]) {
    writePage('index.html', '', {
        PREVIEW: linkPreview({
            title: 'Web Game DSL: play the games',
            about: 'Small games for phones and the web. Each one is mostly a short list of rules.',
            path: '',
            picture: `${first.id}/picture.jpg`,
        }),
        FIRST_ID: first.id,
        FIRST_TITLE: escapeHtml(first.title),
        FIRST_ABOUT: escapeHtml(first.about),
        CARDS: rest.map((game) => card(game)).join(''),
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
<a class="play" href="../">See all games</a>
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

const demos = readdirSync(join(root, 'demos'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name);
if (demos.includes('retro'))
    throw new Error('demos/retro would replace the page of retro games');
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
    writeIndex(published.filter(({ inspiredBy }) => !inspiredBy));
    await writeRetro(
        browser,
        origin,
        published.filter(({ inspiredBy }) => inspiredBy),
    );
    // GitHub Pages would otherwise run the files through Jekyll.
    writeFileSync(join(destination, '.nojekyll'), '');
} finally {
    await browser?.close();
    server?.httpServer.close();
    rmSync(scratch, { recursive: true, force: true });
}
