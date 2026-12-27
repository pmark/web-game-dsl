import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync, copyFileSync, symlinkSync } from 'node:fs';
import { resolve, join, dirname, normalize } from 'node:path';
import { buildPage, root } from './page.mjs';

const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || existsSync(destination)) throw new Error('Pass a new output directory');
const { game, html } = await buildPage(process.argv[3] ? resolve(process.argv[3]) : join(root, 'scaffold/game.ts'));
mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, 'index.html'), html);
writeFileSync(join(destination, 'experiment.json'), `${JSON.stringify({
    title: game.title, about: game.instructions,
}, null, 2)}\n`);
const copied = [
    'docs/gamespec-authoring.md',
    'docs/gamespec-reference.md',
    'docs/gamespec-triggers.md',
    '.agents/skills/gamespec-build/SKILL.md',
    ...readdirSync(join(root, 'src/gamespec')).filter(name => /\.(ts|md)$/.test(name)).map(name => `src/gamespec/${name}`),
];
/** Turns links to files that stay behind into plain text that says where they are. */
function keepWorkingLinks(text, path) {
    return text.replace(/```[\s\S]*?```|\[([^\]]+)\]\(([^)#\s]+)(#[^)]*)?\)/g, (link, label, href) => {
        // Code blocks match too, so that nothing inside them changes.
        if (!href || /^[a-z]+:/.test(href)) return link;
        const target = normalize(join(dirname(path), href));
        return copied.includes(target) ? link : `${label} (\`${target}\` in the source checkout)`;
    });
}
for (const path of copied) {
    const target = join(destination, path);
    mkdirSync(resolve(target, '..'), { recursive: true });
    if (path.endsWith('.md')) writeFileSync(target, keepWorkingLinks(readFileSync(join(root, path), 'utf8'), path));
    else copyFileSync(join(root, path), target);
}
copyFileSync(join(root, 'scaffold/AGENTS.md'), join(destination, 'AGENTS.md'));
mkdirSync(join(destination, '.claude/skills'), { recursive: true });
symlinkSync('../../.agents/skills/gamespec-build', join(destination, '.claude/skills/gamespec-build'));
