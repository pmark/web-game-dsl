/**
 * Plays a game with its bots, and with habits anyone could have, and refuses one
 * that is broken: it can't be won or lost, thinking doesn't help, danger comes
 * unseen, and so on. The guide's "Refuse a broken game" explains each finding.
 *
 *   npm run check:game -- pond
 *   npm run check:game -- ../my-game/game.ts
 *
 * The game needs a `bot.ts` beside it, as for `trials`.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { root } from '../scaffold/page.mjs';
import { load } from './load.mjs';

const [name] = process.argv.slice(2);
if (!name) {
    console.error('Pass the name of a demo or the path of a game.ts');
    process.exit(1);
}
const file = name.endsWith('.ts')
    ? resolve(name)
    : join(root, 'demos', name, 'game.ts');
const bots = join(dirname(file), 'bot.ts');
for (const needed of [file, bots])
    if (!existsSync(needed)) {
        console.error(
            needed === bots
                ? `FAIL  no-bot: there is no ${bots}, so nobody has played the game. Step 4 of the make-game skill shows one`
                : `There is no ${file}`,
        );
        process.exit(1);
    }

const { game, players, checkGame } = await load(
    `import * as page from ${JSON.stringify(file)};
    export const game = 'game' in page ? page['game'] : undefined;
    export * as players from ${JSON.stringify(bots)};
    export { checkGame } from './scaffold/check';`,
).catch((error) => {
    console.error(`FAIL  could-not-load: ${error.message}`);
    process.exit(1);
});
if (!game?.spec) {
    console.error(`${file} doesn't export a \`game\` for the scaffold`);
    process.exit(1);
}
let findings;
try {
    findings = checkGame(game, players);
} catch (error) {
    console.error(`FAIL  could-not-play: ${error.message}`);
    process.exit(1);
}
const of = (result) => findings.filter((finding) => finding.result === result);
for (const result of ['fail', 'warn', 'accepted'])
    for (const { id, says } of of(result))
        console.log(`${result.toUpperCase().padEnd(5)} ${id}: ${says}`);
const thinking = of('pass').find(({ id }) => id === 'habit-wins');
if (thinking) console.log(`PASS  habit-wins: ${thinking.says}`);
const rest = of('pass').filter((finding) => finding !== thinking);
if (rest.length) console.log(`PASS  ${rest.map(({ id }) => id).join(', ')}`);
const failed = of('fail').length;
console.log(
    failed
        ? `Broken: fix ${failed} and check again.`
        : 'Not broken. Whether it is fun, only a person can say.',
);
process.exitCode = failed ? 1 : 0;
