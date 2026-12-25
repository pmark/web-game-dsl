// Plays Lantern Run (fleeing) and Beacon Defense in Chrome at 390x844 with
// touch emulation, then presses Play again.
//
//   node scripts/lab-touch.mjs <path-to-arcadia-lab> [--base <url>] [--shots <dir>]
//
// Without --base it serves the Lab the way the Operator app does: each game
// at /lab/<name>/, allowed to load only its own folder and ../_lab/. With
// --base (for example the Operator's Tailnet address, ending before /lab/)
// it plays the live pages instead. Run it outside a sandbox that blocks
// ports or Chrome.
//
// The page clock is paused and advanced 50 ms at a time. Lantern Run steers
// like a player: it finds the keeper and the nearest lantern by colour on
// the canvas and touches there. Beacon Defense holds one touch at the gate
// line, the same input as src/__tests__/lab-parity/traces.json.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';

const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { base: { type: 'string' }, shots: { type: 'string' } },
});
const lab = resolve(positionals[0] ?? '../lab');
const types = {
    '.html': 'text/html',
    '.mjs': 'text/javascript',
    '.js': 'text/javascript',
    '.css': 'text/css',
};

let server;
let base = values.base?.replace(/\/$/, '');
if (!base) {
    server = createServer((request, response) => {
        const path = decodeURIComponent(
            new URL(request.url, 'http://lab').pathname,
        );
        const [, name, rest] = path.match(/^\/lab\/([^/]+)\/(.*)$/) ?? [];
        const from = request.headers.referer
            ? new URL(request.headers.referer).pathname.split('/')[2]
            : name;
        const folder = name && join(lab, 'experiments', name);
        const file = name && join(folder, rest || 'index.html');
        if (
            !name ||
            (name !== from && name !== '_lab') ||
            !file.startsWith(`${folder}${sep}`) ||
            !existsSync(file)
        ) {
            console.log(`404 ${path}`);
            response.writeHead(404);
            return response.end();
        }
        response.writeHead(200, { 'content-type': types[extname(file)] ?? '' });
        response.end(readFileSync(file));
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${server.address().port}`;
}

const browser = await chromium.launch();
const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
});

const hud = (page) =>
    page.evaluate(() =>
        [...document.querySelectorAll('.hud output')].map(({ value }) => value),
    );

// Centres of the keeper and lanterns, in canvas units, found by colour.
const look = (page) =>
    page.evaluate(() => {
        const canvas = document.querySelector('canvas');
        const { data } = canvas
            .getContext('2d')
            .getImageData(0, 0, canvas.width, canvas.height);
        const near = (k, [r, g, b], slack) =>
            Math.abs(data[k] - r) < slack &&
            Math.abs(data[k + 1] - g) < slack &&
            Math.abs(data[k + 2] - b) < slack;
        const keeper = [];
        const lanterns = [];
        for (let y = 0; y < canvas.height; y += 2)
            for (let x = 0; x < canvas.width; x += 2) {
                const k = (y * canvas.width + x) * 4;
                if (near(k, [0xa3, 0xe6, 0xe0], 12)) keeper.push([x, y]);
                if (near(k, [0xff, 0xca, 0x66], 16)) lanterns.push([x, y]);
            }
        if (!keeper.length || !lanterns.length) return null;
        const at = keeper.reduce(
            ([sx, sy], [x, y]) => [sx + x, sy + y],
            [0, 0],
        );
        const [kx, ky] = at.map((sum) => sum / keeper.length);
        const distance = ([x, y]) => Math.hypot(x - kx, y - ky);
        return lanterns.sort((a, b) => distance(a) - distance(b))[0];
    });

async function play(name, steer) {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.clock.install();
    const response = await page.goto(`${base}/lab/${name}/`);
    await page.waitForSelector('#start');
    await page.clock.pauseAt(new Date(Date.now() + 2_000));
    const touch = await context.newCDPSession(page);
    const box = await page.locator('canvas').boundingBox();
    const width = await page.evaluate(
        () => document.querySelector('canvas').width,
    );
    const scale = box.width / width;
    let touching = false;
    const touchAt = async ([x, y]) => {
        await touch.send('Input.dispatchTouchEvent', {
            type: touching ? 'touchMove' : 'touchStart',
            touchPoints: [
                { x: box.x + x * scale, y: box.y + y * scale, id: 1 },
            ],
        });
        touching = true;
    };
    const finished = async () =>
        !(await page.locator('.result[hidden]').count());

    await page.locator('#start').tap();
    for (let i = 0; i < 600 && !(await finished()); i++) {
        const target = await steer(page);
        if (target) await touchAt(target);
        await page.clock.runFor(50);
    }
    await touch.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
    });
    const end = {
        hud: await hud(page),
        result: await page.locator('.result').textContent(),
    };
    if (values.shots)
        await page.screenshot({ path: join(values.shots, `${name}.png`) });
    await page.locator('#start').tap();
    await page.clock.runFor(100);
    const restarted = await hud(page);
    const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
    );
    await page.close();
    return {
        name,
        status: response?.status(),
        canvas: `${box.width}x${box.height} at ${box.x},${box.y}`,
        sideways,
        end,
        restarted,
        errors,
    };
}

let results;
try {
    results = [
        await play('lantern-run-fleeing', look),
        await play('beacon-defense', async () => [180, 330]),
    ];
} finally {
    await browser.close();
    server?.close();
}

const expected = {
    'lantern-run-fleeing': {
        end: ['Lights 5 / 5', 'The lanterns are home.'],
        restarted: ['Lights 0 / 5', 'Approaches 0', 'Time 18s'],
    },
    'beacon-defense': {
        end: ['Gate 3', 'Deflected 12', 'The harbor held.'],
        restarted: ['Gate 3', 'Deflected 0', 'Time 20s'],
    },
};
let failed = false;
for (const result of results) {
    const want = expected[result.name];
    const shown = [...result.end.hud, result.end.result];
    const ok =
        result.status === 200 &&
        !result.sideways &&
        !result.errors.length &&
        want.end.every((text) => shown.includes(text)) &&
        want.restarted.every((text) => result.restarted.includes(text));
    failed ||= !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${JSON.stringify(result)}`);
}
process.exit(failed ? 1 : 0);
