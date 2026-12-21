import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
// Bundles main.ts into one self-contained page: node demos/ghost-lure/build.mjs <new-output-dir>
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || existsSync(destination))
    throw new Error('Pass a new output directory');
const bundle = await build({
    entryPoints: [join(here, 'main.ts')],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2020',
    minify: true,
});
const html = readFileSync(join(here, 'index.html'), 'utf8').replace(
    '/* GHOST_LURE_BUNDLE */',
    () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
);
mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, 'index.html'), html);
console.log(join(destination, 'index.html'));
