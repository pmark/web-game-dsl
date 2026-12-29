/**
 * Measures how often each game's canvas really changes while it is played.
 *
 *   npm run check:fps                      every game under demos/ and the scaffold
 *   npm run check:fps -- page.html [...]   built pages, such as a staged experiment
 *
 * It counts display frames whose drawn shapes differ from the frame before.
 * Counting requestAnimationFrame callbacks alone would pass a game that
 * redraws the same picture 60 times a second between slow ticks.
 *
 * It also fails a game whose arcade buttons are out of line or cut off.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { buttonFaults } from './check-buttons.mjs';

const MINIMUM_FPS = 50;
const SAMPLE_MS = 2000;
const MINIMUM_CHANGES = 10;
const AUTOPLAY = '?autoplay';
/** Slows the page's CPU to stand in for a mid-range phone. */
const CPU_SLOWDOWN = 4;

const root = fileURLToPath(new URL('../', import.meta.url));

/** Runs in the page before the game: fingerprints the shapes drawn in each frame. */
function instrument() {
    const shapes = [
        'arc',
        'arcTo',
        'bezierCurveTo',
        'drawImage',
        'ellipse',
        'fillRect',
        'lineTo',
        'moveTo',
        'quadraticCurveTo',
        'rect',
        'rotate',
        'roundRect',
        'scale',
        'setTransform',
        'strokeRect',
        'transform',
        'translate',
    ];
    let drawn = '';
    let shown = '';
    let changes = [];
    let frames = [];
    const context = CanvasRenderingContext2D.prototype;
    for (const name of shapes) {
        const original = context[name];
        context[name] = function (...values) {
            drawn += `${name}${values.filter((v) => typeof v === 'number')};`;
            return original.apply(this, values);
        };
    }
    // WebGL shapes are in the lists sent to the graphics processor. A backdrop
    // is hidden from screen readers, and must not count for a slow game above it.
    const webgl = WebGL2RenderingContext.prototype;
    for (const name of ['bufferData', 'bufferSubData']) {
        const original = webgl[name];
        webgl[name] = function (...values) {
            const list = values.find(ArrayBuffer.isView);
            if (list?.length && !this.canvas.closest?.('[aria-hidden]')) {
                drawn += name;
                // A few numbers from all along it, as reading all would be slow.
                for (let i = 0; i < 32; i++)
                    drawn += `,${list[Math.floor((i * list.length) / 32)]}`;
            }
            return original.apply(this, values);
        };
    }
    requestAnimationFrame(function frame(now) {
        frames.push(now);
        if (drawn && drawn !== shown) {
            shown = drawn;
            changes.push(now);
        }
        drawn = '';
        requestAnimationFrame(frame);
    });
    window.frameRate = {
        clear() {
            frames = [];
            changes = [];
        },
        read: () => ({ frames, changes }),
    };
}

const perSecond = (times) =>
    times.length < 2
        ? 0
        : ((times.length - 1) * 1000) / (times.at(-1) - times[0]);

async function openPage(browser, url) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
    });
    await page.addInitScript(instrument);
    await page.goto(url);
    return page;
}

async function measure(browser, url) {
    const page = await openPage(browser, url);
    try {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setCPUThrottlingRate', {
            rate: CPU_SLOWDOWN,
        });
        const watching = url.endsWith(AUTOPLAY);
        const start = page
            .locator('button:visible:enabled:not([data-player])')
            .first();
        if (!watching && (await start.count())) await start.click();
        const box = await page
            .locator('canvas:visible:not([aria-hidden])')
            .first()
            .boundingBox();
        if (!box) throw new Error('No visible canvas after pressing start');
        // Keep the target ahead of the player so that something should always move.
        const steer = (angle) =>
            page.mouse.move(
                box.x + box.width * (0.4 + 0.3 * Math.cos(angle)),
                box.y + box.height * (0.5 + 0.35 * Math.sin(angle)),
            );
        await steer(0);
        await page.mouse.down();
        // Time for the bot to set up, when nothing is meant to move yet.
        if (watching) await page.waitForTimeout(SAMPLE_MS);
        await page.evaluate(() => window.frameRate.clear());
        const end = Date.now() + SAMPLE_MS;
        for (let angle = 0; Date.now() < end; angle += 0.4) {
            await steer(angle);
            await page.waitForTimeout(50);
        }
        const { frames, changes } = await page.evaluate(() =>
            window.frameRate.read(),
        );
        // Some games stay still until the player builds something, so watch the bot.
        if (changes.length < MINIMUM_CHANGES && !watching)
            return await measure(browser, url + AUTOPLAY);
        if (changes.length < MINIMUM_CHANGES)
            throw new Error(
                `Saw only ${changes.length} moving frames at ${url}, too few to judge. Check that the first button or ?autoplay starts play. In WebGL, only games that send new shapes each frame can be measured`,
            );
        return {
            // Up to the last change, because a round may end during the sample.
            fps: perSecond(changes),
            display: perSecond(frames),
            worstGap: Math.max(
                ...changes.slice(1).map((time, i) => time - changes[i]),
            ),
        };
    } finally {
        await page.close();
    }
}

/**
 * Every directory under demos/ is a game, so a new demo cannot be missed.
 * Each is a name and a function that builds it if needed and returns its URL.
 */
function repositoryGames(origin, scratch) {
    const built =
        (name, ...command) =>
        () => {
            const output = join(scratch, name);
            execFileSync(
                process.execPath,
                [command[0], output, ...command.slice(1)],
                {
                    cwd: root,
                    stdio: ['ignore', 'ignore', 'inherit'],
                },
            );
            return pathToFileURL(join(output, 'index.html')).href;
        };
    const demos = readdirSync(join(root, 'demos'), { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map(({ name }) => {
            const has = (file) => existsSync(join(root, 'demos', name, file));
            if (has('build.mjs'))
                return [name, built(name, `demos/${name}/build.mjs`)];
            if (has('index.html'))
                return [name, () => `${origin}demos/${name}/`];
            return [
                name,
                built(name, 'scaffold/build.mjs', `demos/${name}/game.ts`),
            ];
        });
    return [['scaffold', built('scaffold', 'scaffold/build.mjs')], ...demos];
}

const scratch = mkdtempSync(join(tmpdir(), 'frame-rate-'));
const pages = process.argv.slice(2);
const server = pages.length
    ? undefined
    : await (await import('vite')).createServer({
          root,
          logLevel: 'error',
          server: { port: 0 },
      });
const browser = await chromium.launch(
    process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: 'chrome' },
);
try {
    await server?.listen();
    const games = server
        ? repositoryGames(server.resolvedUrls.local[0], scratch)
        : pages.map((page) => [page, () => pathToFileURL(resolve(page)).href]);

    const blank = await openPage(browser, 'about:blank');
    // A browser that has just started can be slow, so give it a few seconds.
    let available = 0;
    for (let second = 0; second < 5 && available < 55; second++) {
        await blank.evaluate(() => window.frameRate.clear());
        await blank.waitForTimeout(1000);
        const { frames } = await blank.evaluate(() => window.frameRate.read());
        available = Math.max(available, perSecond(frames));
    }
    // The first page to open audio waits for the browser to start its sound
    // system, which would count against whichever game with sound comes first.
    await blank.evaluate(() => new AudioContext().close());
    await blank.close();
    if (available < 55)
        throw new Error(
            `This browser only reaches ${available.toFixed(
                0,
            )} fps on a blank page, so it cannot judge a game`,
        );

    let unmeasured = 0;
    let slowGames = 0;
    let crooked = 0;
    for (const [name, open] of games) {
        let result;
        let faults;
        try {
            const url = open();
            result = await measure(browser, url);
            faults = await buttonFaults(browser, url).catch((error) => [
                `could not be looked at: ${error.message}`,
            ]);
        } catch (error) {
            // One broken game must not hide the results of the others.
            unmeasured++;
            console.error(`FAIL ${name}: ${error.message}`);
            continue;
        }
        const { fps, display, worstGap } = result;
        const slow = fps < MINIMUM_FPS;
        if (slow) slowGames++;
        console.log(
            `${slow ? 'SLOW' : 'ok  '} ${name}: ${fps.toFixed(
                0,
            )} moving frames per second (page ran at ${display.toFixed(
                0,
            )}, longest pause ${worstGap.toFixed(0)} ms)`,
        );
        if (faults.length) {
            crooked++;
            console.error(
                `FAIL ${name}: ${
                    faults.length
                } faults in its buttons, such as\n  ${faults
                    .slice(0, 5)
                    .join('\n  ')}`,
            );
        }
    }
    if (slowGames || unmeasured || crooked) process.exitCode = 1;
    if (slowGames)
        console.error(
            `\nA game must move at ${MINIMUM_FPS} or more frames per second. See "Frame rate" in docs/gamespec-authoring.md.`,
        );
    if (crooked)
        console.error(
            '\nButtons in a row must be in line, with their whole names on the screen. See "Buttons in line" in docs/gamespec-authoring.md.',
        );
} finally {
    await browser.close();
    await server?.close();
    rmSync(scratch, { recursive: true, force: true });
}
