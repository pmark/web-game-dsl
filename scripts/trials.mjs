/**
 * Plays a demo many times with its bots and says how often each one wins.
 *
 *   npm run trials -- pond        100 runs with each of its bots
 *   npm run trials -- pond 20
 *   npm run trials -- ../my-game/bot.ts
 *
 * `bot.ts` exports `specFor(seed)` and `players`, an object with a
 * function for each bot that makes one for a seed.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { packageNames } from '../scaffold/page.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const [name, count = '100'] = process.argv.slice(2);
if (!name || !/^\d+$/.test(count))
    throw new Error('Pass the name of a demo or the path of a bot.ts, and how many runs');
const bots = name.endsWith('.ts') ? resolve(name) : join(root, 'demos', name, 'bot.ts');
const bundle = await build({
    stdin: {
        contents: `export { specFor, players } from ${JSON.stringify(bots)};
            export { runTrials } from './src/gamespec/trials';`,
        resolveDir: root,
    },
    absWorkingDir: root,
    alias: packageNames,
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
    outfile: join(root, 'trials.js'),
});
// From a file, because Node prints the whole of a `data:` address with an error.
const scratch = mkdtempSync(join(tmpdir(), 'trials-'));
const file = join(scratch, 'trials.mjs');
writeFileSync(file, bundle.outputFiles[0].text);
const { specFor, players, runTrials } = await import(
    pathToFileURL(file).href
).finally(() => rmSync(scratch, { recursive: true, force: true }));
for (const [label, player] of Object.entries(players)) {
    const began = performance.now();
    const { won, lost, stuck, ticks } = runTrials({
        spec: specFor,
        player,
        seeds: Number(count),
    });
    const each = (performance.now() - began) / Number(count);
    console.log(
        `${label.padEnd(
            12,
        )} won ${won}, lost ${lost}, stuck ${stuck}, usual length ${ticks} ticks (${each.toFixed(
            0,
        )} ms a run)`,
    );
}
