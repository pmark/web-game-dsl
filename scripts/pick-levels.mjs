/**
 * Finds the levels of a game ahead of time, when judging them takes too long for a phone.
 *
 *   npm run pick:levels -- demos/huddle/ponds.ts
 *   npm run pick:levels -- demos/huddle/ponds.ts 40 86     only these again
 *
 * The file exports `maker`, from `createLevelMaker`, and `LEVELS`, how many there are.
 * This writes `picks.ts` beside it, which the maker should get as its `picks`. It uses
 * every processor but one, and prints how easy each level is.
 */
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { root } from '../scaffold/page.mjs';
import { load } from './load.mjs';

const [name, ...only] = process.argv.slice(2);
if (!name) throw new Error('Pass the file that exports `maker` and `LEVELS`');
const file = resolve(name);
const { maker, LEVELS } = await load(
    `export { maker, LEVELS } from ${JSON.stringify(file)};`,
);

if (process.send) {
    // One of the helpers. It does each level that it is told, one at a time.
    process.on('message', (level) =>
        process.send({ level, ...maker.pick(level) }),
    );
    process.send({});
} else {
    const output = join(dirname(file), 'picks.ts');
    const { picks: kept } = only.length
        ? await load(`export { picks } from ${JSON.stringify(output)};`)
        : { picks: [] };
    const picks = [...kept];
    const wanted = only.length
        ? only.map(Number)
        : Array.from({ length: LEVELS }, (_, i) => i + 1);
    const helpers = Math.max(1, availableParallelism() - 1);
    await Promise.all(
        Array.from(
            { length: helpers },
            () =>
                new Promise((done, fail) => {
                    const helper = fork(fileURLToPath(import.meta.url), [file]);
                    helper.on('message', ({ level, pick, ease }) => {
                        if (level) picks[level - 1] = { pick, ease };
                        if (wanted.length) helper.send(wanted.shift());
                        else helper.disconnect();
                    });
                    helper.on('error', fail);
                    helper.on('exit', (code) =>
                        code
                            ? fail(new Error('A level could not be made'))
                            : done(),
                    );
                }),
        ),
    );
    const from = relative(dirname(file), join(root, 'src/gamespec/levelMaker'));
    writeFileSync(
        output,
        `/** Written by \`npm run pick:levels\`. Which draft each level uses, and how easy it is. */
import type { Pick } from '${from}';

export const picks: readonly Pick[] = [
${picks
    .map(({ pick, ease }) => `    { pick: ${pick}, ease: ${ease} },`)
    .join('\n')}
];
`,
    );
    picks.forEach(({ ease }, i) =>
        console.log(
            `${String(i + 1).padStart(3)} ${ease.toFixed(2)} ${'#'.repeat(
                Math.round(ease * 40),
            )}`,
        ),
    );
}
