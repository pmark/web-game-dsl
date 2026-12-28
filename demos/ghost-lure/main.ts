/** Draws snapshots and passes player input to the run controller. Holds no rules. */
import { createScreen } from '../../src/gamespec/screen';
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { touchLikeApp } from '../../src/gamespec/touch';
import {
    ARENA,
    DECOY_RANGE,
    NEEDED,
    QUICK_FEET_SPEED,
    WISP_SPEED,
    YARD_TICKS,
} from './game';
import { type Choice, RunController } from './run';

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
canvas.width = 600;
canvas.height = 600;
const scale = canvas.width / ARENA.width;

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
    // Interpolate only within one yard: not across start, choice, win, loss or restart.
    prev = before && epoch === ctrl.epoch ? before : undefined;
    tickAt = performance.now();
    render();
}, TICK_MS);

function lerp(a: number, b: number, t: number) {
    return a + (b - a) * t;
}

function draw(alpha: number) {
    const snap = ctrl.snapshot;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#10141f';
    g.fillRect(0, 0, canvas.width, canvas.height);
    if (!snap) return;
    for (const e of snap.entities) {
        const old = prev?.entities.find((candidate) => candidate.id === e.id);
        const x = old ? lerp(old.at.x, e.at.x, alpha) : e.at.x;
        const y = old ? lerp(old.at.y, e.at.y, alpha) : e.at.y;
        g.beginPath();
        if (e.kind === 'salt') {
            g.fillStyle = 'rgba(210, 230, 255, 0.22)';
            g.strokeStyle = '#d2e6ff';
            g.lineWidth = 3;
            g.arc(x * scale, y * scale, e.radius * scale, 0, Math.PI * 2);
            g.fill();
            g.stroke();
            continue;
        }
        g.fillStyle =
            e.kind === 'ghost'
                ? '#b9a6ff'
                : e.kind === 'lantern'
                  ? '#ffd166'
                  : '#7ef0ff';
        g.arc(x * scale, y * scale, e.radius * scale, 0, Math.PI * 2);
        g.fill();
    }
}

const HOW =
    'Drag or tap to set where your wisp drifts. Ghosts drift toward it, and touching one ends the run. Lead a ghost into a salt circle to catch it. Each circle works once.';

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

Quick Feet: your wisp moves about ${Math.round(
                (QUICK_FEET_SPEED / WISP_SPEED - 1) * 100,
            )}% faster.

Decoy Lantern: ghosts within ${DECOY_RANGE} units of the lantern go to it before they go for you.`,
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
            text: 'Unlocked: a second salt circle appears in yard two of later runs, until you close the page.',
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
    screen.changed(playing ? 'playing' : 'over');
    showMenu();
}

function frame(now: number) {
    const alpha = prev ? Math.min(1, Math.max(0, (now - tickAt) / TICK_MS)) : 1;
    draw(alpha);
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
    paused: () => ({ text: HOW }),
});
screen.show({
    title: 'Ghost Lure',
    text: `${HOW} Catch ${NEEDED.one} in each of two yards before time runs out.`,
    actions: [{ label: 'Start run', press: begin }],
});
requestAnimationFrame(frame);
