/**
 * Tinderbox page. It draws GameSpec snapshots and passes on pointer input.
 * Every rule lives in `game.ts`, which steps at a fixed 12 ticks per second.
 */
import { type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { createSounds } from '../../src/gamespec/sound.js';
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

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');

const autoplay = new URLSearchParams(location.search).has('autoplay');

const STARTERS: readonly Power[] = ['oil', 'fox', 'fireball'];
/** What to choose before a run. It goes in the menus. */
const choice = document.createElement('fieldset');
choice.id = 'powers';
const legend = document.createElement('legend');
legend.textContent = 'Powers';
choice.append(legend);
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
    choice.append(label);
    boxes.set(power, box);
}
const chosen = () => allPowers.filter((power) => boxes.get(power)?.checked);

let active = chosen();
let spec = room(active);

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
const found = document.createElement('ul');
found.id = 'discoveries';
for (const { id, label, why } of discoveries) {
    const row = document.createElement('li');
    const reason = document.createElement('small');
    reason.textContent = why;
    row.append(label, reason);
    rows.set(id, row);
    found.append(row);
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
    for (const id of seen) rows.get(id)?.classList.add('seen');
}

/** The menu before a run, where its powers are chosen. */
function showStart() {
    load();
    screen.show({
        title: 'Tinderbox',
        text: 'Slide your thumb to move. You shoot by yourself. Grab power-ups before enemies do.',
        content: choice,
        actions: [{ label: 'Start', press: start }],
    });
}

const tally = () => `Combos ${seen.size}/${discoveries.length}`;

function showFound() {
    screen.show({
        title: tally(),
        content: found,
        actions: [{ label: 'Back', press: () => screen.changed('paused') }],
    });
}

function changed(phase: Phase) {
    screen.changed(phase);
    if (phase !== 'over') return;
    const { status, counters, tick } = game.snapshot();
    const seconds = Math.round(tick / TICKS_PER_SECOND);
    const won = status === 'won';
    screen.show({
        title: won ? 'Room cleared!' : 'Burnt out',
        text: won
            ? `It took ${seconds} seconds. Can other powers do better?`
            : `You defeated ${counters.defeated} of ${GOAL} in ${seconds} seconds. Try other powers.`,
        content: choice,
        actions: [{ label: 'Play again', press: start }],
        ends: true,
    });
}

// ----------------------------------------------------------------------- run

// Every power's kinds, because the choice can change between runs.
const sounds = createSounds(room(allPowers), sound);

function ticked(before: GameSnapshot, after: GameSnapshot) {
    sounds.ticked(before, after);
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
    joystick: 'gradual',
    teaches: () => !autoplay,
    bot: autoplay ? chooseTarget : undefined,
    resize: scene.resize,
    draw: (frame) => scene.draw(frame, boltLook()),
    ticked,
    changed,
});

/** Puts the chosen powers in the room, and clears what the last run left. */
function load() {
    active = chosen();
    spec = room(active);
    scene.begin(spec);
    game.load(spec);
    showText(game.snapshot());
}

function start() {
    load();
    game.start();
}

const screen = createScreen({
    title: 'Tinderbox',
    cabinet: {
        panel: '#a8472e',
        trim: '#1b1720',
        marquee: '#ffcf70',
        buttons: ['#e5281f', '#ffb648'],
    },
    stage: find('stage'),
    shape: spec.arena.width / spec.arena.height,
    status: find('status'),
    togglePause: game.togglePause,
    startOver: start,
    sounds,
    paused: () => ({
        actions: [
            { label: tally(), press: showFound },
            { label: 'Change powers', press: showStart, small: true },
        ],
    }),
});

if (autoplay) start();
else showStart();
