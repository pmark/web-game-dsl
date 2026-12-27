/**
 * Ember Road page. The rules are in `game.ts`. This file shows them, and turns
 * taps on pads and buttons into orders.
 */
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { createScene } from '../tinderbox/scene.js';
import { chooseOrder } from './bot.js';
import {
    ARENA,
    LIVES,
    ROAD,
    TICKS_PER_SECOND,
    type TowerId,
    WAVE_COUNT,
    emberRoad,
    refund,
    startCommand,
    towerIds,
    towerOf,
    towers,
    waveOf,
} from './game.js';
import { extras } from './sprites.js';

const AUTOPLAY_PLAN: readonly TowerId[] = ['oiler', 'torch', 'archer'];

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const floor = find<HTMLCanvasElement>('floor');
const cover = find('cover');
const pauseButton = find<HTMLButtonElement>('pause');
const nextButton = find<HTMLButtonElement>('next');
const sellButton = find<HTMLButtonElement>('sell');
const upgradeButton = find<HTMLButtonElement>('upgrade');
const autoplay = new URLSearchParams(location.search).has('autoplay');

let phase: Phase = 'ready';
/** The ID of the pad or tower that the buttons act on. */
let selected: number | undefined;

type Entity = GameSnapshot['entities'][number];
const isSpot = ({ kind }: Entity) =>
    kind === 'pad' || towerOf(kind) !== undefined;
const spots = () => game.snapshot().entities.filter(isSpot);

const spotNow = () => spots().find(({ id }) => id === selected);

function give(command: string, target = selected) {
    if (target === undefined || phase !== 'playing') return;
    const order: Order = { command, target };
    if (game.can(order)) game.order(order);
}

/** The order that an upgrade or a sale is for the tower on this spot. */
const upgradeCommand = (kind: string) => `upgrade-${kind}`;
const sellCommand = (kind: string) => `sell-${kind}`;

// --------------------------------------------------------------------- text

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}
function enable(button: HTMLButtonElement, on: boolean) {
    if (button.disabled === on) button.disabled = !on;
}

const buildButtons = new Map(
    towerIds.map((id, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        const name = document.createElement('b');
        name.textContent = `${towers[id].name} (${towers[id].price})`;
        button.append(name, towers[id].about);
        button.title = `Key ${index + 1}`;
        button.addEventListener('click', () => give(`build-${id}`));
        find('build').append(button);
        return [id, button] as const;
    }),
);

/** Runs once per tick and after each tap, not in every frame. */
function showText() {
    const now = game.snapshot();
    const { gold, lives } = now.counters;
    const { wave, fighting } = waveOf(now.state);
    put('lives', `♥ ${Math.max(0, lives)} of ${LIVES}`);
    put('gold', `${gold} gold`);
    put('wave', `Wave ${wave} of ${WAVE_COUNT}`);
    const gate = now.entities.find(({ kind }) => kind === 'gate');
    const start = { command: startCommand(wave), target: gate?.id ?? 0 };
    enable(nextButton, phase === 'playing' && game.can(start));
    put('next', fighting ? `Wave ${wave} is coming` : `Start wave ${wave}`);

    const spot = spotNow();
    const tower = spot && towerOf(spot.kind);
    find('build').hidden = tower !== undefined;
    find('manage').hidden = tower === undefined;
    const works = (command: string) =>
        spot !== undefined &&
        phase === 'playing' &&
        game.can({ command, target: spot.id });
    for (const [id, button] of buildButtons)
        enable(button, works(`build-${id}`));
    if (!tower || !spot) {
        put(
            'hint',
            spot
                ? 'Choose a tower to build:'
                : 'Tap a gold pad to build there.',
        );
        return;
    }
    const { id, upgraded } = tower;
    put(
        'hint',
        `${towers[id].name}${upgraded ? ', upgraded' : ''}. ${
            towers[id].about
        }`,
    );
    put(
        'upgrade',
        upgraded ? 'Fully upgraded' : `Upgrade (${towers[id].upgrade})`,
    );
    put('sell', `Sell (+${refund(id, upgraded)})`);
    enable(upgradeButton, !upgraded && works(upgradeCommand(spot.kind)));
    enable(sellButton, works(sellCommand(spot.kind)));
}

function changed(next: Phase) {
    phase = next;
    cover.hidden = next === 'playing' || next === 'paused';
    pauseButton.disabled = !cover.hidden;
    again.show(cover.hidden);
    pauseButton.textContent = next === 'paused' ? 'Resume' : 'Pause';
    if (next === 'ready') {
        put('title', 'Ember Road');
        put(
            'story',
            'Stop ten waves before they reach the gate. No tower can do it alone, so find ones that help each other.',
        );
        put('start', 'Start');
    }
    if (next === 'over') {
        const { status, counters, state } = game.snapshot();
        const won = status === 'won';
        put('title', won ? 'The gate held!' : 'They got through');
        put(
            'story',
            won
                ? `You kept ${counters.lives} of ${LIVES} lives.`
                : `You reached wave ${
                      waveOf(state).wave
                  } of ${WAVE_COUNT}. Try other towers side by side.`,
        );
        put('start', 'Play again');
    }
    showText();
}

// ------------------------------------------------------------------ drawing

/** The road never moves, so it goes on the floor, which is painted once. */
function paintRoad(unit: number) {
    const g = floor.getContext('2d');
    if (!g) return;
    g.setTransform(unit, 0, 0, unit, 0, 0);
    g.lineJoin = 'round';
    g.lineCap = 'round';
    for (const [width, color] of [
        [2.5, '#2b2230'],
        [2.2, '#8a6f55'],
        [1.7, '#977b5f'],
    ] as const) {
        g.beginPath();
        // From beyond the wall, so enemies seem to walk in.
        g.moveTo(ROAD[0].x, -2);
        for (const { x, y } of ROAD) g.lineTo(x, y);
        g.lineWidth = width;
        g.strokeStyle = color;
        g.stroke();
    }
}

function ring({ x, y }: Point, radius: number, unit: number, fill?: string) {
    const g = canvas.getContext('2d');
    if (!g) return;
    g.beginPath();
    g.arc(x * unit, y * unit, radius * unit, 0, Math.PI * 2);
    if (fill) {
        g.fillStyle = fill;
        g.fill();
    }
    g.lineWidth = 0.12 * unit;
    g.strokeStyle = '#fffbe6';
    g.stroke();
}

function draw(frame: Frame) {
    scene.draw(frame);
    const spot = frame.entities.find(({ id }) => id === selected);
    if (!spot) return;
    const tower = towerOf(spot.kind);
    if (tower)
        ring(spot.at, tower.range, frame.unit, 'rgba(255, 251, 230, 0.08)');
    ring(spot.at, spot.radius * 1.25, frame.unit);
}

// ---------------------------------------------------------------------- run

const scene = createScene(canvas, floor, emberRoad, extras);

const game = play(emberRoad, {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    resize(unit) {
        scene.resize(unit);
        paintRoad(unit);
    },
    draw,
    bot: autoplay
        ? (now) => {
              const order = chooseOrder(now, AUTOPLAY_PLAN);
              if (order) game.order(order);
              return undefined;
          }
        : undefined,
    ticked(before, after) {
        scene.ticked(before, after);
        showText();
    },
    changed,
});

function choose(id: number | undefined) {
    selected = id;
    showText();
    game.wake();
}

canvas.addEventListener('pointerdown', (event) => {
    const box = canvas.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * ARENA.width;
    const y = ((event.clientY - box.top) / box.height) * ARENA.height;
    let near: Entity | undefined;
    let least = 1.8; // A finger is bigger than a pad.
    for (const spot of spots()) {
        const gap = Math.hypot(spot.at.x - x, spot.at.y - y);
        if (gap >= least) continue;
        least = gap;
        near = spot;
    }
    choose(near?.id);
});

function sell() {
    const spot = spotNow();
    if (spot && towerOf(spot.kind)) give(sellCommand(spot.kind));
}
function upgrade() {
    const spot = spotNow();
    if (spot && towerOf(spot.kind)?.upgraded === false)
        give(upgradeCommand(spot.kind));
}
function next() {
    const { entities, state } = game.snapshot();
    const gate = entities.find(({ kind }) => kind === 'gate');
    give(startCommand(waveOf(state).wave), gate?.id);
}
function start() {
    scene.begin(emberRoad);
    game.start();
    // The first pad on the middle stretch, so the buttons work at once.
    choose(spots()[2]?.id);
}
/** Moves the choice to the next or previous pad. */
function cycle(by: number) {
    const all = spots();
    const at = all.findIndex(({ id }) => id === selected);
    // With none chosen, start at the first pad, or the last when going back.
    const from = at < 0 && by < 0 ? 0 : at;
    choose(all[(from + by + all.length) % all.length]?.id);
}

nextButton.addEventListener('click', next);
sellButton.addEventListener('click', sell);
upgradeButton.addEventListener('click', upgrade);
pauseButton.addEventListener('click', game.togglePause);
find('start').addEventListener('click', start);
const again = createStartOver(find('buttons'), start);
addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (phase !== 'playing') return;
    const id = towerIds[Number(event.key) - 1];
    if (id) give(`build-${id}`);
    else if (event.key === 'u') upgrade();
    else if (event.key === 's') sell();
    else if (event.key === 'n') next();
    else if (event.key === 'ArrowRight') cycle(1);
    else if (event.key === 'ArrowLeft') cycle(-1);
    else return;
    event.preventDefault();
});

game.load();
if (autoplay) start();
else choose(undefined);
