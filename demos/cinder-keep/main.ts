/**
 * Cinder Keep page. `game.ts` makes each room and `run.ts` links them. This
 * file keeps the run and the save, and draws the room. `hud.tsx` shows the rest.
 */
import { createElement } from 'react';
import { mountOverlay } from '../../src/gamespec/overlay.js';
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import { allPowers } from '../tinderbox/game.js';
import { createScene } from '../tinderbox/scene.js';
import { chooseMove, chooseOrder } from './bot.js';
import { ROOMS, TICKS_PER_SECOND, type Upgrade, keepRoom } from './game.js';
import { Hud, type Run, readyOrder } from './hud.js';
import { ACTIONS, type Action } from './pads.js';
import { newRun, nextRoom, offers, progress, readSave } from './run.js';
import { extras } from './sprites.js';

const SAVE_KEY = 'cinder-keep';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const settings = new URLSearchParams(location.search);
const autoplay = settings.has('autoplay');

/** Storage can be blocked, and the game should still play. */
function stored(): string | null {
    try {
        return localStorage.getItem(SAVE_KEY);
    } catch {
        return null;
    }
}

const freshSeed = () => Math.floor(Math.random() * 1_000_000);
let run: Run = {
    plan: newRun(freshSeed()),
    save: readSave(stored()),
    offers: [],
};
/** What this run can offer. A new unlock joins from the next run. */
let runSave = run.save;

function begin(seed: number) {
    runSave = run.save;
    enterRoom(newRun(seed));
}
const beginNew = () => begin(freshSeed());

function choose(upgrade: Upgrade) {
    enterRoom(nextRoom(run.plan, game.snapshot(), upgrade));
}

function enterRoom(plan: Run['plan']) {
    run = { plan, save: run.save, offers: [] };
    const room = keepRoom(plan);
    scene.begin(room);
    game.start(room);
}

function clearRoom() {
    const { plan } = run;
    const save = progress(run.save, plan.room);
    run = {
        plan,
        save,
        offers: plan.room < ROOMS ? offers(plan, runSave) : [],
        unlocked: save.unlocked.find((id) => !run.save.unlocked.includes(id)),
    };
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
        // The unlock lasts until the page closes.
    }
}

/** Runs before the overlay hears of the change, so it shows the new run. */
function changed(phase: Phase) {
    screen.changed(phase);
    markSpots();
    if (phase !== 'over') return;
    if (game.snapshot().status === 'won') clearRoom();
    if (autoplay)
        setTimeout(() => {
            if (game.phase() !== 'over') return; // Someone chose already.
            const [first] = run.offers;
            if (first) choose(first);
            else beginNew();
        }, 400);
}

function act(action: Action) {
    const order = readyOrder(game, action);
    if (order) game.order(order);
}

/** What each button would act on now, which has a ring. */
let marked = new Map<number, 'change' | 'sell'>();

/** Runs once per tick, because it searches the room for each button. */
function markSpots() {
    marked = new Map();
    // Selling comes last, so a totem to upgrade keeps its solid ring.
    for (const action of ACTIONS) {
        const order = readyOrder(game, action);
        if (order && !marked.has(order.target))
            marked.set(order.target, action === 'sell' ? 'sell' : 'change');
    }
}

const boltLook = () => {
    const { upgrades } = run.plan;
    if (upgrades.includes('ember')) return 'hotBolt';
    return upgrades.includes('frost') ? 'coldBolt' : 'bolt';
};

function draw(frame: Frame) {
    scene.draw(frame, boltLook());
    const g = canvas.getContext('2d');
    if (!g) return;
    g.lineWidth = 0.14 * frame.unit;
    g.strokeStyle = '#fffbe6';
    for (const { id, at, radius } of frame.entities) {
        const mark = marked.get(id);
        if (!mark) continue;
        g.setLineDash(mark === 'sell' ? [0.4 * frame.unit] : []);
        g.beginPath();
        g.arc(
            at.x * frame.unit,
            at.y * frame.unit,
            radius * 1.35 * frame.unit,
            0,
            Math.PI * 2,
        );
        g.stroke();
    }
    g.setLineDash([]);
}

// Every kind that any upgrade adds, because upgrades arrive without a resize.
const scene = createScene(
    canvas,
    find('floor'),
    keepRoom({ ...run.plan, upgrades: allPowers }),
    extras,
);

const game = play(keepRoom(run.plan), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    joystick: 'gradual',
    bot: autoplay
        ? (now) => {
              const order = chooseOrder(now);
              if (order) game.order(order);
              return chooseMove(now);
          }
        : undefined,
    resize: scene.resize,
    draw,
    backdrop:
        settings.get('backdrop') === 'off'
            ? undefined
            : import('./backdrop.js').then(({ openForge }) =>
                  openForge(
                      find<HTMLCanvasElement>('backdrop'),
                      scene.setBare,
                      settings.get('backdrop') === 'force',
                  ),
              ),
    ticked(before, after) {
        scene.ticked(before, after);
        markSpots();
    },
    changed,
});

const { arena } = keepRoom(run.plan);
const screen = createScreen({
    title: 'Cinder Keep',
    cabinet: {
        panel: '#9c4a34',
        trim: '#1b1720',
        marquee: '#ffc873',
        buttons: ['#e5281f', '#ffb648'],
    },
    stage: find('stage'),
    shape: arena.width / arena.height,
    status: find('status'),
    tools: find('tools'),
    togglePause: game.togglePause,
    startOver: beginNew,
    // The menus are in `hud.tsx`, and the 3D scene is already behind everything.
    paused: false,
});
mountOverlay(
    game,
    document.body,
    createElement(Hud, {
        run: () => run,
        actions: { begin, beginNew, choose, act },
    }),
);

// Holding a finger down steers, so it mustn't open a menu.
addEventListener('contextmenu', (event) => {
    if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
});
addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.repeat) return;
    const action = ACTIONS[Number(event.key) - 1];
    if (action) act(action);
});
if (autoplay) begin(run.plan.seed);
