import { game as definition } from '#game-definition';
import {
    type LevelStart,
    createBest,
    createLevels,
} from '../src/gamespec/arcade.js';
import { createBursts } from '../src/gamespec/bursts.js';
import { type Ending, clock, createEnding } from '../src/gamespec/ending.js';
import {
    createPilot,
    createStick,
    createSticks,
} from '../src/gamespec/pilot.js';
import { type Frame, type Phase, play } from '../src/gamespec/play.js';
import { drawRadar } from '../src/gamespec/radar.js';
import { createScanner } from '../src/gamespec/scanner.js';
import type { GameSnapshot, Order } from '../src/gamespec/simulation.js';
import { createSounds } from '../src/gamespec/sound.js';
import { createSparks, forcesOn } from '../src/gamespec/sparks.js';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../src/gamespec/sprites.js';
import { createStartOver } from '../src/gamespec/startOver.js';
import { createTally, readTally } from '../src/gamespec/tally.js';
import { createTrails } from '../src/gamespec/trails.js';
import { createView } from '../src/gamespec/view.js';
import type { GameDefinition, Tool } from './definition.js';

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
const status = find<HTMLOutputElement>('output');
const start = find<HTMLButtonElement>('#start');
const mute = find<HTMLButtonElement>('#mute');
find('h1').textContent = game.title;
find('#instructions').textContent = game.instructions;
document.title = game.title;
if (game.page)
    for (const part of [document.documentElement, document.body])
        part.style.background = game.page;
const { arena } = game.spec;
const { width, height } = game.view ?? arena;
const ticksPerSecond = game.ticksPerSecond ?? 12;
canvas.style.aspectRatio = `${width} / ${height}`;
const stage = find<HTMLElement>('#stage');
if (game.floor) stage.style.background = game.floor;
document.body.style.setProperty('--shape', String(width / height));
const asked = new URLSearchParams(location.search);
/** With `?demo` the bot plays until someone touches the game, and then it is theirs. */
let watching = asked.has('demo') && game.bot !== undefined;
document.body.classList.toggle('watching', watching);
let autoplay = watching || asked.has('autoplay');
const newBot = () => (autoplay ? game.bot?.() : undefined);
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
const sprites = createSprites(
    game.spec,
    game.sprites ?? discs(game.colors),
    () => run.wake(),
);
const sounds = game.sound && createSounds(game.spec, game.sound);

const view = game.view && createView(game.view, arena);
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

/** The kind that a thumb or a `mind` leads. */
const led = game.spec.kinds.find(({ movement }) =>
    movement?.some(({ type }) => type === 'pointer'),
);
// One that finds its own way around walls needs a place to go to.
const routed = led?.movement?.some(
    (rule) => rule.type === 'pointer' && rule.route,
);
const { steer = routed ? 'finger' : 'gradual' } = game;
const steers =
    led !== undefined &&
    steer !== 'finger' &&
    !game.pilot &&
    !game.gun &&
    !game.mind;
const isButton = (target: EventTarget | null) =>
    target instanceof Element && target.closest('button, a') !== null;

/** How far a thumb slides for full speed, as wide as the rings in the page. */
const SLIDE = 64;
/** Thumbs may land anywhere on the page, so that they needn't cover the game. */
const thumbs = game.gun && createSticks(document.body, SLIDE);
const lead = steers
    ? createStick(document.body, {
          slide: SLIDE,
          steady: steer === 'steady',
          // A thumb that only rests there is never quite still.
          slack: steer === 'steady' ? 0.2 : 0.08,
          takes: ({ target }) => !isButton(target),
      })
    : undefined;
const stick = thumbs?.moves ?? lead ?? (game.pilot && createStick(canvas));
const trigger = thumbs?.aims;
/** Whether the whole page is there for thumbs. */
const wide = thumbs !== undefined || steers;
document.body.classList.toggle('twin', thumbs !== undefined);
document.body.classList.toggle('steered', steers);
// While playing, a slide beside the game is a thumb's and never scrolls. Safari
// also has to be told so when the touch starts.
if (wide)
    document.body.addEventListener(
        'touchstart',
        (event) => {
            if (!document.body.classList.contains('playing')) return;
            if (isButton(event.target)) return;
            // The screen at the end may have to scroll on a small phone.
            const { target } = event;
            if (target instanceof Element && target.closest('[data-ending]'))
                return;
            event.preventDefault();
        },
        { passive: false },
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

/** The sticks that can lie outside the canvas. */
const rings = [stick, trigger].map((held) => {
    const ring = document.createElement('div');
    ring.className = 'thumb';
    ring.append(document.createElement('i'));
    if (wide) document.body.append(ring);
    return { held, ring, knob: ring.firstElementChild as HTMLElement };
});
function showThumbs(hidden = false) {
    for (const { held, ring, knob } of rings) {
        const finger = hidden ? undefined : held?.finger();
        ring.style.visibility = finger ? 'visible' : 'hidden';
        if (!finger) continue;
        const { from, to } = finger;
        ring.style.transform = `translate(${from.x}px, ${from.y}px)`;
        knob.style.transform = `translate(${to.x - from.x}px, ${
            to.y - from.y
        }px)`;
    }
}

/** Aims where the second stick points, if it is held. */
function shoot({ entities }: Pick<GameSnapshot, 'entities'>) {
    const aim = trigger?.read();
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
/** Taps this soon after the button changed were meant for what it said before. */
const TOO_SOON_MS = 350;
let changedAt = Number.NEGATIVE_INFINITY;
/** The counter to keep a best of. */
const score = game.levels?.score ?? game.score;
const best = createBest(game.title);
const ending = createEnding(document.body);
const news = find('#news');
const newGame = () =>
    game.levels &&
    createLevels(game.levels, autoplay ? 1 : Date.now() % 1_000_000);
let levels = newGame();
document.body.classList.toggle('arcade', levels !== undefined);
let next: ReturnType<typeof setTimeout> | undefined;

let sceneSpec = game.spec;
let sceneUnit = 0;
/** Draws what stands still, on its own canvas so that no frame has to do it again. */
function paintScene(spec: GameDefinition['spec']) {
    sceneSpec = spec;
    if (!game.scene || !sceneUnit) return;
    const scene = find<HTMLCanvasElement>('#scene');
    scene.width = canvas.width;
    scene.height = Math.round(height * sceneUnit);
    game.scene(required(scene.getContext('2d')), sceneUnit, spec);
}

/** Starts a level and says its number, if there is more than one. */
function begin(made: LevelStart, spec: GameDefinition['spec']) {
    clearTimeout(next);
    bursts?.clear();
    sparks?.clear();
    pilot?.reset();
    view?.reset();
    land = game.land?.of(made);
    sprites.land(land);
    trails?.clear();
    run.start(spec);
    paintScene(spec);
    if (!levels && !game.next) return;
    news.textContent = `Level ${made.level}`;
    next = setTimeout(() => {
        news.textContent = '';
    }, BETWEEN_MS);
}

/** Starts the level that `levels` has reached. */
function enterLevel() {
    if (levels) begin(levels.start(), levels.spec());
}

/** The level of a game without `levels`. */
let level = 1;
/** Starts that level, or another one that `next` made. */
function playLevel(spec: GameDefinition['spec'], number = level) {
    // An opponent remembers from level to level, but not from one try to the next.
    if (number === level) mind = game.mind?.();
    level = number;
    begin({ level, seed: 1, carried: {} }, spec);
}

/** Kept for the whole visit, because a page that may not store anything has only these. */
const bests = new Map<string, ReturnType<typeof createBest>>();
/** The best score or time of the level that is being played. */
function bestHere(timed = false) {
    if (levels) return best;
    const name = [
        game.title,
        ...(level > 1 ? [`level ${level}`] : []),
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
): Pick<Ending, 'lines' | 'note'> {
    const before = kept.read();
    const record = !autoplay && kept.offer(value);
    const lines: [string, string][] = [[label, write(value)]];
    // The first one has nothing to compare with.
    if (before) lines.push(['Best', write(kept.read())]);
    return { lines, note: record && before ? 'Your best yet!' : undefined };
}

/** How a run went: by its score, by the time a win took, or by how close it came. */
function results(end: GameSnapshot): Pick<Ending, 'lines' | 'note'> {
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
    const end = run.snapshot();
    const won = end.status === 'won';
    const rules = sceneSpec;
    const after = won ? game.next?.(level + 1) : undefined;
    const actions = [
        {
            label: won || levels ? 'Play again' : 'Try again',
            press: () => (levels ? beginAgain() : playLevel(rules)),
        },
    ];
    if (after)
        actions.unshift({
            label: 'Next level',
            press: () => playLevel(after, level + 1),
        });
    if (level > 1)
        actions.push({ label: 'Back to level 1', press: beginAgain });
    const clear = game.next ? `Level ${level} clear!` : 'You won!';
    ending.show({
        title: won ? clear : 'Game over',
        ...results(end),
        actions: watching ? [] : actions,
    });
}

/** Goes on to the next level, or ends the game and shows how it went. */
function finishLevel() {
    clearTimeout(next);
    news.textContent = '';
    if (levels?.finish(run.snapshot())) {
        start.textContent = 'Next level';
        news.textContent = 'Level clear!';
        next = setTimeout(() => {
            // With nobody watching, the button starts it once they are back.
            if (!document.hidden) enterLevel();
        }, BETWEEN_MS);
        return;
    }
    showEnding();
}

const tally = game.tally && createTally(find('#tally'), game.spec, game.tally);

const tools = game.tools ?? [];
document.body.classList.toggle('tooled', tools.length > 0);
/** What a tap does now. */
let chosen = tools.find(({ tap }) => tap?.stays);

/** The first thing that can take this tool's command now. */
const takerOf = ({ command }: Tool) =>
    run.snapshot().entities.find(({ id }) => run.can({ command, target: id }));

const buttons = tools.map((tool) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => {
        if (tool.tap) {
            chosen = chosen === tool && !tool.tap.stays ? undefined : tool;
        } else {
            const taker = phase === 'playing' ? takerOf(tool) : undefined;
            if (taker) run.order({ command: tool.command, target: taker.id });
        }
        showTools();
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
    const { tick, counters, state, status: result } = run.snapshot();
    showTools();
    if (tally) {
        tally.show(run.snapshot());
        const words = {
            won: levels ? '' : 'You won!',
            lost: levels ? 'Game over' : 'You lost.',
            running: '',
        };
        status.textContent = phase === 'paused' ? 'Paused' : words[result];
        return;
    }
    const totals = Object.entries(counters).map(
        ([key, value]) => `${key}: ${value}`,
    );
    const now = phase === 'paused' ? phase : result;
    status.textContent = [`Tick ${tick}`, ...totals, state, now]
        .filter(Boolean)
        .join(' · ');
}

/** How fast the pilot's kind goes, where 1 is its top speed. */
let pace = 0;
const scanner =
    game.scanner && game.pilot
        ? createScanner(game.spec, game.pilot.kind, game.scanner)
        : undefined;

/** Arena units from one color of the ground to the next. */
const BAND = 2.2;

/** Moves the view and draws what is behind the game. Returns whether sparks still glow. */
function look(frame: Frame) {
    if (!view || !game.view) return false;
    const { follows } = game.view;
    const { unit, seconds, entities, tick } = frame;
    const followed = entities.find(({ kind }) => kind === follows);
    const target = followed?.at;
    view.move(seconds, target, target && land?.at(target.x));
    context.setTransform(1, 0, 0, 1, 0, 0);
    for (const layer of game.layers ?? []) view.layer(context, layer, unit);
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

const run = play(game.spec, {
    canvas,
    ticksPerSecond,
    view,
    player: steers ? undefined : led?.id,
    stick: steers ? () => stick?.read() : undefined,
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
        pilot?.steer(now, stick?.read(), order);
        shoot(now);
        return mind?.(now, order, run.can);
    },
    resize(unit) {
        sprites.resize(unit * closest);
        sceneUnit = unit;
        paintScene(sceneSpec);
    },
    draw(frame) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        const glows = view && look(frame);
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
        // A pull for a flick isn't the stick's.
        if (wide) showThumbs(frame.flick !== undefined);
        else stick?.draw(context, canvas.width / canvas.clientWidth);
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
        bursts?.ticked(before, after);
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
        // Leaving the page pauses, so the button has to bring the run back.
        phase = now;
        changedAt = performance.now();
        // The screen at the end covers the page, so nothing moves under it.
        document.body.classList.toggle('playing', phase !== 'ready');
        if (phase !== 'over') ending.hide();
        if (phase === 'ready') {
            tally?.clear();
            bot = newBot(); // One that remembers things starts afresh.
        }
        if (phase !== 'playing') {
            stick?.release();
            thumbs?.release();
            showThumbs();
        }
        if (phase === 'paused') start.textContent = 'Resume';
        else if (phase === 'playing') start.textContent = 'Pause';
        else if (phase === 'over') start.textContent = 'Play again';
        if (phase === 'over') finishLevel();
        if (watching) {
            start.textContent = 'Play';
            // A lost level or a finished game would wait for a person.
            if (
                phase === 'over' &&
                (!levels || run.snapshot().status === 'lost')
            )
                setTimeout(() => watching && beginAgain(), AGAIN_MS);
        }
        again.show(
            !watching &&
                (phase === 'playing' ||
                    phase === 'paused' ||
                    (levels !== undefined && run.snapshot().status === 'won')),
        );
        if (phase !== 'ready') showStatus();
    },
});
/** Starts a new game from its beginning. */
function beginAgain() {
    mind = game.mind?.();
    if (game.levels) {
        levels = newGame();
        thumbs?.forget();
        enterLevel();
    } else playLevel(game.spec, 1);
}
const again = createStartOver(find('#again'), () => {
    // A record counts, even when its game is given up.
    if (score !== undefined && !autoplay)
        bestHere().offer(run.snapshot().counters[score]);
    beginAgain();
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
            const button =
                target instanceof Element && target.closest('button');
            // The Start button takes over when it is clicked, and others keep working.
            if (watching && !button) takeOver();
        },
        true,
    );
start.addEventListener('click', () => {
    if (watching) {
        takeOver();
        return;
    }
    if (performance.now() - changedAt < TOO_SOON_MS) return;
    if (phase === 'paused' || phase === 'playing') run.togglePause();
    else if (game.levels) {
        // Between two levels it only skips the wait.
        if (phase === 'over' && run.snapshot().status === 'lost') beginAgain();
        else enterLevel();
    } else playLevel(sceneSpec);
});
if (sounds) {
    const label = () => {
        mute.textContent = `Sound: ${sounds.muted() ? 'off' : 'on'}`;
    };
    mute.hidden = false;
    mute.addEventListener('click', () => {
        sounds.mute(!sounds.muted());
        label();
    });
    label();
}
showStatus();
// Leaving the page pauses, and nobody would press the button for the bot.
document.addEventListener('visibilitychange', () => {
    if (!watching || document.hidden) return;
    if (phase === 'paused') run.togglePause();
    // The next level doesn't start by itself while nobody can see it.
    else if (phase === 'over' && run.snapshot().status === 'won' && levels)
        enterLevel();
});
if (watching) beginAgain();
else if (bot) start.click();
