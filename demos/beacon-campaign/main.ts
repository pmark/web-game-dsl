import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createWorldAreas } from '../../src/gamespec/worldAreas.js';
import { createWorldMap } from '../../src/gamespec/worldMap.js';
import { areas, encounter, sites, tickRate, world } from './campaign.js';
import type { mountChart } from './chart3d.js';

function element<T extends HTMLElement>(id: string): T {
    const found = document.getElementById(id);
    if (!found) throw new Error(`Missing ${id}`);
    return found as T;
}

const campaign = createWorldMap(world);
const worldAreas = createWorldAreas(world, areas);
const journey = element('journey');
const destinations = element('destinations');
const chartHost = element('chart');
const flatChart = element('flat-chart');
const toggle = element<HTMLButtonElement>('view-toggle');
const back = element<HTMLButtonElement>('back');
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
let last = 0;
let elapsed = 0;
let area: (typeof areas)[number] = areas[0];
let chart: ReturnType<typeof mountChart> | undefined;
const intro = 'Defend the harbor to open the coastal routes.';

function areaStatus({
    available,
    cleared,
}: ReturnType<typeof worldAreas>[number]) {
    if (available.length) return 'Ready';
    return cleared.length ? 'Visited' : 'Locked';
}

function showJourney(text: string, focus = true) {
    const map = campaign.snapshot();
    const views = worldAreas(map);
    message.textContent = text;
    journey.hidden = false;
    mapPanel.hidden = true;
    battle.hidden = true;
    reset.hidden = !map.complete;
    destinations.replaceChildren(
        ...areas.map((entry, index) => {
            const button = document.createElement('button');
            const status = document.createElement('small');
            button.type = 'button';
            button.textContent = entry.name;
            status.textContent = areaStatus(views[index]);
            button.dataset.state = status.textContent;
            button.append(status);
            button.disabled = status.textContent === 'Locked';
            button.onclick = () => {
                area = entry;
                showMap(message.textContent ?? '');
            };
            return button;
        }),
    );
    chart?.update(views.map(areaStatus));
    if (focus) {
        const next = reset.hidden
            ? destinations.querySelector<HTMLButtonElement>(
                  'button[data-state="Ready"]',
              )
            : reset;
        next?.focus();
    }
}

function showMap(text: string) {
    const { available, cleared } = campaign.snapshot();
    journey.hidden = true;
    mapPanel.hidden = false;
    battle.hidden = true;
    message.textContent = text;
    element('area-name').textContent = area.name;
    ports.replaceChildren(
        ...sites
            .filter(({ id }) => area.nodes.some((node) => node === id))
            .map((site) => {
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
    (
        ports.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? back
    ).focus();
}

function start(site: (typeof sites)[number]) {
    if (!campaign.enter(site.id)) return;
    mapPanel.hidden = true;
    battle.hidden = false;
    message.textContent = '';
    location.textContent = site.name;
    seconds = site.seconds;
    sim = createSimulation(encounter(site));
    last = performance.now();
    elapsed = 0;
    destination = undefined;
    draw(sim.snapshot());
    requestAnimationFrame(frame);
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
        state = sim.step(destination);
        destination = undefined;
        elapsed -= tickTime;
    }
    draw(state);
    if (state.status === 'running') {
        requestAnimationFrame(frame);
        return;
    }
    sim = null;
    campaign.finish(state.status);
    const progress = campaign.snapshot();
    if (progress.complete) {
        showJourney('Campaign complete. The Outer Light is shining.');
    } else if (state.status === 'won') {
        const outcome = `${location.textContent} held. Choose the next defense.`;
        if (
            progress.available.some((id) =>
                area.nodes.some((node) => node === id),
            )
        ) {
            showMap(outcome);
        } else {
            showJourney(outcome);
        }
    } else {
        showMap(
            `${location.textContent} went dark. Your route is unchanged. Try again.`,
        );
    }
}

function aim(event: PointerEvent) {
    const box = arena.getBoundingClientRect();
    destination = {
        x: ((event.clientX - box.left) * arena.width) / box.width,
        y: ((event.clientY - box.top) * arena.height) / box.height,
    };
}

arena.addEventListener('pointerdown', (event) => {
    arena.setPointerCapture(event.pointerId);
    aim(event);
});
arena.addEventListener('pointermove', (event) => {
    if (arena.hasPointerCapture(event.pointerId)) aim(event);
});
reset.addEventListener('click', () => {
    campaign.reset();
    showJourney(intro);
});
back.addEventListener('click', () => showJourney(message.textContent ?? ''));

function showFlat() {
    chart?.dispose();
    chart = undefined;
    flatChart.hidden = false;
    toggle.textContent = 'Show 3D map';
}

toggle.addEventListener('click', async () => {
    if (chart) {
        showFlat();
        return;
    }
    toggle.disabled = true;
    try {
        const { mountChart } = await import('./chart3d.js');
        chart = mountChart(chartHost, () => {
            showFlat();
            message.textContent =
                '3D map unavailable. You can continue with the flat map.';
        });
        flatChart.hidden = true;
        chart.update(worldAreas(campaign.snapshot()).map(areaStatus));
        toggle.textContent = 'Show flat map';
    } catch {
        showFlat();
        message.textContent =
            '3D map unavailable. You can continue with the flat map.';
    } finally {
        toggle.disabled = false;
    }
});
showJourney(intro, false);
