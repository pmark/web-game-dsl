import { interpolate } from '../../src/gamespec/interpolate.js';
import { createScreen } from '../../src/gamespec/screen.js';
import { createSimulation } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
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
let run = startRun(freshProfile);
let sim = createSimulation(encounter(run));
let snapshot = sim.reset();
let target: Point | undefined;
let playing = false;
let paused = false;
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

/** How long this sector's window stays open. */
const windowOf = (now: typeof run) =>
    encounter(now).outcomes.flatMap(({ when }) =>
        when.type === 'tick' ? [when.atLeast] : [],
    )[0] ?? 0;

function showText() {
    element('sector').textContent = `Sector ${
        run.phase === 'second' || run.phase === 'won' ? 2 : 1
    }`;
    element('left').textContent = `${Math.max(
        0,
        windowOf(run) - snapshot.tick,
    )} ticks left`;
    element('cores').textContent = `Cores ${snapshot.counters.cores}/2`;
}

const HOW =
    'Steer the blue ship to both gold cores before the salvage window closes. Drag, or use the arrow keys.';

/** Shows the menu that belongs to the run's phase, if it has one. */
function showMenu() {
    const reserve = run.profile.batteryReserve
        ? 'Reserve cell unlocked: 4 more ticks in every sector of later runs.'
        : undefined;
    if (run.phase === 'first' || run.phase === 'second') {
        screen.changed('playing');
        return;
    }
    screen.changed('over');
    if (run.phase === 'choice')
        screen.show({
            title: 'Sector cleared',
            text: 'Choose one upgrade for the next sector.',
            actions: [
                {
                    label: 'Thrusters: faster steering',
                    press: () => upgrade('thrusters'),
                },
                {
                    label: 'Battery: 6 more ticks',
                    press: () => upgrade('battery'),
                },
            ],
            ends: true,
        });
    else
        screen.show({
            title: run.phase === 'won' ? 'Both cores home!' : 'Window closed',
            note: reserve,
            actions: [{ label: 'Start next run', press: begin }],
            ends: true,
        });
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
    showMenu();
}
function begin() {
    playing = true;
    paused = false;
    run = startRun(run.profile);
    sim = createSimulation(encounter(run));
    snapshot = sim.reset();
    target = undefined;
    render();
    showMenu();
}
function togglePause() {
    if (!playing || (run.phase !== 'first' && run.phase !== 'second')) return;
    paused = !paused;
    screen.changed(paused ? 'paused' : 'playing');
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused) togglePause();
});
function steer(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    target = {
        x: ((event.clientX - rect.left) / rect.width) * 22,
        y: ((event.clientY - rect.top) / rect.height) * 16,
    };
}
// A thumb may rest under the game and not cover it.
document.body.onpointerdown = (event) => {
    if ((event.target as Element).closest('button, [data-menu]')) return;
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
    if (!playing || paused) return;
    if (run.phase !== 'first' && run.phase !== 'second') return;
    const previous = snapshot;
    snapshot = sim.step(target);
    target = undefined;
    run = observe(run, snapshot);
    if (snapshot.status === 'running') glide(previous);
    else {
        render();
        showMenu();
    }
}, TICK_MS);
const screen = createScreen({
    title: 'Core Salvage',
    sticks: 0,
    cabinet: {
        panel: '#3f78a8',
        trim: '#101827',
        marquee: '#d0f3ff',
        buttons: ['#e58a1f', '#77dcff'],
    },
    stage: element('stage'),
    shape: canvas.width / canvas.height,
    status: element('status'),
    togglePause,
    startOver: begin,
    paused: () => ({ text: HOW }),
});
render();
screen.show({
    title: 'Core Salvage',
    text: `${HOW} Win a run to unlock a reserve cell for later ones.`,
    actions: [{ label: 'Start run', press: begin }],
});
