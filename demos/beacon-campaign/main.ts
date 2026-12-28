import { interpolate } from '../../src/gamespec/interpolate.js';
import type { MenuAction } from '../../src/gamespec/menu.js';
import { createScreen } from '../../src/gamespec/screen.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { touchLikeApp } from '../../src/gamespec/touch.js';
import { createWorldMap } from '../../src/gamespec/worldMap.js';
import { encounter, sites, tickRate, world } from './campaign.js';

function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing ${id}`);
    return found as T;
}

const campaign = createWorldMap(world);
/** The way to the outer light. It goes in the menu between battles. */
const ports = document.createElement('ol');
ports.id = 'ports';
const arena = element<HTMLCanvasElement>('arena');
const context = arena.getContext('2d');
if (!context) throw new Error('Canvas unavailable');
const ctx = context;
const tickTime = 1_000 / tickRate;
const colors: Record<string, string> = {
    gate: '#65d5bb',
    beacon: '#7af3e0',
    drifter: '#f89079',
    pulse: '#f8ebaa',
};
let sim: ReturnType<typeof createSimulation> | null = null;
let destination: Point | undefined;
let seconds = 0;
/** The tick before the current one, to glide from. */
let previous: GameSnapshot | null = null;
let last = 0;
let elapsed = 0;
let request = 0;

/** Shows the places to defend. `ended` is for right after a battle. */
function showMap(title: string, text: string, ended = false) {
    const { available, cleared, complete } = campaign.snapshot();
    ports.replaceChildren(
        ...sites.map((site) => {
            const item = document.createElement('li');
            const button = document.createElement('button');
            const title = document.createElement('strong');
            const summary = document.createElement('span');
            const state = document.createElement('small');
            title.textContent = site.name;
            summary.textContent = site.description;
            const clearedHere = cleared.includes(site.id);
            const availableHere = available.includes(site.id);
            state.textContent = clearedHere
                ? 'Defended'
                : availableHere
                  ? 'Ready'
                  : 'Locked';
            button.type = 'button';
            button.disabled = !availableHere;
            item.dataset.state = state.textContent;
            button.append(title, summary, state);
            button.addEventListener('click', () => start(site));
            item.append(button);
            return item;
        }),
    );
    const next = sites.find(
        ({ id }) => available.includes(id) && !cleared.includes(id),
    );
    const actions: MenuAction[] = [];
    if (next)
        actions.push({
            label: `Defend ${next.name}`,
            press: () => start(next),
        });
    if (complete) actions.push({ label: 'New campaign', press: restart });
    else if (cleared.length > 0) {
        let sure = false;
        actions.push({
            // It gives up every place defended so far, so one tap isn't enough.
            label: () => (sure ? 'Tap again to start over' : 'Start over'),
            press() {
                if (sure) restart();
                sure = true;
            },
            stays: true,
            small: true,
        });
    }
    screen.show({ title, text, content: ports, actions, ends: ended });
}

let here: (typeof sites)[number] = sites[0];
function start(site: (typeof sites)[number]) {
    if (!campaign.enter(site.id)) return;
    screen.hide();
    defend(site);
}

/** Starts the defense of a place, or starts it over. */
function defend(site: (typeof sites)[number]) {
    here = site;
    paused = false;
    screen.changed('playing');
    element('location').textContent = site.name;
    seconds = site.seconds;
    sim = createSimulation(encounter(site));
    last = performance.now();
    elapsed = 0;
    previous = null;
    destination = undefined;
    draw(sim.snapshot());
    cancelAnimationFrame(request);
    request = requestAnimationFrame(frame);
}

function put(id: string, text: string) {
    const part = element(id);
    if (part.textContent !== text) part.textContent = text;
}

let paused = false;
function togglePause() {
    if (!sim) return;
    paused = !paused;
    screen.changed(paused ? 'paused' : 'playing');
    cancelAnimationFrame(request);
    if (paused) return;
    last = performance.now();
    request = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', () => {
    if (document.hidden && !paused) togglePause();
});

function draw(snapshot: GameSnapshot) {
    ctx.clearRect(0, 0, arena.width, arena.height);
    for (const { kind, radius, at } of snapshot.entities) {
        if (kind === 'beacon') {
            ctx.beginPath();
            ctx.arc(at.x, at.y, 108, 0, Math.PI * 2);
            ctx.strokeStyle = '#7af3e044';
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = colors[kind] ?? '#fff';
        ctx.fill();
        if (kind === 'gate' || kind === 'beacon') {
            ctx.beginPath();
            ctx.arc(at.x, at.y, radius * 0.57, 0, Math.PI * 2);
            ctx.strokeStyle = '#174041';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.lineWidth = 1;
        }
    }
    const time = Math.max(0, seconds - Math.floor(snapshot.tick / tickRate));
    const { charge, deflected } = snapshot.counters;
    put('gate', `Gate ${charge}/3`);
    put('deflected', `Deflected ${deflected}`);
    put('time', `${time} s`);
}

function frame(now: number) {
    if (!sim) return;
    elapsed += Math.max(0, Math.min(100, now - last));
    last = now;
    let state = sim.snapshot();
    while (elapsed >= tickTime && state.status === 'running') {
        previous = state;
        state = sim.step(destination);
        destination = undefined;
        elapsed -= tickTime;
    }
    draw(
        previous && state.status === 'running'
            ? {
                  ...state,
                  entities: interpolate(previous, state, elapsed / tickTime),
              }
            : state,
    );
    if (state.status === 'running') {
        request = requestAnimationFrame(frame);
        return;
    }
    sim = null;
    campaign.finish(state.status);
    screen.changed('over');
    const won = state.status === 'won';
    if (campaign.snapshot().complete)
        showMap('The Outer Light is shining', 'Campaign complete.', true);
    else if (won)
        showMap(`${here.name} held`, 'Choose the next defense.', true);
    else
        showMap(
            `${here.name} went dark`,
            'Your route is unchanged. Try again.',
            true,
        );
}

function aim(event: PointerEvent) {
    const box = arena.getBoundingClientRect();
    destination = {
        x: ((event.clientX - box.left) * arena.width) / box.width,
        y: ((event.clientY - box.top) * arena.height) / box.height,
    };
}

touchLikeApp(arena);
// A thumb may rest under the sea and not cover it.
document.body.addEventListener('pointerdown', (event) => {
    if ((event.target as Element).closest('button, [data-menu]')) return;
    arena.setPointerCapture(event.pointerId);
    aim(event);
});
arena.addEventListener('pointermove', (event) => {
    if (arena.hasPointerCapture(event.pointerId)) aim(event);
});
const HOW = 'Tap or drag to move the beacon. It fires at nearby drifters.';
const screen = createScreen({
    title: 'Beacon Defense',
    sticks: 0,
    cabinet: {
        panel: '#2f7f86',
        trim: '#0b2029',
        marquee: '#ffe3a1',
        buttons: ['#d9503a', '#ffe3a1'],
    },
    stage: element('stage'),
    shape: arena.width / arena.height,
    status: element('status'),
    togglePause,
    // Loses only this defense. What was won before stays.
    startOver: () => defend(here),
    paused: () => ({ text: HOW }),
});
function restart() {
    campaign.reset();
    showMap(
        'Beacon Defense',
        `Defend the harbor to open the coastal routes. ${HOW}`,
    );
}
restart();
