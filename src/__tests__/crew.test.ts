import { spawnSync } from 'node:child_process';
import {
    existsSync,
    mkdtempSync,
    readFileSync,
    readdirSync,
    rmSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(__dirname, '../..');
const read = (path: string) =>
    readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n');
const run = (script: string, ...values: string[]) =>
    spawnSync(process.execPath, [join(root, script), ...values], {
        encoding: 'utf8',
    });

let games: string;
let game: string;
const at = (path: string) => readFileSync(join(game, path), 'utf8');
beforeEach(() => {
    games = mkdtempSync(join(tmpdir(), 'crew-'));
    game = join(games, 'bee');
    expect(run('bin/web-game-dsl.mjs', 'new', game).status).toBe(0);
});
afterEach(() => rmSync(games, { recursive: true, force: true }));

test('a game has no crew until someone adds it', () => {
    const before = at('AGENTS.md');
    expect(before).not.toContain('game-crew');
    expect(existsSync(join(game, '.agents/skills/game-crew'))).toBe(false);

    expect(run('crew/bin/add.mjs', game).status).toBe(0);
    for (const name of readdirSync(join(root, 'crew/skill')))
        expect(at(`.agents/skills/game-crew/${name}`)).toBe(
            read(`crew/skill/${name}`),
        );
    const heading = /^---\nname: game-crew\ndescription: .+\n---\n/;
    expect(at('.claude/skills/game-crew/SKILL.md')).toMatch(heading);
    expect(at('.agents/skills/game-crew/SKILL.md')).toMatch(heading);
    // What the person or the library wrote there stays.
    expect(at('AGENTS.md').startsWith(before.trimEnd())).toBe(true);
    expect(at('AGENTS.md')).toContain('.agents/skills/game-crew/SKILL.md');
});

test('adding it again updates the briefs and says it once', () => {
    run('crew/bin/add.mjs', game);
    const guide = at('AGENTS.md');
    writeFileSync(join(game, '.agents/skills/game-crew/playtester.md'), 'old');
    run('crew/bin/add.mjs', game);
    expect(at('AGENTS.md')).toBe(guide);
    expect(at('.agents/skills/game-crew/playtester.md')).toBe(
        read('crew/skill/playtester.md'),
    );
});

test('updating an older crew takes its old briefs and advice out', () => {
    const before = at('AGENTS.md');
    run('crew/bin/add.mjs', game);
    const guide = at('AGENTS.md');
    const old = join(game, '.agents/skills/game-crew/designer.md');
    writeFileSync(old, 'old');
    writeFileSync(
        join(game, 'AGENTS.md'),
        `${before}\n## The crew\n\nCall the designer.\n\n## My own rules\n\nNo wasps.\n`,
    );
    run('crew/bin/add.mjs', game);
    expect(existsSync(old)).toBe(false);
    expect(at('AGENTS.md')).toBe(`${guide}\n## My own rules\n\nNo wasps.\n`);
});

test('a guide with Windows line endings keeps them', () => {
    writeFileSync(
        join(game, 'AGENTS.md'),
        at('AGENTS.md').replaceAll('\n', '\r\n'),
    );
    run('crew/bin/add.mjs', game);
    expect(at('AGENTS.md')).toContain('## The crew\r\n');
    expect(at('AGENTS.md')).not.toMatch(/[^\r]\n/);
});

test('a folder that is not a game is left alone', () => {
    const { status, stderr } = run('crew/bin/add.mjs', games);
    expect(status).toBe(1);
    expect(stderr).toContain("isn't a game");
    expect(readdirSync(games).sort()).toEqual(['bee']);
});

test('the briefs name things that the library has', () => {
    const names = readdirSync(join(root, 'crew/skill'));
    const briefs = names.map((name) => read(`crew/skill/${name}`)).join('\n');
    const skill = read('template/skill/SKILL.md');
    const steps = [...skill.matchAll(/^## (\d)\. (.+)$/gm)].map(
        ([, number, name]) => `${number} ${name}`,
    );
    // The steps that the briefs send people to by number.
    expect(steps).toEqual([
        '1 Find out what makes this kind of game work',
        '2 Choose a concept',
        '3 Start small, and let rules meet',
        '4 Let bots play before you polish',
        '5 Avoid what players complained about before',
        '6 Check it',
        '7 Get a second pair of eyes',
        '8 Hand it over to be played',
        '9 Learn from what they said',
    ]);
    expect(briefs).toContain('"What GameSpec can\'t do yet"');
    expect(read('docs/gamespec-authoring.md')).toContain(
        "## What GameSpec can't do yet\n",
    );
    for (const heading of ['Keep', 'Next'])
        expect(read('template/NOTES.md')).toContain(`## ${heading}\n`);
    const linked = [...briefs.matchAll(/\]\((\w+\.md)\)/g)].map(
        ([, name]) => name,
    );
    expect([...linked, 'SKILL.md'].sort()).toEqual(names);
    expect(briefs).not.toMatch(/arcadia|tailnet/i);
});

test('the library does not carry the crew', () => {
    expect(JSON.parse(read('package.json')).files.join(' ')).not.toMatch(
        /crew/,
    );
    expect(read('template/AGENTS.md')).not.toMatch(/game-crew/);
});
