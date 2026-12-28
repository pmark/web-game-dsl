/** Runs TypeScript from this package and from a game's folder in Node. */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { loader, packageNames, root } from '../scaffold/page.mjs';

/** Bundles `contents`, a module with paths from the package's folder, and imports it. */
export async function load(contents) {
    const bundle = await build({
        stdin: { contents, resolveDir: root },
        absWorkingDir: root,
        alias: packageNames,
        loader,
        bundle: true,
        write: false,
        logLevel: 'error',
        format: 'esm',
        platform: 'node',
        outfile: join(root, 'load.js'),
    });
    // From a file, because Node prints the whole of a `data:` address with an error.
    const scratch = mkdtempSync(join(tmpdir(), 'game-'));
    const file = join(scratch, 'load.mjs');
    writeFileSync(file, bundle.outputFiles[0].text);
    return import(pathToFileURL(file).href).finally(() =>
        rmSync(scratch, { recursive: true, force: true }),
    );
}
