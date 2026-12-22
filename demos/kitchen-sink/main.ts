/**
 * Kitchen Sink renderer. It only consumes GameSpec snapshots: every rule
 * lives in `kitchenSinkExample`, which steps at a fixed 12 ticks per second.
 * The canvas draws every display frame and glides entities between ticks.
 */
import {
    kitchenSinkPlayPath,
    playPathInputs,
    kitchenSinkExample as spec,
} from '../../src/gamespec/examples.js';
import { interpolate } from '../../src/gamespec/interpolate.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { GameSpec } from '../../src/gamespec/spec.js';
import { describeChanges } from '../../src/gamespec/trace.js';

const TICK_MS = 1000 / 12;
/** Longest gap to catch up on, so a hidden tab resumes instead of racing ahead. */
const MAX_GAP_MS = 250;
const SCALE = 20;
const LOG_LINES = 12;

const colors: Record<string, string> = {
    player: '#5ec8ff',
    sprite: '#b48cff',
    beacon: '#7fe0c4',
    ember: '#ff5a4f',
    herb: '#5fd068',
    bumper: '#8a90a3',
    ball: '#ffd24a',
    core: '#f0b429',
    exit: '#e8e6df',
    drone: '#ff8fb1',
    tower: '#c9cdd8',
    bolt: '#ffffff',
};

const data: GameSpec = spec;
const kinds = new Map(data.kinds.map((kind) => [kind.id, kind]));
const beaconRange = data.proximity?.[0]?.range ?? 0;
const towerCooldown = kinds.get('tower')?.emitter?.cooldown;

const canvas = document.querySelector<HTMLCanvasElement>('#arena');
const status = document.querySelector<HTMLElement>('#status');
const log = document.querySelector<HTMLElement>('#log');
const pauseButton = document.querySelector<HTMLButtonElement>('#pause');
const context = canvas?.getContext('2d');
if (!canvas || !status || !log || !pauseButton || !context)
    throw new Error('Kitchen sink markup is missing');

const sim = createSimulation(spec);
let previous: GameSnapshot;
let current: GameSnapshot;
let lines: string[];
let born: Map<number, number>;
let lastShot: number | undefined;
let pending: { x: number; y: number } | null | undefined;
let paused = false;
let lastFrame = performance.now();
let sinceTick = 0;
/** `?autoplay` replays the same waypoint script the Jest suite checks. */
const script = new URLSearchParams(location.search).has('autoplay')
    ? playPathInputs(kitchenSinkPlayPath)
    : undefined;

function waypoint(tick: number) {
    let end = 0;
    for (const { ticks, note } of kitchenSinkPlayPath) {
        end += ticks;
        if (tick < end) return note;
    }
    return 'Script finished';
}

function restart() {
    current = sim.reset();
    previous = current;
    sinceTick = 0;
    lines = ['0: reset'];
    born = new Map(current.entities.map(({ id }) => [id, 0]));
    lastShot = undefined;
    pending = undefined;
    showText();
}

function tick() {
    const next = sim.step(script ? script[current.tick] : pending);
    pending = undefined;
    const changes = describeChanges(current, next);
    for (const entity of next.entities) {
        if (!born.has(entity.id)) {
            born.set(entity.id, next.tick);
            if (entity.kind === 'bolt') lastShot = next.tick;
        }
    }
    if (changes.length > 0) {
        lines.push(`${next.tick}: ${changes.join(', ')}`);
        lines = lines.slice(-LOG_LINES);
    }
    previous = current;
    current = next;
    showText();
}

function circle(x: number, y: number, radius: number) {
    context?.beginPath();
    context?.arc(x * SCALE, y * SCALE, radius * SCALE, 0, Math.PI * 2);
}

function draw(entities: GameSnapshot['entities']) {
    if (!context || !canvas) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.font = '11px ui-monospace, Menlo, monospace';
    context.textAlign = 'center';
    for (const entity of entities) {
        const { at, radius, kind, id, health } = entity;
        const color = colors[kind] ?? '#ffffff';
        if (kind === 'beacon' || kind === 'sprite') {
            const ring = kind === 'beacon' ? beaconRange : 5;
            circle(at.x, at.y, ring);
            context.setLineDash([4, 4]);
            context.strokeStyle = `${color}66`;
            context.stroke();
            context.setLineDash([]);
        }
        circle(at.x, at.y, radius);
        if (kind === 'exit') {
            context.lineWidth = 2;
            context.strokeStyle =
                current.state === 'armed' ? '#5fd068' : '#555b6b';
            context.stroke();
            context.lineWidth = 1;
        } else {
            context.fillStyle = color;
            context.fill();
        }
        const lifetime = kinds.get(kind)?.lifetime;
        if (kind === 'core' && lifetime) {
            const age = current.tick - (born.get(id) ?? current.tick);
            const left = Math.max(0, 1 - age / lifetime);
            context.beginPath();
            context.arc(
                at.x * SCALE,
                at.y * SCALE,
                (radius + 0.4) * SCALE,
                -Math.PI / 2,
                -Math.PI / 2 + left * Math.PI * 2,
            );
            context.strokeStyle = color;
            context.stroke();
        }
        if (kind === 'drone' || kind === 'player') {
            context.fillStyle = '#e8e6df';
            context.fillText(
                `${kind === 'drone' ? `#${id} ` : ''}hp ${health}`,
                at.x * SCALE,
                (at.y - radius - 0.4) * SCALE,
            );
        }
    }
    if (current.status !== 'running') {
        context.fillStyle = '#000000aa';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = '#ffffff';
        context.font = '24px ui-monospace, Menlo, monospace';
        context.fillText(
            current.status === 'won' ? 'Escaped! Press R' : 'Time up. Press R',
            canvas.width / 2,
            canvas.height / 2,
        );
    }
}

/** Runs once per tick: text changes would waste time in every frame. */
function showText() {
    if (!status || !log) return;
    const counters = Object.entries(current.counters)
        .map(([name, value]) => `${name} ${value}`)
        .join('  ');
    const cooldown =
        towerCooldown && lastShot !== undefined
            ? Math.max(0, towerCooldown - (current.tick - lastShot))
            : '-';
    status.textContent = [
        `tick ${current.tick}  ${current.status}${paused ? ' (paused)' : ''}`,
        `state ${current.state}`,
        counters,
        `tower ready in ${cooldown}`,
        ...(script ? [`autoplay: ${waypoint(current.tick)}`] : []),
    ].join('\n');
    log.textContent = lines.slice().reverse().join('\n'); // Newest first.
}

function frame(now: number) {
    const gap = Math.max(0, Math.min(now - lastFrame, MAX_GAP_MS));
    lastFrame = now;
    if (!paused && current.status === 'running') {
        sinceTick += gap;
        while (sinceTick >= TICK_MS && current.status === 'running') {
            sinceTick -= TICK_MS;
            tick();
        }
    }
    draw(
        current.status === 'running'
            ? interpolate(previous, current, sinceTick / TICK_MS)
            : current.entities,
    );
    requestAnimationFrame(frame);
}

function aim(event: PointerEvent) {
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    pending = {
        x: ((event.clientX - box.left) / box.width) * spec.arena.width,
        y: ((event.clientY - box.top) / box.height) * spec.arena.height,
    };
}

function togglePause() {
    paused = !paused;
    pauseButton?.replaceChildren(paused ? 'Resume (Space)' : 'Pause (Space)');
    showText();
}

canvas.addEventListener('pointerdown', aim);
canvas.addEventListener('pointermove', (event) => {
    if (event.buttons > 0 || event.pointerType === 'mouse') aim(event);
});
document.querySelector('#restart')?.addEventListener('click', restart);
pauseButton.addEventListener('click', togglePause);
window.addEventListener('keydown', (event) => {
    if (event.key === 'r' || event.key === 'R') restart();
    if (event.key === ' ') {
        event.preventDefault();
        togglePause();
    }
});

restart();
requestAnimationFrame(frame);
