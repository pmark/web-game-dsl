/**
 * Shows a game in the browser while someone changes it. Every save builds it
 * again. A mistake appears over the game, which stays as it was.
 */
import { execFile, spawn } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    watch,
} from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Vite and others start at 5173, and two servers can share a port on one machine. */
const FIRST_PORT = 5273;
/** An editor may write a file more than once for one save. */
const SETTLE_MS = 80;
/** A build takes a second. Longer than this, the game's own code never ends. */
const BUILD_MS = 30_000;
/** What a game isn't made of. */
const IGNORED = /^(node_modules$|dist$|\.)|~$/;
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
        const busy = (error) => {
            // Otherwise the next try would also answer for this one.
            server.off('listening', listening);
            if (error.code !== 'EADDRINUSE' || port > FIRST_PORT + 50)
                failed(error);
            else start(server, host, port + 1).then(done, failed);
        };
        const listening = () => {
            server.off('error', busy);
            done(port);
        };
        server.once('error', busy);
        server.once('listening', listening);
        server.listen(port, host);
    });
}

export async function serve(game, { phone = false, open = true } = {}) {
    const scratch = mkdtempSync(join(tmpdir(), 'web-game-dsl-'));
    let builder;
    process.on('exit', () => {
        builder?.kill('SIGKILL');
        rmSync(scratch, { recursive: true, force: true });
    });
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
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
            builder = execFile(
                process.execPath,
                [cli, 'build', game, output],
                { timeout: BUILD_MS, killSignal: 'SIGKILL' },
                (error, _, errors) => {
                    problem = error?.killed
                        ? 'The build never ended. Look for a loop that does not stop'
                        : error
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
    /**
     * A watcher for each folder. One for the whole tree would lose a file on
     * Linux once an editor saves it by putting a new file in its place.
     */
    const watchers = new Map();
    function look(folder) {
        if (!watchers.has(folder)) {
            const forget = () => {
                watchers.get(folder)?.close();
                watchers.delete(folder);
            };
            const watcher = watch(folder, (_, name) => {
                if (name && IGNORED.test(name)) return;
                clearTimeout(timer);
                timer = setTimeout(() => {
                    lookAgain();
                    rebuild();
                }, SETTLE_MS);
            }).on('error', forget);
            watchers.set(folder, watcher);
        }
        for (const entry of readdirSync(folder, { withFileTypes: true }))
            if (entry.isDirectory() && !IGNORED.test(entry.name))
                look(join(folder, entry.name));
    }
    /** Finds folders that are new, and lets go of those that are gone. */
    function lookAgain() {
        for (const [folder, watcher] of watchers)
            if (!existsSync(folder)) {
                watcher.close();
                watchers.delete(folder);
            }
        try {
            look(dirname(game));
        } catch (error) {
            // A folder can go away while it is being read. The next save looks again.
            if (error.code !== 'ENOENT')
                console.error(`Can't see every change: ${error.message}`);
        }
    }
    lookAgain();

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
