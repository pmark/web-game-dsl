/** Draws snapshots and passes player input to the run controller. Holds no rules. */
import type { GameSnapshot } from '../../src/gamespec/simulation';
import { createStartOver } from '../../src/gamespec/startOver';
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
const status = $('status');
const instructions = $('instructions');
const startButton = $<HTMLButtonElement>('start');
const choices = $('choices');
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
canvas.addEventListener('pointerdown', (e) => {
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
$('quick').addEventListener('click', () => chooseUpgrade('quick'));
$('decoy').addEventListener('click', () => chooseUpgrade('decoy'));
function begin() {
    ctrl.start();
    prev = undefined;
    render();
}
startButton.addEventListener('click', begin);
const again = createStartOver($('again'), begin);

setInterval(() => {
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

function describe(): string {
    const snap = ctrl.snapshot;
    const caught = snap ? snap.counters.caught : 0;
    const tick = snap?.tick ?? 0;
    const left = (ticks: number) => Math.max(0, (ticks - tick) / 12).toFixed(1);
    switch (ctrl.phase) {
        case 'ready':
            return `Press Start. Catch ${NEEDED.one} ghosts in yard one.`;
        case 'yard-one':
            return `Yard one · caught ${caught}/${NEEDED.one} · ${left(
                YARD_TICKS.one,
            )} s left`;
        case 'choice':
            return 'Yard one cleared. Pick one upgrade for yard two.';
        case 'yard-two':
            return `Yard two · ${
                ctrl.upgrade === 'quick' ? 'Quick Feet' : 'Decoy Lantern'
            } · caught ${caught}/${NEEDED.two} · ${left(
                YARD_TICKS.two,
            )} s left`;
        case 'won':
            return 'You won. The second salt circle is unlocked for later runs in this page session.';
        case 'lost':
            return `Lost: ${
                snap && snap.counters.touched > 0
                    ? 'a ghost touched you'
                    : 'time ran out'
            }. Caught ${caught}/${
                ctrl.upgrade === 'none' ? NEEDED.one : NEEDED.two
            }. Start a new run.`;
    }
}

function render() {
    status.textContent = describe();
    const choosing = ctrl.phase === 'choice';
    choices.hidden = !choosing;
    const running =
        choosing || ctrl.phase === 'yard-one' || ctrl.phase === 'yard-two';
    startButton.hidden = running;
    again.show(running);
    startButton.textContent =
        ctrl.phase === 'ready' ? 'Start run' : 'Restart run';
    instructions.textContent =
        'Drag or tap the arena to set where your wisp drifts; it keeps going to the last point. ' +
        'Ghosts always drift toward your wisp. Touching a ghost ends the run. ' +
        'You can pass through salt safely. Lead a ghost into a salt circle to catch it; ' +
        'each circle is used up by one catch. Catch the needed number before time runs out, in both yards.';
    $('quick-text').textContent =
        `Quick Feet: your wisp moves about ${Math.round(
            (QUICK_FEET_SPEED / WISP_SPEED - 1) * 100,
        )}% faster in yard two.`;
    $('decoy-text').textContent =
        `Decoy Lantern: ghosts within ${DECOY_RANGE} units of the lantern go to it before they go for you.`;
    $('unlock').textContent = ctrl.unlocked
        ? 'Unlocked: a second salt circle appears in yard two of later runs.'
        : 'Win once to unlock a second salt circle for later runs (page session only).';
}

function frame(now: number) {
    const alpha = prev ? Math.min(1, Math.max(0, (now - tickAt) / TICK_MS)) : 1;
    draw(alpha);
    requestAnimationFrame(frame);
}
render();
requestAnimationFrame(frame);
