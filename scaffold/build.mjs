import { build, version } from 'esbuild';
import { readFileSync, mkdirSync, writeFileSync, existsSync, copyFileSync, symlinkSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (version !== '0.20.2') throw new Error('Install esbuild 0.20.2 with npm ci');
const root = fileURLToPath(new URL('../', import.meta.url));
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || existsSync(destination)) throw new Error('Pass a new output directory');
const bundle = await build({
    absWorkingDir: root, entryPoints: ['scaffold/main.ts'], bundle: true,
    write: false, format: 'iife', target: 'es2020', minify: true,
});
const html = readFileSync(join(root, 'scaffold/index.html'), 'utf8')
    .replace('/* GAME_BUNDLE */', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, 'index.html'), html);
writeFileSync(join(destination, 'experiment.json'), JSON.stringify({
    title: 'GameSpec starter', about: 'Steer a cursor to collect coins.',
}, null, 2) + '\n');
for (const path of [
    'docs/gamespec-authoring.md',
    '.agents/skills/gamespec-build/SKILL.md',
    'src/gamespec/examples.ts', 'src/gamespec/spec.ts',
]) {
    const target = join(destination, path);
    mkdirSync(resolve(target, '..'), { recursive: true });
    copyFileSync(join(root, path), target);
}
copyFileSync(join(root, 'scaffold/AGENTS.md'), join(destination, 'AGENTS.md'));
mkdirSync(join(destination, '.claude/skills'), { recursive: true });
symlinkSync('../../.agents/skills/gamespec-build', join(destination, '.claude/skills/gamespec-build'));
