/**
 * Keeps the homepage and the README true: their examples run, do what the words
 * beside them say, and are the same in both places.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bot } from '../../site/home-bot';
import {
    COMMANDS,
    PROMPT,
    caseStudies,
    gameAt,
    mistake,
    printInside,
    steps,
} from '../../site/home-rules';
import { createSimulation } from '../gamespec/simulation';
import { playOut } from '../gamespec/trials';

const root = resolve(__dirname, '../..');
const readme = readFileSync(join(root, 'README.md'), 'utf8');

test.each(steps.map(({ title }, i) => [title, i] as const))(
    'the bot wins "%s"',
    (_, step) => {
        const { result, ticks } = playOut(gameAt(step), bot, 1200);
        expect(result).toBe('won');
        expect(ticks).toBeGreaterThan(100);
    },
);

test('slimes catch a hero that stands still', () => {
    expect(playOut(gameAt(1), () => undefined, 1200).result).toBe('lost');
});

test('the fox carries fire to a slime, though no rule names the two', () => {
    const spec = gameAt(3);
    for (const { first, second } of spec.contacts)
        expect([first, second].sort()).not.toEqual(['fox', 'torch']);
    // The bot lights the fox first, and the fox lights the first slime.
    const sim = createSimulation(spec);
    let now = sim.snapshot();
    const lit: string[] = [];
    const burning = new Set<number>();
    while (now.status === 'running' && now.tick < 1200) {
        now = sim.step(bot(now));
        for (const { id, kind, statuses } of now.entities)
            if (statuses?.includes('burning') && !burning.has(id)) {
                burning.add(id);
                lit.push(kind);
            }
    }
    expect(lit.slice(0, 2)).toEqual(['fox', 'slime']);
});

test('the rules shown from games are still in those games', () => {
    expect(caseStudies()).toHaveLength(7);
});

test('the engine names what does exist', () => {
    expect(mistake().message).toContain('hero or coin');
});

describe('the README', () => {
    const plain = (text: string) => text.replace(/\s+/g, ' ');

    test('has the same examples, commands and message', () => {
        for (const { adds } of steps)
            expect(plain(readme)).toContain(plain(printInside(adds)));
        expect(readme).toContain(COMMANDS);
        expect(readme).toContain(PROMPT);
        expect(readme).toContain(mistake().message);
    });

    test('has a first game that can be staged as it is', () => {
        const [, game] = readme.match(/```ts\n(import[\s\S]*?)```/) ?? [];
        const scratch = mkdtempSync(join(tmpdir(), 'readme-'));
        try {
            writeFileSync(join(scratch, 'game.ts'), game);
            execFileSync(
                process.execPath,
                [
                    'scaffold/build.mjs',
                    join(scratch, 'out'),
                    join(scratch, 'game.ts'),
                ],
                { cwd: root },
            );
        } finally {
            rmSync(scratch, { recursive: true, force: true });
        }
    });
});
