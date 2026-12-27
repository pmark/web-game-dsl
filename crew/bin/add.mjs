#!/usr/bin/env node
/** Adds the crew to a game made with Web Game DSL, or updates the crew it has. */
import {
    existsSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = join(dirname(fileURLToPath(import.meta.url)), '../skill');
const LINK = '.agents/skills/game-crew/SKILL.md';
const POINTER = `
## The crew

For a new game, or a change that takes more than one step, follow
[the game-crew skill](${LINK}).
You lead, and fresh agents do the designing, building and testing.
`;

const game = resolve(process.argv[2] ?? '.');
const guide = join(game, 'AGENTS.md');
// The crew's briefs build on this skill.
if (
    !existsSync(guide) ||
    !existsSync(join(game, '.agents/skills/make-game/SKILL.md'))
) {
    console.error(
        `${game} isn't a game that \`web-game-dsl new\` made, or is older than its make-game skill. Pass the game's folder`,
    );
    process.exit(1);
}

// A clone on Windows may have other line endings.
const read = (name) =>
    readFileSync(join(source, name), 'utf8').replaceAll('\r\n', '\n');
const put = (path, text) => {
    mkdirSync(dirname(join(game, path)), { recursive: true });
    writeFileSync(join(game, path), text);
};
for (const name of readdirSync(source))
    put(`.agents/skills/game-crew/${name}`, read(name));
const [heading] = read('SKILL.md').match(/^---\n[\s\S]*?\n---\n/);
put(
    '.claude/skills/game-crew/SKILL.md',
    `${heading}\nRead \`${LINK}\` in this game's folder, and follow it.\n`,
);
const text = readFileSync(guide, 'utf8');
if (!text.includes(LINK)) writeFileSync(guide, `${text.trimEnd()}\n${POINTER}`);
console.log(
    `Added the crew to ${game}. Ask your coding agent there for a game.`,
);
