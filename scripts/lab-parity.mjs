// Replays the Lab parity traces on a pmark/arcadia-lab checkout's own pinned
// runtime: node scripts/lab-parity.mjs <path-to-arcadia-lab>
//
// It checks that Lantern Run (fleeing) and Beacon Defense load the same
// runtime file with no build step, that the copies in src/__tests__/lab-parity match
// the Lab's specs, and that the benchmark input, restart and the two spec
// edits give the results that src/__tests__/lab-parity/lab-parity.test.ts expects
// from this repository's runtime. It also plays the first Courier Run's native GameSpec
// on that exact pinned runtime.
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { transform } from 'esbuild';

const lab = resolve(process.argv[2] ?? '../lab');
const here = new URL('../src/__tests__/lab-parity/', import.meta.url);
const games = ['lantern-run-fleeing', 'beacon-defense'];
const shared = join(lab, 'experiments/_lab');
const load = (file) => import(pathToFileURL(file).href);
const readJson = (name) =>
    JSON.parse(readFileSync(new URL(name, here), 'utf8'));

let failures = 0;
function check(label, ok, detail = '') {
    console.log(
        `${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`,
    );
    if (!ok) failures++;
}

const runtimeFile = join(shared, 'gamespec-runtime.mjs');
const pin = readFileSync(runtimeFile, 'utf8').split('\n', 1)[0];
console.log(`runtime: ${pin}`);
check(
    'play shell imports the one shared runtime',
    /from "\.\/gamespec-runtime\.mjs"/.test(
        readFileSync(join(shared, 'behavior-proof-play.mjs'), 'utf8'),
    ),
);
for (const game of games) {
    const dir = join(lab, 'experiments', game);
    const page = readFileSync(join(dir, 'index.html'), 'utf8');
    check(
        `${game} is a no-build module page on ../_lab`,
        /<script type="module">/.test(page) &&
            page.includes('"../_lab/behavior-proof-play.mjs"') &&
            page.includes('"./spec.mjs"'),
    );
}

const { createSimulation } = await load(runtimeFile);
const { toGameSpec } = await load(join(shared, 'behavior-proof-spec.mjs'));
const traces = readJson('traces.json');
const specs = {};
for (const game of games) {
    specs[game] = (
        await load(join(lab, 'experiments', game, 'spec.mjs'))
    ).default;
    check(
        `src/__tests__/lab-parity/${game}.json matches the Lab spec`,
        isDeepStrictEqual(readJson(`${game}.json`), specs[game]),
    );
}

function replay(game, runs) {
    let state = game.snapshot();
    for (const [count, x, y] of runs)
        for (let i = 0; i < count && state.status === 'running'; i++)
            state = game.step({ x, y });
    const [, x, y] = runs.at(-1);
    for (let i = 0; i < 5000 && state.status === 'running'; i++)
        state = game.step({ x, y });
    return state;
}
const summary = ({ status, tick, counters }) => ({ status, tick, counters });
const show = (state) => JSON.stringify(summary(state));

function expectRun(label, spec, runs, expected, restartCounters) {
    const game = createSimulation(spec);
    const first = replay(game, runs);
    check(label, isDeepStrictEqual(summary(first), expected), show(first));
    if (!restartCounters) return;
    const restarted = game.reset();
    check(
        `${label}: restart`,
        isDeepStrictEqual(summary(restarted), {
            status: 'running',
            tick: 0,
            counters: restartCounters,
        }),
        show(restarted),
    );
    const again = replay(game, runs);
    check(
        `${label}: replay after restart`,
        isDeepStrictEqual(again, first),
        show(again),
    );
}

const edited = (spec, change) => {
    const copy = structuredClone(spec);
    change(copy);
    return copy;
};

expectRun(
    'Lantern Run benchmark input',
    toGameSpec(specs['lantern-run-fleeing']),
    traces['lantern-run-fleeing'],
    { status: 'won', tick: 212, counters: { lights: 5, approaches: 5 } },
    { lights: 0, approaches: 0 },
);
expectRun(
    'Beacon Defense benchmark input',
    toGameSpec(specs['beacon-defense']),
    traces['beacon-defense'],
    { status: 'won', tick: 1200, counters: { charge: 3, deflected: 12 } },
    { charge: 3, deflected: 0 },
);
expectRun(
    'Lantern Run with flee within 108 → 160',
    toGameSpec(
        edited(specs['lantern-run-fleeing'], (spec) => {
            spec.recipes.lantern.motion[0].within = 160;
        }),
    ),
    traces['lantern-run-fleeing'],
    { status: 'lost', tick: 1080, counters: { lights: 2, approaches: 4 } },
);
expectRun(
    'Beacon Defense with cooldown 0.95 → 1.6',
    toGameSpec(
        edited(specs['beacon-defense'], (spec) => {
            spec.recipes.beacon.emits.cooldown = 1.6;
        }),
    ),
    traces['beacon-defense'],
    { status: 'lost', tick: 1105, counters: { charge: 0, deflected: 9 } },
);

const courierDir = new URL('courier-benchmark/', import.meta.url);
const { code } = await transform(
    readFileSync(new URL('spec.ts', courierDir), 'utf8'),
    {
        loader: 'ts',
        format: 'esm',
    },
);
const { courier } = await import(
    `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
);
expectRun(
    'Courier Run benchmark input',
    courier,
    JSON.parse(readFileSync(new URL('route.json', courierDir), 'utf8')),
    {
        status: 'won',
        tick: 45,
        counters: { parcels: 2, delivered: 1, hit: 0, seconds: 7 },
    },
    { parcels: 0, delivered: 0, hit: 0, seconds: 10 },
);

if (failures) {
    console.log(`${failures} check(s) failed`);
    process.exit(1);
}
console.log('Lab parity holds');
