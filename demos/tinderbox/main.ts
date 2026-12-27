/**
 * Tinderbox page. It draws GameSpec snapshots and passes on pointer input.
 * Every rule lives in `game.ts`, which steps at a fixed 12 ticks per second.
 */
import { type Phase, play } from '../../src/gamespec/play.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { createSounds } from '../../src/gamespec/sound.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { describeChanges } from '../../src/gamespec/trace.js';
import { chooseTarget } from './bot.js';
import { discoveries } from './discoveries.js';
import {
    GOAL,
    type Power,
    TICKS_PER_SECOND,
    TIME_LIMIT,
    allPowers,
    powers,
    room,
} from './game.js';
import { createScene } from './scene.js';
import { sound } from './sounds.js';

const LOG_LINES = 60;

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const cover = find('cover');
const pauseButton = find<HTMLButtonElement>('pause');
const stepButton = find<HTMLButtonElement>('step');

const autoplay = new URLSearchParams(location.search).has('autoplay');

const STARTERS: readonly Power[] = ['oil', 'fox', 'fireball'];
const boxes = new Map<Power, HTMLInputElement>();
for (const power of allPowers) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = STARTERS.includes(power);
    const text = document.createElement('span');
    const title = document.createElement('b');
    title.textContent = powers[power].name;
    text.append(title, powers[power].about);
    label.append(box, text);
    find('powers').append(label);
    boxes.set(power, box);
}
const chosen = () => allPowers.filter((power) => boxes.get(power)?.checked);

let active = chosen();
let spec = room(active);
let lines: string[] = [];

/** Shots look like the last power that changed them. */
const boltLook = () =>
    active.includes('ember')
        ? 'hotBolt'
        : active.includes('frost')
          ? 'coldBolt'
          : 'bolt';

// ---------------------------------------------------------------------- text

const seen = new Set<string>();
const rows = new Map<string, HTMLLIElement>();
for (const { id, label, why } of discoveries) {
    const row = document.createElement('li');
    const reason = document.createElement('small');
    reason.textContent = why;
    row.append(label, reason);
    rows.set(id, row);
    find('discoveries').append(row);
}

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}

/** Runs once per tick: changing text would waste time in every frame. */
function showText(current: GameSnapshot) {
    const hero = current.entities.find(({ kind }) => kind === 'hero');
    const full = spec.kinds.find(({ id }) => id === 'hero')?.health ?? 0;
    const health = Math.max(0, hero?.health ?? 0);
    const left = Math.ceil((TIME_LIMIT - current.tick) / TICKS_PER_SECOND);
    put('health', '♥'.repeat(health) + '♡'.repeat(full - health));
    find('health').setAttribute('aria-label', `Health ${health} of ${full}`);
    put('score', `Defeated ${current.counters.defeated} of ${GOAL}`);
    put(
        'clock',
        `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
    );
    put('log', lines.join('\n'));
    put('count', `Combinations found: ${seen.size} of ${discoveries.length}`);
    for (const id of seen) rows.get(id)?.classList.add('seen');
}

function showCover(phase: Phase) {
    cover.hidden = phase === 'playing' || phase === 'paused';
    pauseButton.disabled = !cover.hidden;
    pauseButton.textContent = phase === 'paused' ? 'Resume' : 'Pause';
    stepButton.disabled = phase !== 'paused';
    again.show(cover.hidden);
    if (cover.hidden) return;
    const { status, counters, tick } = game.snapshot();
    const seconds = Math.round(tick / TICKS_PER_SECOND);
    if (phase === 'ready') {
        put('title', 'Tinderbox');
        put(
            'story',
            'Drag to move. You shoot by yourself. Grab power-ups before enemies do.',
        );
        put('start', 'Start');
        return;
    }
    put('title', status === 'won' ? 'Room cleared!' : 'Burnt out');
    put(
        'story',
        status === 'won'
            ? `It took ${seconds} seconds. Can other powers do better?`
            : `You defeated ${counters.defeated} of ${GOAL} in ${seconds} seconds. Try other powers.`,
    );
    put('start', 'Play again');
}

// ----------------------------------------------------------------------- run

// Every power's kinds, because the choice can change between runs.
const sounds = createSounds(room(allPowers), sound);

function ticked(before: GameSnapshot, after: GameSnapshot) {
    sounds.ticked(before, after);
    const changes = describeChanges(before, after);
    if (changes.length > 0)
        lines = [`${after.tick}: ${changes.join(', ')}`, ...lines].slice(
            0,
            LOG_LINES,
        );
    for (const { id, seen: found } of discoveries)
        if (!seen.has(id) && found(before, after)) seen.add(id);
    scene.ticked(before, after);
    showText(after);
}

// Every power's kinds, because the choice can change without a resize.
const scene = createScene(canvas, find('floor'), room(allPowers));

const game = play(spec, {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'hero',
    bot: autoplay ? chooseTarget : undefined,
    resize: scene.resize,
    draw: (frame) => scene.draw(frame, boltLook()),
    ticked,
    changed: showCover,
});

/** Puts the chosen powers in the room, and clears what the last run left. */
function load() {
    active = chosen();
    spec = room(active);
    lines = [];
    scene.begin(spec);
    game.load(spec);
    showText(game.snapshot());
}

function start() {
    load();
    game.start();
}

function showMute() {
    put('mute', sounds.muted() ? 'Sound: off' : 'Sound: on');
}
find('mute').addEventListener('click', () => {
    sounds.mute(!sounds.muted());
    showMute();
});
showMute();

find('start').addEventListener('click', start);
const again = createStartOver(find('buttons'), start);
find('change').addEventListener('click', load);
pauseButton.addEventListener('click', game.togglePause);
stepButton.addEventListener('click', game.stepOnce);

load();
if (autoplay) start();
