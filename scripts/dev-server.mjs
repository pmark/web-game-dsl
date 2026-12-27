/**
 * Shows a game in the browser while someone changes it. Every save builds it
 * again. A mistake appears over the game, which stays as it was.
 */
import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FIRST_PORT = 5173;
/** An editor may write a file more than once for one save. */
const SETTLE_MS = 80;
const cli = fileURLToPath(new URL('../bin/web-game-dsl.mjs', import.meta.url));

/** Runs in the page. The built file never has it. */
function listen(shown) {
    const box = document.createElement('div');
    box.id = 'dev';
    box.style.cssText =
        'position:fixed;inset:auto 0 0;z-index:9;display:none;padding:1rem;background:#3b1020;color:#ffd9d9;font:14px/1.5 ui-monospace,monospace;white-space:pre-wrap;overflow-wrap:anywhere';
    const fresh = document.createElement('button');
    fresh.id = 'fresh';
    fresh.textContent = 'New version. Show it';
    fresh.style.cssText =
        'position:fixed;top:.5rem;right:.5rem;z-index:9;display:none;margin:0;min-height:44px;border:0;border-radius:2rem;background:#ffd23f;color:#1b1430;font-weight:700';
    fresh.onclick = () => location.reload();
    document.body.append(box, fresh);
    new EventSource('/events').onmessage = ({ data }) => {
        const { version, problem } = JSON.parse(data);
        box.textContent = problem ?? '';
        box.style.display = problem ? 'block' : 'none';
        if (problem || version === shown) return;
        // Nobody should lose the game they are in the middle of.
        const { classList } = document.body;
        if (classList.contains('playing') && !classList.contains('watching'))
            fresh.style.display = 'block';
        else location.reload();
    };
}

function openBrowser(url) {
    const [command, ...values] = {
        darwin: ['open', url],
        win32: ['cmd', '/c', 'start', '', url],
    }[process.platform] ?? ['xdg-open', url];
    spawn(command, values, { stdio: 'ignore', detached: true })
        .on('error', () => {})
        .unref();
}

/** Listens on the first free port from `port` up. */
function start(server, host, port) {
    return new Promise((done, failed) => {
        server.once('error', (error) => {
            if (error.code !== 'EADDRINUSE' || port > FIRST_PORT + 50)
                failed(error);
            else start(server, host, port + 1).then(done, failed);
        });
        server.listen(port, host, () => done(port));
    });
}

export async function serve(game, { phone = false, open = true } = {}) {
    const scratch = mkdtempSync(join(tmpdir(), 'web-game-dsl-'));
    process.on('exit', () => rmSync(scratch, { recursive: true, force: true }));
    for (const signal of ['SIGINT', 'SIGTERM'])
        process.on(signal, () => process.exit());

    let html =
        '<!doctype html><meta charset="utf-8"><title>Not built yet</title><body>';
    // From the clock, so that a page left open sees a restarted server as new.
    let version = Date.now();
    let problem;
    const pages = new Set();
    const tell = (page) =>
        page.write(`data: ${JSON.stringify({ version, problem })}\n\n`);

    const build = () =>
        new Promise((done) => {
            const output = join(scratch, 'index.html');
            execFile(
                process.execPath,
                [cli, 'build', game, output],
                (error, _, errors) => {
                    problem = error
                        ? errors.trim() || error.message
                        : undefined;
                    if (!error) {
                        html = readFileSync(output, 'utf8');
                        version++;
                    }
                    console.log(
                        problem ??
                            `Built at ${new Date().toLocaleTimeString()}`,
                    );
                    for (const page of pages) tell(page);
                    done();
                },
            );
        });
    /** One build at a time. A save during one starts another after it. */
    let running;
    let again = false;
    async function rebuild() {
        if (running) {
            again = true;
            return;
        }
        do {
            again = false;
            running = build();
            await running;
        } while (again);
        running = undefined;
    }
    await rebuild();

    const server = createServer(({ url }, response) => {
        if (url === '/events') {
            response.writeHead(200, {
                'content-type': 'text/event-stream',
                'cache-control': 'no-store',
            });
            pages.add(response);
            response.on('close', () => pages.delete(response));
            tell(response);
        } else if (url === '/' || url?.startsWith('/?')) {
            response.writeHead(200, {
                'content-type': 'text/html; charset=utf-8',
                'cache-control': 'no-store',
            });
            response.end(`${html}<script>(${listen})(${version})</script>`);
        } else response.writeHead(404).end();
    });
    const port = await start(
        server,
        phone ? '0.0.0.0' : '127.0.0.1',
        FIRST_PORT,
    );

    let timer;
    const changed = (_, name) => {
        if (name && /^(node_modules|dist|\.)|~$/.test(name)) return;
        clearTimeout(timer);
        timer = setTimeout(rebuild, SETTLE_MS);
    };
    const folder = dirname(game);
    watch(folder, changed);
    for (const entry of readdirSync(folder, { withFileTypes: true }))
        if (entry.isDirectory() && !/^(node_modules|dist|\.)/.test(entry.name))
            watch(join(folder, entry.name), changed);

    const address = `http://localhost:${port}/?demo`;
    console.log(`\nThe game is live at ${address}`);
    if (phone)
        for (const { address: ip } of Object.values(networkInterfaces())
            .flat()
            .filter(({ family, internal }) => family === 'IPv4' && !internal))
            console.log(`On a phone on this Wi-Fi: http://${ip}:${port}/?demo`);
    console.log(
        'It changes when you save a file. Leave this running. Ctrl+C stops it.\n',
    );
    if (open) openBrowser(address);
}
