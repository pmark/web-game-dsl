import { game as definition } from '#game-definition';
import {
    type LevelStart,
    campOf,
    createBest,
    createLevels,
    readLevelStart,
} from '../src/gamespec/arcade.js';
import { createAreaMap, markDots } from '../src/gamespec/areaMap.js';
import { createBursts } from '../src/gamespec/bursts.js';
import { drawArrow, warned } from '../src/gamespec/edgeArrows.js';
import { createGauge } from '../src/gamespec/gauge.js';
import { createHowTo, sayAloud, showHand } from '../src/gamespec/howTo.js';
import { showSticks } from '../src/gamespec/joystick.js';
import { createLevelGrid } from '../src/gamespec/levelGrid.js';
import { type Menu, type MenuAction, clock } from '../src/gamespec/menu.js';
import {
    CURVE,
    createPilot,
    createStick,
    createSticks,
} from '../src/gamespec/pilot.js';
import { type Frame, type Phase, play } from '../src/gamespec/play.js';
import { createPlayerButton } from '../src/gamespec/playerPicker.js';
import { readPlayers } from '../src/gamespec/players.js';
import { drawRadar, radarBox } from '../src/gamespec/radar.js';
import { openRecord } from '../src/gamespec/record.js';
import { createSavedGame } from '../src/gamespec/savedGame.js';
import { createScanner } from '../src/gamespec/scanner.js';
import { createScreen } from '../src/gamespec/screen.js';
import { bestWindow, windowsOf } from '../src/gamespec/shapes.js';
import type { GameSnapshot, Order } from '../src/gamespec/simulation.js';
import { createSounds } from '../src/gamespec/sound.js';
import { createSparks, forcesOn } from '../src/gamespec/sparks.js';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../src/gamespec/sprites.js';
import {
    type TallyItem,
    createTally,
    readTally,
} from '../src/gamespec/tally.js';
import { isControl } from '../src/gamespec/touch.js';
import { createTrails } from '../src/gamespec/trails.js';
import { createView } from '../src/gamespec/view.js';
import { createWorldMap } from '../src/gamespec/worldMap.js';
import type { GameDefinition, Place, Tool } from './definition.js';
import { ledKind, steersBy } from './steer.js';

const game: GameDefinition = definition;

function required<T>(value: T | null): T {
    if (value === null)
        throw new Error('Missing scaffold element or canvas context');
    return value;
}
const find = <T extends Element>(selector: string) =>
    required(document.querySelector<T>(selector));

const canvas = find<HTMLCanvasElement>('#arena');
const context = required(canvas.getContext('2d'));
document.title = game.title;
const { arena } = game.spec;
const { width, height } = game.view ?? arena;
const ticksPerSecond = game.ticksPerSecond ?? 12;
const stage = find<HTMLElement>('#stage');
if (game.floor) stage.style.background = game.floor;
const asked = new URLSearchParams(location.search);
/** With `?demo` the bot plays until someone touches the game, and then it is theirs. */
let watching = asked.has('demo') && game.bot !== undefined;
document.body.classList.toggle('watching', watching);
let autoplay = watching || asked.has('autoplay');
const newBot = (make = game.bot) => (autoplay ? make?.() : undefined);
let bot = newBot();

/** Discs in the game's colors, for a game without pictures. */
function discs(colors: Readonly<Record<string, string>> = {}): SpriteTable {
    const ids = game.spec.kinds.map(({ id }) => id);
    return {
        pictures: Object.fromEntries(
            ids.map((id) => [id, { circle: colors[id] ?? '#888' }]),
        ),
        kinds: Object.fromEntries(ids.map((id) => [id, id])),
    };
}
/** The 3D picture goes under the canvas, which then only shows the map and words. */
function openScene3D() {
    if (!game.scene3d || asked.has('flat')) return undefined;
    const under = document.createElement('canvas');
    canvas.before(under);
    const made = game.scene3d(under, asked.has('3d'));
    // Without a graphics processor, the flat pictures play the same game.
    if (!made) under.remove();
    // After ThreeJS has made its own things anew. A menu may be up, when nothing draws.
    else under.addEventListener('webglcontextrestored', () => run.wake());
    return made;
}
const solid = openScene3D();
const sprites = createSprites(
    game.spec,
    game.sprites ?? discs(game.colors),
    () => run.wake(),
);
const sounds = game.sound && createSounds(game.spec, game.sound);

/** Every shape that the picture can have. */
const windows = windowsOf(game.view ?? arena, game.shapes);
/** Whether the whole arena is always in sight, with only scenery beside it. */
const whole = !game.view || (game.view.width >= arena.width && !arena.loops);
const viewOptions =
    game.view ??
    (windows.length > 1 ? { width, height, follows: '' } : undefined);
const view = viewOptions && createView(viewOptions, arena);
/** How much larger pictures are made than the farthest view shows them, to stay sharp up close. */
const closest = game.view?.closest ?? 1;
/** The largest `size` that anything is drawn at. */
const largest = Math.max(
    1,
    ...Object.values({
        ...game.sprites?.kinds,
        ...game.sprites?.statuses,
    }).map((look) => (look && typeof look === 'object' ? look.size ?? 1 : 1)),
);
let land = game.land?.of({ level: 1, seed: 1, carried: {} });
sprites.land(land);

/** Thumbs may land anywhere on the page, so that they needn't cover the game. */
const steer = steersBy(game);
/** How far a thumb slides for full speed with two sticks. */
const TWIN = 64;
const thumbs = game.gun && createSticks(document.body, TWIN);
/** Whether a new player is shown that a thumb slides anywhere, and not a hand of the game's own. */
const showsStick = () =>
    !autoplay && (!game.howTo || game.howTo.hand === 'stick');
/** A pilot's stick needs a shorter slide, for quick turns. */
const FLIGHT = 52;
/** The stick that flies the pilot. The joystick for walking is in `play`. */
const stick =
    thumbs?.moves ??
    (game.pilot &&
        createStick(document.body, {
            slide: FLIGHT,
            // One that never stops has one speed, so only the way counts.
            curve: game.pilot.turns || game.pilot.lanes ? 1 : CURVE,
            takes: ({ target }) => !isControl(target),
        }));
const trigger = thumbs?.aims;
const flying =
    stick &&
    showSticks(
        document.body,
        thumbs ? [thumbs.moves, thumbs.aims] : [stick],
        thumbs ? TWIN : FLIGHT,
        () => phase === 'playing',
        showsStick,
    );
let mind = game.mind?.();
const pilot = game.pilot && createPilot(game.pilot);
const sparks = game.exhaust && createSparks(game.exhaust.styles);
const feel =
    game.pilot && forcesOn(game.spec, game.pilot.kind, ticksPerSecond, 2);
/** How the pilot's kind is pushed now, by a person or a bot. */
let pushed = { x: 0, y: 0 };
function order(given: Order) {
    if (given.command === game.pilot?.command)
        pushed = given.aim ?? { x: 0, y: 0 };
    run.order(given);
}

/** Aims where the second stick points, if it is held. */
function shoot({ entities }: Pick<GameSnapshot, 'entities'>) {
    const pointed = trigger?.read();
    const aim = pointed && solid ? solid.steer(pointed) : pointed;
    const long = aim ? Math.hypot(aim.x, aim.y) : 0;
    // A thumb that only rests there doesn't point anywhere yet.
    if (!game.gun || !aim || long < 0.25) return;
    const { kind, command } = game.gun;
    const target = entities.find((entity) => entity.kind === kind)?.id;
    if (target === undefined) return;
    order({ command, target, aim: { x: aim.x / long, y: aim.y / long } });
}

const bursts = game.bursts && createBursts(game.spec, game.bursts);

const trails =
    game.trails && createTrails(game.spec, game.trails, ticksPerSecond);

let phase: Phase = 'ready';

/** How long the last moment of a level stays up before the next one. */
const BETWEEN_MS = 1500;
/** How long a lost game stays up before the bot plays the next one. */
const AGAIN_MS = 2500;
/** The counter to keep a best of. */
const score = game.levels?.score ?? game.score;
const best = createBest(game.title);
const news = find('#news');
/** The farthest level that anybody reached here, for a game that can go on from there. */
const reached = createBest(`${game.title} reached`);
/** The farthest level that can be chosen. */
function farthest() {
    const now = levels?.level() ?? level;
    let there = autoplay ? now : Math.max(now, reached.read());
    // The game may have fewer levels than it once had.
    if (!game.levels) while (there > 1 && !game.next?.(there)) there--;
    return there;
}
/** `?level=37` starts there, to try it out. */
const askedLevel = Math.max(1, Math.floor(Number(asked.get('level')) || 1));
/** Whether how far it goes and its score are kept: not a bot's, and not from a level that was only tried out. */
const isKept = () => !autoplay && askedLevel === 1;
/** The level at which this game began. */
let first = askedLevel;
const newGame = () =>
    game.levels &&
    createLevels(game.levels, autoplay ? 1 : Date.now() % 1_000_000, first);
let levels = newGame();
/** The level of a game without `levels`. */
let level = 1;

/** A game with `levels` that was left before it was lost, as it was when its last level began. */
const saved =
    game.levels &&
    createSavedGame(game.title, {
        read: (stored) => game.levels && readLevelStart(game.levels, stored),
        far: (start: LevelStart) => start.level,
    });
/** Saves the game once a level is won, as its next one will begin. */
function saveGame(now: LevelStart) {
    // Before a level was won, there is nothing to lose.
    if (!isKept() || now.level <= first) return;
    const other = saved?.keep(now);
    // Nobody can finish that one any more, but its score was earned.
    if (other && score !== undefined) best.offer(other.carried[score]);
}
let next: ReturnType<typeof setTimeout> | undefined;

let sceneSpec = game.spec;
let sceneUnit = 0;
const layersOf = (spec: GameDefinition['spec']) =>
    typeof game.layers === 'function' ? game.layers(spec) : game.layers ?? [];
let layers = layersOf(game.spec);
/** Shows where the arena ends, if there is scenery beside it. */
function shadeSides(g: CanvasRenderingContext2D, more: number) {
    const [side, down] = [more * sceneUnit, height * sceneUnit];
    const right = width * sceneUnit;
    g.globalAlpha = 1;
    g.fillStyle = '#0b0b1473';
    g.fillRect(-side, 0, side, down);
    g.fillRect(right, 0, side, down);
    g.fillStyle = '#ffffff59';
    const line = Math.max(2, 0.08 * sceneUnit);
    g.fillRect(-line, 0, line, down);
    g.fillRect(right, 0, line, down);
}
/** Draws what stands still, on its own canvas so that no frame has to do it again. */
function paintScene(spec: GameDefinition['spec']) {
    sceneSpec = spec;
    if (!game.scene || !sceneUnit) return;
    const scene = find<HTMLCanvasElement>('#scene');
    scene.width = canvas.width;
    scene.height = Math.round(height * sceneUnit);
    const g = required(scene.getContext('2d'));
    // What is at 0 in the usual shape is as far from the middle in a wider one.
    const more = ((view?.width ?? width) - width) / 2;
    g.translate(more * sceneUnit, 0);
    game.scene(g, sceneUnit, spec, { left: -more, right: width + more });
    if (more > 0 && whole && !solid) shadeSides(g, more);
}

/** The most dots in the picture of the ground, which a phone has to keep. */
const MOST_DOTS = 6_000_000;
let ground: HTMLCanvasElement | undefined;
/** A small one for the map, so that no frame has to shrink the large one. */
let chart: HTMLCanvasElement | undefined;
/**
 * Paints the whole world once, at the size it is shown. A frame then copies whole pixels,
 * which costs a phone next to nothing. Shrinking or shifting them by a part of one does.
 */
function paintGround() {
    if (!game.ground || !sceneUnit) return;
    const dots = arena.width * arena.height;
    const scale = Math.min(sceneUnit * closest, Math.sqrt(MOST_DOTS / dots));
    const paint = (across: number, down: number, round = 0) => {
        const picture = document.createElement('canvas');
        picture.width = across;
        picture.height = down;
        const g = required(picture.getContext('2d'));
        g.beginPath();
        g.roundRect(0, 0, across, down, round);
        g.clip();
        g.scale(across / arena.width, down / arena.height);
        game.ground?.(g, sceneSpec);
        return picture;
    };
    // In 3D, only the map needs a picture of it.
    ground = solid
        ? undefined
        : paint(
              Math.round(arena.width * scale),
              Math.round(arena.height * scale),
          );
    if (!game.radar) return;
    const box = radarBox(canvas.width, game.radar, sceneUnit);
    chart = paint(box.width, box.height, box.round);
}

const purse = game.keeps && openRecord(`${game.title} keeps`);
/** What those counters were when they were last read or kept. */
let had: Record<string, number> = {};
/** The rules, with the counters that this player has kept. */
function withKept(spec: GameDefinition['spec']) {
    if (!purse || !game.keeps || autoplay) return spec;
    const kept = Object(purse.read());
    const counters = { ...spec.counters };
    for (const name of game.keeps)
        if (Number.isFinite(kept[name])) counters[name] = kept[name];
    had = counters;
    return { ...spec, counters };
}
function keep() {
    if (!purse || !game.keeps || !isKept()) return;
    const { counters } = run.snapshot();
    const kept = Object(purse.read());
    // Only what changed, because another tab may have earned or spent some too.
    const sum = (name: string) =>
        Math.max(
            0,
            (Number.isFinite(kept[name]) ? kept[name] : had[name]) +
                counters[name] -
                had[name],
        );
    purse.write(
        Object.fromEntries(game.keeps.map((name) => [name, sum(name)])),
    );
    had = counters;
}

/** Starts a level and says its number, if there is more than one. */
function begin(made: LevelStart, rules: GameDefinition['spec']) {
    const spec = withKept(rules);
    clearTimeout(next);
    bursts?.clear();
    sparks?.clear();
    pilot?.reset();
    view?.reset();
    land = game.land?.of(made);
    sprites.land(land);
    trails?.clear();
    solid?.load(spec);
    run.start(spec);
    layers = layersOf(spec);
    paintScene(spec);
    paintGround();
    if (!levels && !game.next && !place) return;
    const called = (game.levels?.name ?? game.called)?.(made.level);
    news.textContent =
        place?.name ??
        (called ? `${made.level}. ${called}` : `Level ${made.level}`);
    if (!place && isKept()) reached.offer(made.level);
    next = setTimeout(() => {
        news.textContent = '';
    }, BETWEEN_MS);
}

/** Starts the level that `levels` has reached. */
function enterLevel() {
    if (levels) begin(levels.start(), levels.spec());
}

/** Starts that level, or another one that `next` made. */
function playLevel(spec: GameDefinition['spec'], number = level) {
    // An opponent remembers from level to level, but not from one try to the next.
    if (number === level) mind = game.mind?.();
    level = number;
    begin({ level, seed: 1, carried: {} }, spec);
}

const places = game.places && createWorldMap(game.places);
const journey = game.places && openRecord(game.title);
/** The place that is being played. */
let place: Place | undefined;
/** Starts one of the open places, with what the whole journey has earned. */
function enterPlace(id: string) {
    // One that was paused for a look at the map is given up.
    if (phase === 'paused') keepScore();
    if (!places?.enter(id)) return;
    place = game.places?.nodes.find((node) => node.id === id);
    if (!place) return;
    const { spec } = place;
    playLevel(
        typeof spec === 'function' ? spec(places.snapshot().total) : spec,
        1,
    );
}

const areaMap =
    game.places &&
    createAreaMap(
        game.places.map,
        game.places,
        (id) => {
            screen.hide();
            enterPlace(id);
        },
        game.places.marks,
    );
/** Shows where the journey stands. */
function showMap() {
    if (!places || !game.places || !areaMap) return;
    const now = places.snapshot();
    const { nodes, marks } = game.places;
    const about = nodes.find(({ id }) => id === now.suggested)?.about;
    screen.show({
        title: 'Map',
        cover: areaMap.show(
            now,
            [about, marks?.gives?.(now.total)].filter(Boolean).join('\n'),
        ),
        actions: [
            phase === 'paused'
                ? { label: 'Resume', press: run.togglePause }
                : { label: 'Play', press: () => enterPlace(now.suggested) },
            { label: 'New journey', press: askAfresh, small: true },
        ],
    });
}

/** What was won on earlier days shouldn't go with one tap. */
function askAfresh() {
    screen.show({
        title: 'Start a new journey?',
        text: 'Every place you won closes again. Your best scores stay.',
        actions: [
            { label: 'Keep mine', press: showMap },
            {
                label: 'New journey',
                press() {
                    places?.load();
                    // A bot's journey is nobody's.
                    if (!autoplay) journey?.write(places?.record());
                    beginAgain();
                },
                small: true,
            },
        ],
    });
}

/** Keeps how a place went, and shows it. */
function showPlaces() {
    const end = run.snapshot();
    const won = end.status === 'won';
    if (!places || !game.places || !place) return;
    const { marks } = game.places;
    const { reached } = places.snapshot();
    const got = marks ? end.counters[marks.counter] : 0;
    places.finish(won ? 'won' : 'lost', got);
    if (won && !autoplay) {
        places.join(journey?.read());
        journey?.write(places.record());
    }
    const now = places.snapshot();
    const { id, name } = place;
    const again: MenuAction = {
        label: won ? 'Play again' : 'Try again',
        press: () => enterPlace(id),
        small: won,
    };
    const map: MenuAction = { label: 'Map', press: showMap, small: !won };
    const actions = won
        ? [map, again]
        : now.won.length
          ? [again, map]
          : [again];
    screen.show({
        title: !won
            ? 'Game over'
            : now.reached && !reached
              ? 'You won!'
              : `${name} clear!`,
        ...results(end),
        content: won && marks ? markDots(got, marks) : undefined,
        actions: watching ? [] : actions,
        ends: true,
    });
}

/** A record counts, even when its game is given up. */
function keepScore() {
    if (score !== undefined && isKept())
        bestHere().offer(run.snapshot().counters[score]);
}

const bests = new Map<string, ReturnType<typeof createBest>>();
/** The best score or time of the level that is being played. */
function bestHere(timed = false) {
    if (levels) return best;
    const name = [
        game.title,
        ...(level > 1 ? [`level ${level}`] : []),
        ...(place ? [place.name] : []),
        ...(timed ? ['time'] : []),
    ].join(' ');
    const kept = bests.get(name) ?? createBest(name, timed);
    bests.set(name, kept);
    return kept;
}

/** Keeps a score or a time if it is the best, and says how it compares. */
function compare(
    label: string,
    value: number,
    kept: ReturnType<typeof createBest>,
    write: (value: number) => string,
): Pick<Menu, 'lines' | 'note'> {
    const before = kept.read();
    const record = isKept() && kept.offer(value);
    const lines: [string, string][] = [[label, write(value)]];
    // The first one has nothing to compare with.
    if (before) lines.push(['Best', write(kept.read())]);
    return { lines, note: record && before ? 'Your best yet!' : undefined };
}

/** How a run went: by its score, by the time a win took, or by how close it came. */
function results(end: GameSnapshot): Pick<Menu, 'lines' | 'note'> {
    if (score !== undefined)
        return compare('Score', end.counters[score], bestHere(), String);
    const won = end.status === 'won';
    // Holding out until a set time always takes the same time.
    const timed = !sceneSpec.outcomes.some(
        ({ result, when }) => result === 'won' && when.type === 'tick',
    );
    if (won && timed)
        return compare(
            'Time',
            end.tick / ticksPerSecond,
            bestHere(true),
            clock,
        );
    const items = (game.tally ?? []).filter(({ goal }) => won || goal);
    const counts = readTally(game.spec, items, end, ticksPerSecond);
    return { lines: counts.map(({ label, text }) => [label, text]) };
}

/** Shows how a run went and what to do next. */
function showEnding() {
    if (places) return showPlaces();
    const end = run.snapshot();
    const won = end.status === 'won';
    const rules = sceneSpec;
    const after = won ? game.next?.(level + 1) : undefined;
    if (after && isKept()) reached.offer(level + 1);
    const actions: MenuAction[] = levels
        ? starts('Play again')
        : [
              {
                  label: won ? 'Play again' : 'Try again',
                  press: () => playLevel(rules),
              },
              ...choices(),
          ];
    if (after)
        actions.unshift({
            label: 'Next level',
            press: () => playLevel(after, level + 1),
        });
    const clear = game.next ? `Level ${level} clear!` : 'You won!';
    offer({
        title: won ? clear : 'Game over',
        ...results(end),
        actions: watching ? [] : actions,
        ends: true,
    });
}

/** Goes on to the next level, or ends the game and shows how it went. */
function finishLevel() {
    clearTimeout(next);
    news.textContent = '';
    if (levels?.finish(run.snapshot())) {
        // At once, because they may leave before the next level begins.
        saveGame(levels.start());
        if (isKept()) reached.offer(levels.level());
        news.textContent = 'Level clear!';
        next = setTimeout(() => {
            if (!document.hidden) enterLevel();
            // With nobody there, the next level waits until they are back.
            else if (!watching)
                screen.show({
                    title: 'Level clear!',
                    actions: [{ label: 'Next level', press: enterLevel }],
                });
        }, BETWEEN_MS);
        return;
    }
    // A lost game is over for good, though its levels can still be chosen.
    saved?.end();
    showEnding();
}

/** What to read while playing. Without a `tally` it is every counter by its name. */
const counted: readonly TallyItem[] =
    game.tally ??
    Object.keys(game.spec.counters)
        .filter((counter) => counter !== game.gauge?.counter)
        .map((counter) => ({
            label: counter[0].toUpperCase() + counter.slice(1),
            counter,
        }));
const tally = createTally(find('#tally'), game.spec, counted, ticksPerSecond);

const gauge = game.gauge && createGauge(stage, game.spec, game.gauge);
/** What a flick takes from the gauge in this level. */
const flickCost = () =>
    sceneSpec.commands?.find(
        ({ id, cost }) =>
            id === game.flick?.command && cost?.counter === game.gauge?.counter,
    )?.cost?.amount ?? 0;

const tools = game.tools ?? [];
/** What a tap does now. */
let chosen = tools.find(({ tap }) => tap?.stays);

/** The first thing that can take this tool's command now. */
const takerOf = ({ command }: Tool) =>
    run.snapshot().entities.find(({ id }) => run.can({ command, target: id }));

/** What pressing a tool's button does. */
function useTool(tool: Tool) {
    if (tool.tap) {
        chosen = chosen === tool && !tool.tap.stays ? undefined : tool;
    } else {
        const taker = phase === 'playing' ? takerOf(tool) : undefined;
        if (taker) run.order({ command: tool.command, target: taker.id });
    }
    showTools();
}

const buttons = tools.map((tool) => {
    const button = document.createElement('button');
    button.type = 'button';
    const use = () => useTool(tool);
    // An arcade button works as it goes down. Only a key has to click it.
    button.addEventListener('pointerdown', (event) => {
        if (event.button === 0) use();
    });
    button.addEventListener('click', (event) => {
        if (event.isTrusted && event.detail === 0) use();
    });
    find('#tools').append(button);
    return button;
});

function showTools() {
    const { counters } = run.snapshot();
    tools.forEach((tool, i) => {
        const { label, counter, tap } = tool;
        const button = buttons[i];
        const text = counter ? `${label} (${counters[counter]})` : label;
        if (button.textContent !== text) button.textContent = text;
        if (tap) button.setAttribute('aria-pressed', String(chosen === tool));
        // It stays pressable, so choosing what to do next never has to wait.
        const ready = phase !== 'playing' || takerOf(tool) !== undefined;
        button.style.opacity = ready ? '1' : '0.5';
    });
}

function showStatus() {
    showTools();
    tally.show(run.snapshot());
    gauge?.show(run.snapshot());
}

/** How fast the pilot's kind goes, where 1 is its top speed. */
let pace = 0;
const scanner =
    game.scanner && game.pilot
        ? createScanner(game.spec, game.pilot.kind, game.scanner)
        : undefined;

/** Arena units from one color of the ground to the next. */
const BAND = 2.2;

/** How much of the world ahead the map marks as in sight, in arena units. */
const SIGHT = 40;

/** Draws the game in 3D, with the map on top. Returns whether something still moves. */
function drawSolid(frame: Frame) {
    const busy = solid?.draw(frame, context, phase === 'playing');
    if (game.radar)
        drawRadar(
            context,
            game.radar,
            arena,
            frame,
            frame.unit,
            solid?.shows(SIGHT) ?? [],
            land,
            chart,
        );
    return busy;
}

/** Points at what is out of sight but near enough to hurt. */
function warn(frame: Frame) {
    if (!view || !viewOptions || !game.warnings) return;
    const { unit, entities } = frame;
    const from = entities.find(({ kind }) => kind === viewOptions.follows)?.at;
    if (!from) return;
    const edge = 1.3 * unit;
    const map = game.radar && radarBox(canvas.width, game.radar, unit);
    const top = edge + (map ? map.edge + map.height : 0);
    const within = (low: number, at: number, high: number) =>
        Math.min(high, Math.max(low, at));
    for (const { x, y, way, color } of warned(
        game.warnings,
        frame,
        from,
        view.sides(),
    ))
        drawArrow(
            context,
            {
                x: within(edge, x * canvas.width, canvas.width - edge),
                y: within(top, y * canvas.height, canvas.height - edge),
            },
            way,
            unit * 0.9,
            color,
        );
}

/** Moves the view and draws what is behind the game. Returns whether sparks still glow. */
function look(frame: Frame) {
    if (!view || !viewOptions) return false;
    const { follows } = viewOptions;
    const { unit, seconds, entities, tick } = frame;
    const followed = entities.find(({ kind }) => kind === follows);
    const target = followed?.at;
    view.move(seconds, target, target && land?.at(target.x));
    context.setTransform(1, 0, 0, 1, 0, 0);
    if (ground) {
        const { left, top } = view.sides();
        const { zoom } = view.now();
        const dots = ground.width / arena.width;
        // As many pixels as the screen has, unless it is up close or had to be smaller.
        const same = Math.abs(dots - unit * zoom) < 0.01;
        const across = same ? canvas.width : (view.width / zoom) * dots;
        const down = same ? canvas.height : (height / zoom) * dots;
        context.drawImage(
            ground,
            Math.round(left * dots),
            Math.round(top * dots),
            across,
            down,
            0,
            0,
            canvas.width,
            canvas.height,
        );
    }
    for (const layer of layers) {
        if (game.view) {
            view.layer(context, layer, unit);
            continue;
        }
        // Nothing moves, so a layer stays where it is in the game's own shape.
        const more = (view.width - width) / 2;
        context.save();
        context.scale(unit, unit);
        context.translate(more, 0);
        layer.draw(context, -more, width + more, height, 0);
        context.restore();
    }
    if (land && game.land) {
        const { left, right } = view.sides();
        const { colors, line } = game.land;
        context.save();
        view.enter(context, unit);
        // Flat bands, because a gradient this large is slow on a phone.
        colors.forEach((color, i) => {
            context.save();
            context.translate(0, i * BAND);
            context.beginPath();
            land?.trace(context, left - 1, right + 1, arena.height + 1);
            context.fillStyle = color;
            context.fill();
            context.restore();
        });
        context.beginPath();
        land.trace(context, left - 1, right + 1, arena.height + 1);
        context.strokeStyle = line;
        context.lineWidth = 0.22;
        context.stroke();
        context.restore();
    }
    if (!sparks || !game.exhaust) return false;
    const hard = Math.sqrt(pushed.x ** 2 + pushed.y ** 2);
    const { spray, wake } = game.exhaust;
    if (followed && wake && phase === 'playing') {
        const way = sprites.heading(followed.id, tick);
        const [x, y] = [Math.cos(way), Math.sin(way)];
        // As much as it is fast, also while it only drifts.
        const count = spray.count * Math.min(1, pace) * seconds;
        const behind = (side: number, turn: number, part: number) =>
            sparks.spray({
                ...spray,
                at: {
                    x: followed.at.x - x * wake.back - y * side,
                    y: followed.at.y - y * wake.back + x * side,
                },
                way: way + Math.PI + turn,
                count: count * part,
            });
        behind(-wake.side, 1.1, 0.35);
        behind(wake.side, -1.1, 0.35);
        behind(0, 0, 0.3);
    } else if (target && hard > 0.05 && phase === 'playing') {
        sparks.spray({
            ...spray,
            at: target,
            way: Math.atan2(-pushed.y, -pushed.x),
            count: spray.count * hard * seconds,
        });
    }
    const glows = sparks.move(
        phase === 'paused' ? 0 : seconds,
        feel?.(frame),
        land?.at,
    );
    sparks.draw(context, view.corner(unit), unit * view.now().zoom);
    return glows;
}

solid?.load(game.spec);
const run = play(game.spec, {
    canvas,
    // A stick listens to the whole page by itself.
    surface: stick ? canvas : document.body,
    ticksPerSecond,
    view,
    joystick: steer === 'finger' ? undefined : steer,
    teaches: showsStick,
    turn: solid && ((way) => solid.steer(way)),
    regrips: game.regrips,
    softKeys: game.softKeys,
    player: steer === 'finger' ? ledKind(game.spec)?.id : undefined,
    flick: game.flick,
    tap: () =>
        chosen?.tap ? { ...chosen.tap, command: chosen.command } : game.tap,
    tapped() {
        if (!chosen?.tap?.stays) chosen = undefined;
        showTools();
    },
    bot(now) {
        pushed = { x: 0, y: 0 };
        if (bot) {
            const to = bot(now, order, run.can);
            return mind?.(now, order, run.can) ?? to;
        }
        // The orders go into the same tick. Nothing follows the finger itself.
        const way = stick?.read();
        pilot?.steer(now, way && solid ? solid.steer(way) : way, order);
        shoot(now);
        return mind?.(now, order, run.can);
    },
    resize(unit) {
        sceneUnit = unit;
        solid?.resize(canvas.clientWidth, canvas.clientHeight);
        sprites.resize(unit * closest);
        paintScene(sceneSpec);
        paintGround();
    },
    draw(frame) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        gauge?.costs(frame.flick ? flickCost() : 0);
        if (solid) {
            const moves = drawSolid(frame);
            flying?.draw(frame.flick !== undefined);
            return moves;
        }
        const glows = view && look(frame);
        if (!view)
            for (const layer of layers) {
                context.save();
                context.scale(frame.unit, frame.unit);
                layer.draw(context, 0, width, height, 0);
                context.restore();
            }
        // Under the game, so that a high flyer is never hidden.
        if (view && game.radar)
            drawRadar(
                context,
                game.radar,
                arena,
                frame,
                frame.unit,
                view.sides(),
                land,
                chart,
            );
        const inside = () => {
            // Up close, pictures are drawn at the size that keeps them sharp.
            const near = { ...frame, unit: frame.unit * closest };
            context.save();
            view?.enter(context, frame.unit);
            if (view) context.scale(1 / near.unit, 1 / near.unit);
            trails?.draw(context, near);
            scanner?.draw(context, near, (id) =>
                sprites.heading(id, near.tick),
            );
            // In a large world, most things are out of sight.
            sprites.draw(
                context,
                view
                    ? { ...near, entities: view.shows(near.entities, largest) }
                    : near,
            );
            drawAim(context, near);
            const moving = bursts?.draw(context, near);
            context.restore();
            return moving;
        };
        let busy: boolean | undefined;
        if (!bursts) inside();
        else
            bursts.shake(context, frame, () => {
                busy = inside();
            });
        if (phase !== 'ready') warn(frame);
        // A pull for a flick isn't the stick's.
        flying?.draw(frame.flick !== undefined);
        return busy || glows;
    },
    ticked(before, after) {
        sprites.ticked(before, after);
        scanner?.ticked(before, after);
        if (game.pilot && game.exhaust?.wake) {
            const [was, is] = [before, after].map(({ entities }) =>
                entities.find(({ kind }) => kind === game.pilot?.kind),
            );
            pace =
                was && is
                    ? Math.hypot(is.at.x - was.at.x, is.at.y - was.at.y) /
                      game.pilot.top
                    : 0;
        }
        sounds?.ticked(before, after);
        if (solid) solid.ticked(before, after);
        else bursts?.ticked(before, after);
        if (game.fades) {
            const { counter, from } = game.fades;
            const left = Math.max(
                0,
                Math.min(1, after.counters[counter] / from),
            );
            find<HTMLElement>('#scene').style.opacity = String(left);
        }
        trails?.ticked(before, after);
        showStatus();
    },
    changed(now) {
        phase = now;
        // Whatever Listen was saying stops when play goes on.
        if (game.howTo && phase === 'playing') sayAloud('');
        document.body.classList.toggle('playing', phase !== 'ready');
        if (phase === 'ready') {
            tally.clear();
            bot = newBot(place?.bot); // One that remembers things starts afresh.
        }
        if (phase !== 'playing') {
            stick?.release();
            thumbs?.release();
            flying?.draw();
        }
        if (phase === 'paused' || phase === 'over') keep();
        // A demo has no menus, as nobody would press their buttons.
        if (watching) screen.hide();
        else screen.changed(phase);
        // The browser's bars may have come or gone during the run.
        if ((phase === 'over' || phase === 'ready') && windows.length > 1)
            screen.fit();
        if (phase === 'over') finishLevel();
        // A lost level or a finished game would wait for a person.
        if (
            watching &&
            phase === 'over' &&
            (!levels || run.snapshot().status === 'lost')
        )
            setTimeout(() => watching && beginAgain(), AGAIN_MS);
        if (phase !== 'ready') showStatus();
    },
});
/** The menu before or after a game, to come back to from the levels. */
let before: Menu | undefined;
function offer(menu: Menu) {
    before = menu;
    screen.show(menu);
}

const grid =
    (game.levels || game.next) &&
    createLevelGrid((chosen) => {
        screen.hide();
        // One that was paused for a look at the levels is given up.
        if (phase === 'paused') keepScore();
        beginAgain(chosen);
    }, game.levels?.name ?? game.called);
/** Shows every level that was reached, to play any of them. */
function showLevels() {
    if (!grid) return;
    const far = farthest();
    const now = levels?.level() ?? level;
    screen.show({
        title: 'Levels',
        cover: grid.show(far, phase === 'ready' ? far : now),
        actions: [
            phase === 'paused'
                ? { label: 'Resume', press: run.togglePause }
                : {
                      label: 'Back',
                      // It was seen already, so it needn't wait.
                      press: () =>
                          before && screen.show({ ...before, ends: false }),
                  },
        ],
    });
}
/** The button for the levels, once there is more than one to choose from. */
const choices = (): MenuAction[] =>
    grid && farthest() > 1
        ? [{ label: 'Levels', press: showLevels, small: true }]
        : [];

/** Goes on with the game that was left, from the start of its last level. */
function goOn() {
    const start = isKept() ? saved?.read() : undefined;
    if (!game.levels || !start) return beginAgain(1);
    first = 1;
    saved?.begin(true);
    mind = game.mind?.();
    thumbs?.forget();
    levels = createLevels(
        game.levels,
        start.seed - start.level + 1,
        start.level,
        start.carried,
    );
    enterLevel();
}

/**
 * How to play, for a menu: the three pictures of `howTo` with buttons to hear
 * them and to read the words, or only the words.
 */
function explains(): {
    menu: Pick<Menu, 'text' | 'content'>;
    actions: MenuAction[];
} {
    const { howTo, instructions } = game;
    const words = { menu: { text: instructions }, actions: [] };
    if (!howTo || !game.sprites) return words;
    let how: ReturnType<typeof createHowTo>;
    try {
        how = createHowTo(howTo, game.sprites.pictures, {
            floor: game.floor,
            words: instructions,
            button: game.cabinet?.buttons?.[0],
        });
    } catch (error) {
        // A misspelled picture must not keep anyone from playing.
        console.error(error);
        return words;
    }
    let reads = false;
    return {
        menu: { content: how.element },
        actions: [
            // Only where the device has a voice.
            ...('speechSynthesis' in globalThis
                ? [
                      {
                          label: 'Listen',
                          icon: 'listen' as const,
                          small: true,
                          stays: true,
                          press: () => {
                              sayAloud(howTo.say);
                          },
                      },
                  ]
                : []),
            {
                label: () => (reads ? 'Pictures' : 'Words'),
                icon: 'words',
                small: true,
                stays: true,
                press: () => {
                    reads = how.more();
                    // The menu fits its words again.
                    dispatchEvent(new Event('resize'));
                },
            },
        ],
    };
}
let taught = false;
/** Shows a new player the hand on the real control, until they touch something. */
function teach() {
    // Once in a visit, and never under a menu, such as a map of places.
    if (!game.howTo || !game.sprites || autoplay || taught) return;
    if (document.querySelector('[data-menu]:not([hidden])')) return;
    taught = true;
    const { hand } = game.howTo;
    // The joystick shows that one itself.
    if (hand !== 'stick') showHand(hand, stage);
}
/** The ways to start a game: go on where the last one was, start a new one or choose a level. */
function starts(afresh = 'Play'): MenuAction[] {
    const far = farthest();
    /** A game from its beginning, where a new player sees the hand. */
    const fresh: MenuAction = {
        label: afresh,
        icon: 'play',
        press: () => {
            beginAgain();
            teach();
        },
    };
    if (!game.levels)
        return far > 1
            ? [
                  {
                      label: 'Continue',
                      icon: 'play',
                      press: () => beginAgain(far),
                  },
                  ...choices(),
              ]
            : [fresh];
    if (isKept() && saved?.read())
        return [
            { label: 'Continue', icon: 'play', press: goOn },
            { label: 'New game', press: () => beginAgain(1), small: true },
            ...choices(),
        ];
    const camp =
        game.levels.camps && isKept() ? campOf(game.levels.camps, far) : 1;
    return [
        camp > 1
            ? {
                  label: `Level ${camp}`,
                  icon: 'play',
                  press: () => beginAgain(camp),
              }
            : fresh,
        ...choices(),
    ];
}

function beginAgain(from = first) {
    first = from;
    saved?.begin();
    mind = game.mind?.();
    if (game.levels) {
        levels = newGame();
        thumbs?.forget();
        enterLevel();
    } else if (game.places) {
        places?.load(autoplay ? undefined : journey?.read());
        // The first place teaches the game, so nobody has to find it on a map.
        if (autoplay || !places?.snapshot().won.length)
            enterPlace(game.places.start);
        else {
            // What a bot was still playing would go on under the map.
            if (phase !== 'ready') run.load(game.spec);
            showMap();
        }
    } else {
        const later = first > 1 ? game.next?.(first) : undefined;
        if (!later) first = 1;
        playLevel(later ?? game.spec, first);
    }
}
/** On a keyboard the only button of a game is the space bar. With more, none is the obvious one. */
const lone =
    tools.length === 1 &&
    !tools[0].tap &&
    // There the space bar taps, which should do the same.
    (!game.tap?.holds || game.tap.command === tools[0].command)
        ? tools[0]
        : undefined;
if (lone) {
    buttons[0].dataset.key = 'Space';
    buttons[0].setAttribute('aria-keyshortcuts', 'Space');
    // After the one in `play`, which taps for a game that is tapped.
    addEventListener('keydown', (event) => {
        if (event.key !== ' ' || event.defaultPrevented) return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        // A button that has the focus is pressed by the browser.
        if (phase !== 'playing' || isControl(event.target)) return;
        event.preventDefault();
        if (!event.repeat) useTool(lone);
    });
}
/** What the keys do, for the menus. A game with a gun says it itself, as it has two hands to explain. */
function keysOf() {
    if (game.gun) return undefined;
    // An arrow key could also move what a tap goes to, but nobody plays like that.
    const taps = game.tap || tools.some(({ tap }) => tap);
    const steers = stick || (steer && !taps) ? 'the arrow keys steer' : '';
    const presses = lone ? `the space bar presses ${lone.label}` : '';
    const does = [steers, presses].filter(Boolean).join(' and ');
    return does && `On a keyboard, ${does}.`;
}
/** How wide the page was when the shape was chosen. */
let measured = 0;
/** Until when it may still be chosen again, as a turned phone can report its width before its height. */
let settles = 0;
/**
 * The shape that looks best here. A run keeps the one it began with, also when a phone's browser
 * shows or hides its bars, until the page gets wider or narrower.
 */
function shapeFor(fits: Parameters<typeof bestWindow>[1]) {
    const running = phase === 'playing' || phase === 'paused';
    const now = performance.now();
    if (measured !== innerWidth) settles = now + 500;
    measured = innerWidth;
    if (view && (!running || now < settles)) {
        const best = bestWindow(windows, fits, whole && !solid);
        view.widen(best.width, best.ahead);
    }
    return (view?.width ?? width) / height;
}
const screen = createScreen({
    title: game.title,
    cabinet: game.cabinet,
    sticks: thumbs ? 2 : stick || (steer && steer !== 'finger') ? 1 : 0,
    stage,
    shape: windows.length > 1 ? shapeFor : width / height,
    status: find<HTMLElement>('#tally'),
    tools: tools.length > 0 ? find<HTMLElement>('#tools') : undefined,
    keys: keysOf(),
    togglePause: run.togglePause,
    startOver() {
        keepScore();
        // What was won before stays.
        if (place) enterPlace(place.id);
        else beginAgain();
    },
    sounds,
    paused: () => {
        const how = explains();
        return {
            ...how.menu,
            actions: [
                ...(places?.snapshot().won.length
                    ? [{ label: 'Map', press: showMap, small: true }]
                    : choices()),
                ...how.actions,
            ],
        };
    },
});
/** Hands the game from the bot to whoever touched it. */
function takeOver() {
    watching = false;
    autoplay = false;
    bot = undefined;
    document.body.classList.remove('watching');
    beginAgain();
}
if (watching)
    window.addEventListener(
        'pointerdown',
        ({ target }) => {
            if (watching && !isControl(target)) takeOver();
        },
        true,
    );
showStatus();
// Leaving the page pauses, and nobody would press the button for the bot.
document.addEventListener('visibilitychange', () => {
    if (!watching || document.hidden) return;
    if (phase === 'paused') run.togglePause();
    // The next level doesn't start by itself while nobody can see it.
    else if (phase === 'over' && run.snapshot().status === 'won' && levels)
        enterLevel();
});
if (autoplay) beginAgain();
else {
    const record = score === undefined || game.places ? 0 : bestHere().read();
    const there = saved?.read()?.level ?? (game.levels ? 1 : farthest());
    const how = explains();
    const picker =
        game.players || readPlayers().players.length > 1
            ? createPlayerButton(() => location.reload())
            : undefined;
    const content = document.createElement('div');
    content.style.display = 'contents';
    if (how.menu.content) content.append(how.menu.content);
    if (picker) content.append(picker);
    offer({
        title: game.title,
        text: how.menu.text,
        lines: [
            ...(there > 1 ? [['Level', String(there)] as const] : []),
            ...(record ? [['Best', String(record)] as const] : []),
        ],
        content: content.childElementCount ? content : undefined,
        actions: [
            ...(askedLevel > 1
                ? [
                      {
                          label: 'Play',
                          icon: 'play' as const,
                          press: () => beginAgain(),
                      },
                  ]
                : starts()),
            ...how.actions,
        ],
    });
}
