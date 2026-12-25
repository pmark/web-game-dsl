/**
 * Lets the AI practice a dive and saves its best one in run.ts:
 *
 *   node demos/fathom/practice.mjs [seed] [dives per floor]
 */
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const seed = Number(process.argv[2] ?? 20261224);
const dives = Number(process.argv[3] ?? 2400);
const scratch = mkdtempSync(join(tmpdir(), 'fathom-'));
const worker = join(scratch, 'practice.mjs');
await build({
    entryPoints: [join(here, 'practice.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: worker,
    logLevel: 'error',
});
const run = promisify(execFile);
const floors = [];
const waiting = Array.from({ length: 10 }, (_, i) => i + 1);
await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
        for (let depth = waiting.shift(); depth; depth = waiting.shift()) {
            const { stdout } = await run(process.execPath, [
                worker,
                seed,
                depth,
                dives,
            ]);
            const floor = JSON.parse(stdout);
            floors[depth - 1] = floor;
            console.log(
                `floor ${depth}: ${floor.first} ticks at first, ${floor.ticks} at best (dive ${floor.found})`,
            );
        }
    }),
);
rmSync(scratch, { recursive: true });
writeFileSync(
    join(here, 'run.ts'),
    `import type { Run } from './replay.js';

/** The AI's best dive, written by practice.mjs. */
export const run: Run = {
    seed: ${seed},
    dives: ${dives},
    floors: [
${floors
    .map(
        ({ steering, ...rest }) =>
            `        { ${Object.entries(rest)
                .map(([name, value]) => `${name}: ${value ?? 'null'}`)
                .join(', ')}, steering: [${steering.join(', ')}] },`,
    )
    .join('\n')}
    ],
};
`,
);
