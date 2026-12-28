/**
 * Keeps the page about coding agents true: the commands, files and first change
 * that it names are the ones a new game and llms.txt have.
 */
import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { SWARM } from '../../site/home-rules';

const root = resolve(__dirname, '../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const page = read('site/agents.html');

test('names only commands and notes that a new game has', () => {
    const scratch = mkdtempSync(join(tmpdir(), 'agents-page-'));
    try {
        const game = join(scratch, 'game');
        const made = spawnSync(process.execPath, [
            join(root, 'bin/web-game-dsl.mjs'),
            'new',
            game,
        ]);
        expect(made.status).toBe(0);
        const { scripts } = JSON.parse(
            readFileSync(join(game, 'package.json'), 'utf8'),
        );
        const named = [...page.matchAll(/npm run ([\w:]+)/g)].map(
            ([, name]) => name,
        );
        expect(named).toEqual(
            expect.arrayContaining(['check', 'dev', 'build']),
        );
        // The flag of `npm run dev -- --phone`.
        expect(page).toContain('npm run dev -- --phone');
        expect(read('bin/web-game-dsl.mjs')).toContain('phone: { type');
        for (const name of named) expect(scripts).toHaveProperty([name]);
        expect(existsSync(join(game, 'NOTES.md'))).toBe(true);
        expect(readdirSync(join(root, 'template'))).toContain('GAME-TASTE.md');
    } finally {
        rmSync(scratch, { recursive: true, force: true });
    }
});

test('shows the first change that llms.txt makes', () => {
    const guide = read('llms.txt');
    for (const line of SWARM.split('\n'))
        if (line && !line.startsWith('//')) expect(guide).toContain(line);
});

test('links only to pages and parts that exist', () => {
    const home = read('site/home.html');
    for (const [, part] of page.matchAll(/href="\.\.\/#(\w+)"/g))
        expect(home).toContain(`id="${part}"`);
    for (const [, part] of page.matchAll(/href="#(\w+)"/g))
        expect(page).toContain(`id="${part}"`);
    for (const [, path] of page.matchAll(
        /\{\{REPOSITORY\}\}\/blob\/main\/([\w./-]+)/g,
    ))
        expect(existsSync(join(root, path))).toBe(true);
});
