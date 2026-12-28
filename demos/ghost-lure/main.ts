/** Draws snapshots and passes player input to the run controller. Holds no rules. */
import { createScreen } from '../../src/gamespec/screen';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { touchLikeApp } from '../../src/gamespec/touch';
import { DOTS } from './art';
import {
    ARENA,
    DECOY_RANGE,
    KID_SPEED,
    NEEDED,
    QUICK_FEET_SPEED,
    YARD_TICKS,
} from './game';
import { showHow } from './how';
import { type Choice, RunController } from './run';
import { createScene } from './scene';

const TICK_MS = 1000 / 12;
const $ = <T extends HTMLElement>(id: string) => {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing #${id}`);
    return el as T;
};
const canvas = $<HTMLCanvasElement>('arena');
touchLikeApp(canvas);
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('No 2D canvas context');
const g: CanvasRenderingContext2D = ctx;
const words = $('words');
const ctrl = new RunController();
const ground = $<HTMLCanvasElement>('ground');
for (const layer of [canvas, ground]) {
    layer.width = ARENA.width * DOTS;
    layer.height = ARENA.height * DOTS;
}
const scene = createScene(g, ground);

let prev: GameSnapshot | undefined;
let tickAt = performance.now();

function place(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    ctrl.steer({
        x: ((event.clientX - rect.left) / rect.width) * ARENA.width,
        y: ((event.clientY - rect.top) / rect.height) * ARENA.height,
    });
}
// A thumb may rest under the yard and not cover it.
document.body.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('button, [data-menu]')) return;
    canvas.setPointerCapture(e.pointerId);
    place(e);
});
canvas.addEventListener('pointermove', (e) => {
    if (e.buttons) place(e);
});

function chooseUpgrade(choice: Choice) {
    ctrl.choose(choice);
    prev = undefined;
    render();
}
function begin() {
    ctrl.start();
    prev = undefined;
    paused = false;
    render();
}
let paused = false;
function togglePause() {
    if (ctrl.phase !== 'yard-one' && ctrl.phase !== 'yard-two') return;
    paused = !paused;
    // Nothing moves until the next tick.
    prev = undefined;
    screen.changed(paused ? 'paused' : 'playing');
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused) togglePause();
});

setInterval(() => {
    if (paused) return;
    const before = ctrl.snapshot;
    const epoch = ctrl.epoch;
    ctrl.tick();
    if (ctrl.snapshot && ctrl.snapshot !== before) scene.ticked(ctrl);
    // Interpolate only within one yard: not across start, choice, win, loss or restart.
    prev = before && epoch === ctrl.epoch ? before : undefined;
    tickAt = performance.now();
    render();
}, TICK_MS);

const HOW =
    "Drag or tap to walk. Ghosts love your lantern and follow it. Lead them over a trap, and don't let one touch you.";

function describe(): string {
    const snap = ctrl.snapshot;
    if (!snap) return '';
    const yard = ctrl.upgrade === 'none' ? 'one' : 'two';
    const left = Math.max(0, (YARD_TICKS[yard] - snap.tick) / 12).toFixed(1);
    return `Yard ${yard} · caught ${snap.counters.caught}/${NEEDED[yard]} · ${left} s left`;
}

/** The menu that belongs to the phase, if it has one. */
function showMenu() {
    if (ctrl.phase === 'choice')
        screen.show({
            title: 'Yard one cleared',
            text: `Pick one upgrade for yard two.

Quick Feet: running shoes that make you about ${Math.round(
                (QUICK_FEET_SPEED / KID_SPEED - 1) * 100,
            )}% faster.

Decoy Lantern: ghosts within ${DECOY_RANGE} steps of it go there before they go for you.`,
            actions: [
                {
                    label: 'Take Quick Feet',
                    press: () => chooseUpgrade('quick'),
                },
                {
                    label: 'Take Decoy Lantern',
                    press: () => chooseUpgrade('decoy'),
                },
            ],
            ends: true,
        });
    else if (ctrl.phase === 'won')
        screen.show({
            title: 'You won!',
            text: 'Unlocked: one more ghost trap in yard two of later runs, until you close the page.',
            actions: [{ label: 'Play again', press: begin }],
            ends: true,
        });
    else if (ctrl.phase === 'lost')
        screen.show({
            title: ctrl.snapshot?.counters.touched
                ? 'A ghost touched you'
                : 'Time ran out',
            text: describe().split(' · ').slice(0, 2).join(', '),
            actions: [{ label: 'Try again', press: begin }],
            ends: true,
        });
}

let shown = ctrl.epoch;
/** Set while the last catch or the fright plays out before a menu covers it. */
let finale = false;
function render() {
    words.replaceChildren(
        ...describe()
            .split(' · ')
            .map((part) => {
                const word = document.createElement('span');
                word.textContent = part;
                return word;
            }),
    );
    if (shown === ctrl.epoch) return;
    shown = ctrl.epoch;
    const playing = ctrl.phase === 'yard-one' || ctrl.phase === 'yard-two';
    if (playing) {
        scene.begin();
        screen.changed('playing');
    }
    finale = !playing;
}

function frame(now: number) {
    const alpha = prev ? Math.min(1, Math.max(0, (now - tickAt) / TICK_MS)) : 1;
    // Everything stands still behind the Pause menu.
    if (!paused) scene.draw(ctrl, prev, alpha, now);
    else scene.wait(now);
    if (finale && scene.settled()) {
        finale = false;
        screen.changed('over');
        showMenu();
    }
    requestAnimationFrame(frame);
}
const screen = createScreen({
    title: 'Ghost Lure',
    sticks: 0,
    cabinet: {
        panel: '#6f5fc0',
        trim: '#0f0d1e',
        marquee: '#e4dcff',
        buttons: ['#c23f8a', '#b9a6ff'],
    },
    stage: $('stage'),
    shape: ARENA.width / ARENA.height,
    status: $('status'),
    togglePause,
    startOver: begin,
    paused: () => ({ text: HOW, content: showHow() }),
});
screen.show({
    title: 'Ghost Lure',
    text: `${HOW} Catch ${NEEDED.one} in each yard before time runs out.`,
    content: showHow(),
    actions: [{ label: 'Start run', press: begin }],
});
requestAnimationFrame(frame);
