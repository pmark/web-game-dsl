import { build, version } from 'esbuild';
import { readFileSync, readdirSync, mkdirSync, writeFileSync, existsSync, copyFileSync, symlinkSync } from 'node:fs';
import { resolve, join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

if (version !== '0.20.2') throw new Error('Install esbuild 0.20.2 with npm ci');
const root = fileURLToPath(new URL('../', import.meta.url));
const destination = process.argv[2] && resolve(process.argv[2]);
if (!destination || existsSync(destination)) throw new Error('Pass a new output directory');
const definition = process.argv[3] ? resolve(process.argv[3]) : join(root, 'scaffold/game.ts');
/** Pictures and sounds a game imports become part of its one file. */
const loader = Object.fromEntries(
    ['.png', '.webp', '.gif', '.jpg', '.svg', '.mp3', '.wav', '.ogg', '.m4a'].map((type) => [type, 'dataurl']),
);
const bundle = await build({
    loader,
    absWorkingDir: root, alias: { '#game-definition': definition }, entryPoints: ['scaffold/main.ts'], bundle: true,
    write: false, format: 'iife', target: 'es2020', minify: true,
});
const html = readFileSync(join(root, 'scaffold/index.html'), 'utf8')
    .replace('/* GAME_BUNDLE */', () => bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'));
const metadata = await build({
    stdin: {
        contents: `import { game } from '#game-definition';
            import { createSimulation } from './src/gamespec/simulation';
            import { createLevels } from './src/gamespec/arcade';
            import { checkBursts } from './src/gamespec/bursts';
            import { checkSounds } from './src/gamespec/sound';
            import { checkSprites } from './src/gamespec/sprites';
            import { checkTally } from './src/gamespec/tally';
            createSimulation(game.spec);
            if (game.sprites) checkSprites(game.spec, game.sprites);
            if (game.sound) checkSounds(game.spec, game.sound);
            if (game.bursts) checkBursts(game.spec, game.bursts);
            for (const kind of Object.keys(game.trails ?? {}))
                if (!game.spec.kinds.some(({ id }) => id === kind))
                    throw new TypeError(\`Invalid trails: the game has no kind "\${kind}"\`);
            if (game.levels) {
                const { carries, score } = game.levels;
                for (const name of [...carries, score])
                    if (!Object.hasOwn(game.spec.counters, name))
                        throw new TypeError(\`Invalid levels: the game has no counter "\${name}"\`);
                const named = ({ kinds, statuses = [], counters, arena }) =>
                    [...kinds, ...statuses].map(({ id }) => id).concat(Object.keys(counters).sort(), arena.width, arena.height).join();
                const levels = createLevels(game.levels, 1);
                for (let level = 1; level <= 30; level++) {
                    const spec = levels.spec();
                    createSimulation(spec);
                    if (named(spec) !== named(game.spec))
                        throw new TypeError(\`Invalid levels: level \${level} needs the same kinds, statuses, counters and arena as the first\`);
                    levels.finish({ status: 'won', counters: spec.counters });
                }
            }
            if (game.flick) {
                const { command, reach } = game.flick;
                const flicked = game.spec.commands?.find(({ id }) => id === command);
                if (!flicked?.effects.some(({ type }) => type === 'launch'))
                    throw new TypeError(\`Invalid flick.command: expected a command with a launch effect, but got "\${command}"\`);
                if (!(Number.isFinite(reach) && reach > 0)) throw new TypeError('Invalid flick.reach: expected arena units above 0');
            }
            if (game.tally) checkTally(game.spec, game.tally);
            for (const { command, counter, tap } of [...(game.tools ?? []), ...(game.tap ? [{ ...game.tap, tap: game.tap }] : [])]) {
                if (!game.spec.commands?.some(({ id }) => id === command))
                    throw new TypeError(\`Invalid tools: the game has no command "\${command}"\`);
                if (counter !== undefined && !Object.hasOwn(game.spec.counters, counter))
                    throw new TypeError(\`Invalid tools: the game has no counter "\${counter}"\`);
                if (tap?.reach !== undefined && !(tap.reach >= 0)) throw new TypeError('Invalid tools: expected a tap.reach of 0 or more');
            }
            const kinds = game.spec.kinds.map(({ id }) => id);
            for (const part of ['layers', 'land', 'exhaust', 'radar'])
                if (game[part] && !game.view) throw new TypeError(\`Invalid \${part}: it needs a view\`);
            if (game.exhaust && !game.pilot) throw new TypeError('Invalid exhaust: it needs a pilot');
            for (const [path, kind] of [
                ['view.follows', game.view?.follows],
                ['pilot.kind', game.pilot?.kind],
                ...Object.keys(game.radar?.dots ?? {}).map((kind) => ['radar.dots', kind]),
            ])
                if (kind !== undefined && !kinds.includes(kind))
                    throw new TypeError(\`Invalid \${path}: the game has no kind "\${kind}"\`);
            if (game.view) {
                const { width, height } = game.view;
                if (!(width > 0 && width <= game.spec.arena.width && height > 0 && height <= game.spec.arena.height))
                    throw new TypeError('Invalid view: expected a width and height above 0 and no larger than the arena');
            }
            if (game.pilot) {
                const { command, thrust, gravity = 0, kind, top, turns, lanes } = game.pilot;
                const launch = game.spec.commands?.find(({ id }) => id === command)?.effects.find(({ type }) => type === 'launch');
                const steady = turns !== undefined || lanes !== undefined;
                if (!launch || !launch.adds !== steady || launch.speed !== thrust)
                    throw new TypeError(\`Invalid pilot: the command "\${command}" needs a launch that \${steady ? "doesn't add" : 'adds'}, with a speed of \${thrust}\`);
                if (steady && top !== thrust)
                    throw new TypeError('Invalid pilot: with turns or lanes, top and thrust must be the same');
                if (turns !== undefined && !(turns > 0 && !lanes))
                    throw new TypeError('Invalid pilot.turns: expected a number above 0, and no lanes');
                if (lanes) {
                    if (!(lanes.cell > top)) throw new TypeError('Invalid pilot.lanes.cell: expected more than top');
                    if (!kinds.includes(lanes.walls)) throw new TypeError(\`Invalid pilot.lanes.walls: the game has no kind "\${lanes.walls}"\`);
                    if (!(game.spec.kinds.find(({ id }) => id === kind)?.friction >= top))
                        throw new TypeError(\`Invalid pilot.lanes: "\${kind}" needs a friction of at least \${top}\`);
                }
                if ((game.spec.kinds.find(({ id }) => id === kind)?.gravity?.y ?? 0) !== gravity)
                    throw new TypeError(\`Invalid pilot.gravity: expected the gravity of "\${kind}"\`);
            }
            if (game.exhaust && !Object.hasOwn(game.exhaust.styles, game.exhaust.spray.style))
                throw new TypeError(\`Invalid exhaust: it has no style "\${game.exhaust.spray.style}"\`);
            if (game.exhaust?.wake && !game.pilot)
                throw new TypeError('Invalid exhaust.wake: it needs a pilot');
            if (game.scanner && !game.pilot)
                throw new TypeError('Invalid scanner: it needs a pilot');
            if (game.scanner) {
                const { emitter } =
                    game.spec.kinds.find(({ id }) => id === game.pilot.kind) ??
                    {};
                if (!(emitter?.aim ?? emitter?.near)?.within)
                    throw new TypeError(
                        'Invalid scanner: the emitter of its pilot needs an aim or near with a within',
                    );
            }
            if (game.fades && !Object.hasOwn(game.spec.counters, game.fades.counter))
                throw new TypeError(\`Invalid fades: the game has no counter "\${game.fades.counter}"\`);
            if (game.fades && !(game.fades.from > 0))
                throw new TypeError(\`Invalid fades: from has to be above 0, but got \${game.fades.from}\`);
            if (!game.title || !game.instructions || !(game.colors || game.sprites)) throw new Error('Invalid game definition');
            export { game };`,
        resolveDir: root,
    },
    loader,
    alias: { '#game-definition': definition }, bundle: true, write: false, format: 'esm', platform: 'node',
});
const { game } = await import(`data:text/javascript;base64,${Buffer.from(metadata.outputFiles[0].text).toString('base64')}`).catch((error) => {
    // Node would print the whole encoded game around the message, which hides it.
    console.error(String(error));
    process.exit(1);
});
for (const { file } of [...Object.values(game.sprites?.pictures ?? {}), ...Object.values(game.sound?.sounds ?? {})])
    if (file && !/^(data|https?):/.test(file))
        throw new Error(`The page can't reach "${file}". Import the file and pass what the import gives you`);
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
