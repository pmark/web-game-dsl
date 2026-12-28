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
import { join, resolve } from 'node:path';
import { root } from '../scaffold/page.mjs';
import { load } from './load.mjs';

const [name, count = '100'] = process.argv.slice(2);
if (!name || !/^\d+$/.test(count))
    throw new Error(
        'Pass the name of a demo or the path of a bot.ts, and how many runs',
    );
const bots = name.endsWith('.ts')
    ? resolve(name)
    : join(root, 'demos', name, 'bot.ts');
const { specFor, players, runTrials } = await load(
    `export { specFor, players } from ${JSON.stringify(bots)};
    export { runTrials } from './src/gamespec/trials';`,
);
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
