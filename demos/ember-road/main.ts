/**
 * Ember Road page. The rules are in `game.ts`. This file shows them, and turns
 * taps on pads and buttons into orders.
 */
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { GameSnapshot, Order } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createScene } from '../tinderbox/scene.js';
import { chooseOrder } from './bot.js';
import {
    ARENA,
    LIVES,
    PADS,
    ROAD,
    TICKS_PER_SECOND,
    type TowerId,
    UPGRADES,
    WAVE_COUNT,
    emberRoad,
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
const nextButton = find<HTMLButtonElement>('next');
const sellButton = find<HTMLButtonElement>('sell');
const swapButton = find<HTMLButtonElement>('swap');
const upgradeButton = find<HTMLButtonElement>('upgrade');
const autoplay = new URLSearchParams(location.search).has('autoplay');

let phase: Phase = 'ready';
/** The ID of the pad or tower that the buttons act on. */
let selected: number | undefined;
/** While choosing what the selected tower trades places with, and what the keyboard is on. */
let swapping: { partner?: number } | undefined;

type Entity = GameSnapshot['entities'][number];
const isSpot = ({ kind }: Entity) =>
    kind === 'pad' || towerOf(kind) !== undefined;
/** Along the road, because towers that swapped are no longer in that order. */
const spots = () =>
    game
        .snapshot()
        .entities.filter(isSpot)
        .sort((a, b) => padOf(a) - padOf(b));
const padOf = ({ at }: Entity) =>
    PADS.findIndex(({ x, y }) => Math.hypot(x - at.x, y - at.y) < 0.1);

const spotNow = () => spots().find(({ id }) => id === selected);

function give(command: string, target = selected, other?: number) {
    if (target === undefined || phase !== 'playing') return;
    const order: Order = {
        command,
        target,
        ...(other !== undefined && { with: other }),
    };
    if (game.can(order)) game.order(order);
}

/** The towers that the selected one could trade places with now. */
const partners = () =>
    spots().filter(
        ({ id }) =>
            selected !== undefined &&
            game.can({ command: 'swap', target: selected, with: id }),
    );

/** The order that an upgrade or a sale is for the tower on this spot. */
const upgradeCommand = (kind: string) => `upgrade-${kind}`;
const sellCommand = (kind: string) => `sell-${kind}`;

// --------------------------------------------------------------------- text

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}
/** A button's name, and what it costs or does under it. */
function label(id: string, name: string, about: string) {
    if (find(id).textContent === name + about) return;
    const small = document.createElement('small');
    small.textContent = about;
    find(id).replaceChildren(name, small);
}
function enable(button: HTMLButtonElement, on: boolean) {
    if (button.disabled === on) button.disabled = !on;
}

const buildButtons = new Map(
    towerIds.map((id, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        const price = document.createElement('small');
        price.textContent = `${towers[id].price} gold`;
        button.append(towers[id].name, price);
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
    label('next', `Wave ${wave}`, fighting ? 'coming' : 'start');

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
                ? 'Choose a tower for the ringed pad, or tap another.'
                : 'Tap a gold pad to build there.',
        );
        return;
    }
    const { id, level, next: upgrade, refund } = tower;
    const { name } = towers[id];
    const canSwap = phase === 'playing' && partners().length > 0;
    if (swapping && !canSwap) swapping = undefined;
    put(
        'hint',
        swapping
            ? `Tap a ringed tower to trade places with this ${name}.`
            : upgrade
              ? `${name}, ${level} of ${UPGRADES} upgrades. Next: ${upgrade.name}. ${upgrade.about}`
              : `${name}, all ${UPGRADES} upgrades. ${towers[id].about}`,
    );
    label('upgrade', 'Upgrade', upgrade ? `${upgrade.price} gold` : 'done');
    label('swap', swapping ? 'Cancel' : 'Swap', swapping ? 'swap' : 'free');
    label('sell', 'Sell', `+${refund} gold`);
    enable(upgradeButton, !!upgrade && works(upgradeCommand(spot.kind)));
    enable(swapButton, canSwap);
    enable(sellButton, works(sellCommand(spot.kind)));
}

/** What each tower does, and what is worth knowing. */
function handbook() {
    const list = document.createElement('ul');
    list.className = 'towers';
    const add = (name: string, about: string) => {
        const item = document.createElement('li');
        const bold = document.createElement('b');
        bold.textContent = name;
        item.append(bold, ` ${about}`);
        list.append(item);
    };
    for (const id of towerIds) add(towers[id].name, towers[id].about);
    add(
        'Beetles',
        'and the king have shells that blunt arrows and don’t burn. Oil gets under a shell.',
    );
    add('Moths', 'fly to a fire nearby. Frost puts fires out.');
    add(
        'Upgrades',
        'come in threes. The last two change what a tower’s shots do.',
    );
    add('Swap', 'trades two towers’ places, even during a wave.');
    add('Slimes', 'split in two, and both halves walk on.');
    return list;
}

function changed(next: Phase) {
    phase = next;
    screen.changed(next);
    if (next === 'over') {
        const { status, counters, state } = game.snapshot();
        const won = status === 'won';
        screen.show({
            title: won ? 'The gate held!' : 'They got through',
            text: won
                ? `You kept ${counters.lives} of ${LIVES} lives.`
                : `You reached wave ${
                      waveOf(state).wave
                  } of ${WAVE_COUNT}. Try other towers side by side.`,
            actions: [{ label: 'Play again', press: start }],
            ends: true,
        });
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
    const others = new Set(swapping && partners().map(({ id }) => id));
    const tower = towerOf(spot.kind);
    if (tower)
        ring(spot.at, tower.range, frame.unit, 'rgba(255, 251, 230, 0.08)');
    ring(spot.at, spot.radius * 1.25, frame.unit);
    if (!swapping) return;
    for (const { id, at, radius } of frame.entities)
        if (others.has(id))
            ring(
                at,
                radius * 1.25,
                frame.unit,
                `rgba(255, 182, 72, ${id === swapping.partner ? 0.7 : 0.35})`,
            );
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
    // While swapping, a tap names the other tower. Any other tap calls it off.
    if (swapping && partners().some((other) => other.id === id))
        give('swap', selected, id);
    else selected = id;
    swapping = undefined;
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
    if (spot && towerOf(spot.kind)?.next) give(upgradeCommand(spot.kind));
}
/** Starts choosing a tower to trade places with, or stops. */
function swap() {
    if (phase !== 'playing') return;
    swapping = !swapping && partners().length > 0 ? {} : undefined;
    showText();
    game.wake();
}
function next() {
    const { entities, state } = game.snapshot();
    const gate = entities.find(({ kind }) => kind === 'gate');
    give(startCommand(waveOf(state).wave), gate?.id);
}
function start() {
    swapping = undefined;
    scene.begin(emberRoad);
    game.start();
    // The first pad on the middle stretch, so the buttons work at once.
    choose(spots()[2]?.id);
}
/** Moves the choice to the next or previous pad, or tower to swap with. */
function cycle(by: number) {
    const all = swapping ? partners() : spots();
    const now = swapping ? swapping.partner : selected;
    const at = all.findIndex(({ id }) => id === now);
    // With none chosen, start at the first, or the last when going back.
    const from = at < 0 && by < 0 ? 0 : at;
    const id = all[(from + by + all.length) % all.length]?.id;
    if (!swapping) return choose(id);
    swapping = { partner: id };
    game.wake();
}

nextButton.addEventListener('click', next);
sellButton.addEventListener('click', sell);
upgradeButton.addEventListener('click', upgrade);
swapButton.addEventListener('click', swap);
addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (phase !== 'playing') return;
    const id = towerIds[Number(event.key) - 1];
    if (id) give(`build-${id}`);
    else if (event.key === 'u') upgrade();
    else if (event.key === 's') sell();
    else if (event.key === 'w') swap();
    else if (event.key === 'Enter' && swapping?.partner !== undefined)
        choose(swapping.partner);
    else if (event.key === 'n') next();
    else if (event.key === 'ArrowRight') cycle(1);
    else if (event.key === 'ArrowLeft') cycle(-1);
    else return;
    event.preventDefault();
});

const screen = createScreen({
    title: 'Ember Road',
    cabinet: {
        panel: '#b5532e',
        trim: '#1b1720',
        marquee: '#ffd08a',
        buttons: ['#e5281f', '#ffb648'],
    },
    sticks: 0,
    stage: find('stage'),
    shape: ARENA.width / ARENA.height,
    status: find('status'),
    tools: find('tools'),
    togglePause: game.togglePause,
    startOver: start,
    paused: () => ({ content: handbook() }),
});
game.load();
if (autoplay) start();
else {
    choose(undefined);
    screen.show({
        title: 'Ember Road',
        text: 'Stop ten waves before they reach the gate. No tower can do it alone, so find ones that help each other.',
        actions: [{ label: 'Start', press: start }],
    });
}
