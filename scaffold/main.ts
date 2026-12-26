import { game as definition } from '#game-definition';
import { createBest, createLevels } from '../src/gamespec/arcade';
import { createBursts } from '../src/gamespec/bursts';
import { type Phase, play } from '../src/gamespec/play';
import { createSounds } from '../src/gamespec/sound';
import {
    type SpriteTable,
    createSprites,
    drawAim,
} from '../src/gamespec/sprites';
import { createTally } from '../src/gamespec/tally';
import { createTrails } from '../src/gamespec/trails';
import type { GameDefinition, Tool } from './definition';

const game: GameDefinition = definition;
const TICKS_PER_SECOND = 12;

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
const { width, height } = game.spec.arena;
canvas.style.aspectRatio = `${width} / ${height}`;
const stage = find<HTMLElement>('#stage');
if (game.floor) stage.style.background = game.floor;
document.body.style.setProperty('--shape', String(width / height));
const autoplay = new URLSearchParams(location.search).has('autoplay');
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

const bursts = game.bursts && createBursts(game.spec, game.bursts);

const trails =
    game.trails && createTrails(game.spec, game.trails, TICKS_PER_SECOND);

let phase: Phase = 'ready';

/** How long the last moment of a level stays up before the next one. */
const BETWEEN_MS = 1500;
/** Taps this soon after the button changed were meant for what it said before. */
const TOO_SOON_MS = 350;
let changedAt = Number.NEGATIVE_INFINITY;
const best = createBest(game.title);
const news = find('#news');
const newGame = () =>
    game.levels &&
    createLevels(game.levels, autoplay ? 1 : Date.now() % 1_000_000);
let levels = newGame();
document.body.classList.toggle('arcade', levels !== undefined);
let next: ReturnType<typeof setTimeout> | undefined;

/** Starts the level that `levels` has reached. */
function enterLevel() {
    if (!levels) return;
    clearTimeout(next);
    bursts?.clear();
    trails?.clear();
    run.start(levels.spec());
    news.textContent = `Level ${levels.level()}`;
    next = setTimeout(() => {
        news.textContent = '';
    }, BETWEEN_MS);
}

/** Goes on to the next level, or ends the game and shows how it went. */
function finishLevel() {
    if (!levels || !game.levels) return;
    const end = run.snapshot();
    clearTimeout(next);
    if (levels.finish(end)) {
        start.textContent = 'Next level';
        news.textContent = 'Level clear!';
        next = setTimeout(() => {
            // With nobody watching, the button starts it once they are back.
            if (!document.hidden) enterLevel();
        }, BETWEEN_MS);
        return;
    }
    const score = end.counters[game.levels.score];
    const record = !autoplay && best.offer(score);
    news.textContent = `${score}\n${
        record ? 'Your best yet!' : `Your best is ${best.read()}`
    }`;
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

const run = play(game.spec, {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: game.spec.kinds.find(({ movement }) =>
        movement?.some(({ type }) => type === 'pointer'),
    )?.id,
    flick: game.flick,
    tap: () =>
        chosen?.tap ? { ...chosen.tap, command: chosen.command } : game.tap,
    tapped() {
        if (!chosen?.tap?.stays) chosen = undefined;
        showTools();
    },
    bot: (now) => bot?.(now, run.order, run.can),
    resize(unit) {
        sprites.resize(unit);
        if (!game.scene) return;
        // On its own canvas, so that no frame has to draw it again.
        const scene = find<HTMLCanvasElement>('#scene');
        scene.width = canvas.width;
        scene.height = Math.round(height * unit);
        game.scene(required(scene.getContext('2d')), unit);
    },
    draw(frame) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        const inside = () => {
            trails?.draw(context, frame);
            sprites.draw(context, frame);
            drawAim(context, frame);
            return bursts?.draw(context, frame);
        };
        let busy: boolean | undefined;
        if (!bursts) inside();
        else
            bursts.shake(context, frame, () => {
                busy = inside();
            });
        return busy;
    },
    ticked(before, after) {
        sprites.ticked(before, after);
        sounds?.ticked(before, after);
        bursts?.ticked(before, after);
        trails?.ticked(before, after);
        showStatus();
    },
    changed(now) {
        // Leaving the page pauses, so the button has to bring the run back.
        phase = now;
        changedAt = performance.now();
        document.body.classList.toggle(
            'playing',
            phase === 'playing' ||
                phase === 'paused' ||
                (levels !== undefined && phase === 'over'),
        );
        if (phase === 'ready') {
            tally?.clear();
            bot = newBot(); // One that remembers things starts afresh.
        }
        if (phase === 'paused') start.textContent = 'Resume';
        else if (phase === 'playing')
            start.textContent = levels ? 'Pause' : 'Restart';
        else if (phase === 'over') start.textContent = 'Play again';
        if (phase === 'over') finishLevel();
        if (phase !== 'ready') showStatus();
    },
});
start.addEventListener('click', () => {
    if (levels && performance.now() - changedAt < TOO_SOON_MS) return;
    if (phase === 'paused' || (levels && phase === 'playing'))
        run.togglePause();
    else if (game.levels) {
        // Between two levels it only skips the wait.
        if (phase === 'over' && run.snapshot().status === 'lost')
            levels = newGame();
        enterLevel();
    } else {
        trails?.clear();
        run.start();
    }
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
if (bot) start.click();
