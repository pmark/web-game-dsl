import { interpolate } from '../../src/gamespec/interpolate.js';
import { createSimulation } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { touchLikeApp } from '../../src/gamespec/touch.js';
import {
    choose,
    encounter,
    freshProfile,
    observe,
    startRun,
} from './controller.js';

const TICK_MS = 300;

function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing ${id}`);
    return found as T;
}
const canvas = element<HTMLCanvasElement>('arena');
touchLikeApp(canvas);
const context = canvas.getContext('2d');
if (!context) throw new Error('Canvas unavailable');
const ctx = context;
const status = element('status');
const profileText = element('profile');
const choices = element('choice');
const restart = element<HTMLButtonElement>('restart');
let run = startRun(freshProfile);
let sim = createSimulation(encounter(run));
let snapshot = sim.reset();
let target: Point | undefined;
let playing = false;
let pendingFrame = 0;

function draw(entities: typeof snapshot.entities) {
    ctx.clearRect(0, 0, 440, 320);
    for (const entity of entities) {
        ctx.beginPath();
        ctx.fillStyle = entity.kind === 'player' ? '#77dcff' : '#ffcc52';
        ctx.arc(
            entity.at.x * 20,
            entity.at.y * 20,
            entity.radius * 20,
            0,
            Math.PI * 2,
        );
        ctx.fill();
    }
}

function showText() {
    status.textContent = `${run.phase} · tick ${snapshot.tick} · cores ${
        snapshot.counters.cores
    }/2${run.upgrade ? ` · ${run.upgrade}` : ''}`;
    profileText.textContent = run.profile.batteryReserve
        ? 'Reserve cell unlocked · +4 ticks per encounter in later runs this session.'
        : 'Win a run to unlock the reserve cell (+4 ticks).';
    choices.hidden = run.phase !== 'choice';
    restart.hidden = playing && run.phase !== 'won' && run.phase !== 'lost';
    again.show(restart.hidden);
    restart.textContent = playing ? 'Start next run' : 'Start run';
}

/** Draws the current snapshot as it is, dropping any movement in progress. */
function render() {
    cancelAnimationFrame(pendingFrame);
    draw(snapshot.entities);
    showText();
}

/** Draws every display frame from `previous` to the current snapshot. */
function glide(previous: typeof snapshot) {
    cancelAnimationFrame(pendingFrame);
    const current = snapshot;
    const startedAt = performance.now();
    function frame(now: number) {
        const progress = (now - startedAt) / TICK_MS;
        draw(interpolate(previous, current, progress));
        if (progress < 1) pendingFrame = requestAnimationFrame(frame);
    }
    pendingFrame = requestAnimationFrame(frame);
    showText();
}

function upgrade(value: 'thrusters' | 'battery') {
    if (run.phase !== 'choice') return;
    run = choose(run, value);
    sim = createSimulation(encounter(run));
    snapshot = sim.reset();
    target = undefined;
    render();
}
element('thrusters').onclick = () => upgrade('thrusters');
element('battery').onclick = () => upgrade('battery');
function begin() {
    playing = true;
    run = startRun(run.profile);
    sim = createSimulation(encounter(run));
    snapshot = sim.reset();
    target = undefined;
    render();
}
restart.onclick = begin;
const again = createStartOver(element('again'), begin);
function steer(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    target = {
        x: ((event.clientX - rect.left) / rect.width) * 22,
        y: ((event.clientY - rect.top) / rect.height) * 16,
    };
}
canvas.onpointerdown = (event) => {
    canvas.setPointerCapture(event.pointerId);
    steer(event);
};
canvas.onpointermove = (event) => {
    if (event.buttons) steer(event);
};
window.addEventListener('keydown', (event) => {
    const delta: Record<string, Point> = {
        ArrowLeft: { x: -3, y: 0 },
        ArrowRight: { x: 3, y: 0 },
        ArrowUp: { x: 0, y: -3 },
        ArrowDown: { x: 0, y: 3 },
    };
    const d = delta[event.key];
    const player = snapshot.entities.find((entity) => entity.kind === 'player');
    if (!d || !player) return;
    event.preventDefault();
    target = { x: player.at.x + d.x, y: player.at.y + d.y };
});
setInterval(() => {
    if (!playing || (run.phase !== 'first' && run.phase !== 'second')) return;
    const previous = snapshot;
    snapshot = sim.step(target);
    target = undefined;
    run = observe(run, snapshot);
    if (snapshot.status === 'running') glide(previous);
    else render();
}, TICK_MS);
render();
