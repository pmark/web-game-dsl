import { interpolate } from '../../src/gamespec/interpolate.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { touchLikeApp } from '../../src/gamespec/touch.js';
import { createWorldMap } from '../../src/gamespec/worldMap.js';
import { encounter, sites, tickRate, world } from './campaign.js';

function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing ${id}`);
    return found as T;
}

const campaign = createWorldMap(world);
const ports = element<HTMLOListElement>('ports');
const mapPanel = element('map');
const battle = element('battle');
const message = element('message');
const location = element('location');
const reset = element<HTMLButtonElement>('reset');
const hud = element<HTMLOutputElement>('hud');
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

function showMap(text: string) {
    const { available, cleared, complete } = campaign.snapshot();
    mapPanel.hidden = false;
    battle.hidden = true;
    message.textContent = text;
    reset.hidden = !complete;
    defendAgain.show(false);
    newCampaign.show(cleared.length > 0 && !complete);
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
            button.disabled = !availableHere;
            item.dataset.state = state.textContent;
            button.append(title, summary, state);
            button.addEventListener('click', () => start(site));
            item.append(button);
            return item;
        }),
    );
}

let here = sites[0];
/** Loses only this defense. What was won before stays. */
const defendAgain = createStartOver(element('top'), () => defend(here));

function start(site: (typeof sites)[number]) {
    if (campaign.enter(site.id)) defend(site);
}

/** Starts the defense of a place, or starts it over. */
function defend(site: (typeof sites)[number]) {
    here = site;
    defendAgain.show(true);
    mapPanel.hidden = true;
    battle.hidden = false;
    location.textContent = site.name;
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
    const text = `Gate ${snapshot.counters.charge}/3 · Deflected ${snapshot.counters.deflected} · ${time}s`;
    if (hud.value !== text) hud.value = text;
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
    if (campaign.snapshot().complete)
        showMap('Campaign complete. The Outer Light is shining.');
    else if (state.status === 'won')
        showMap(`${location.textContent} held. Choose the next defense.`);
    else
        showMap(
            `${location.textContent} went dark. Your route is unchanged. Try again.`,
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
arena.addEventListener('pointerdown', (event) => {
    arena.setPointerCapture(event.pointerId);
    aim(event);
});
arena.addEventListener('pointermove', (event) => {
    if (arena.hasPointerCapture(event.pointerId)) aim(event);
});
function restart() {
    campaign.reset();
    showMap('Defend the harbor to open the coastal routes.');
}
reset.addEventListener('click', restart);
const newCampaign = createStartOver(element('again'), restart);
showMap('Defend the harbor to open the coastal routes.');
