/**
 * Tinderbox page. It draws GameSpec snapshots and passes on pointer input.
 * Every rule lives in `game.ts`, which steps at a fixed 12 ticks per second.
 */
import { interpolate } from '../../src/gamespec/interpolate.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { describeChanges } from '../../src/gamespec/trace.js';
import { chooseTarget } from './bot.js';
import { discoveries } from './discoveries.js';
import {
    ARENA,
    GOAL,
    PICKUPS,
    type Power,
    TICKS_PER_SECOND,
    TIME_LIMIT,
    allPowers,
    powers,
    room,
} from './game.js';
import { paintFloor, paintSprites } from './sprites.js';

type Entity = GameSnapshot['entities'][number];

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Longest gap to catch up on, so a hidden tab resumes instead of racing ahead. */
const MAX_GAP_MS = 250;
const LOG_LINES = 60;
/** Drawn in this order, so puddles stay under feet and the hero on top. */
const GROUND = ['oil', 'brazier', 'barrel', 'toll', ...PICKUPS];
const ABOVE = [
    'beetle',
    'slime',
    'slimelet',
    'moth',
    'bolt',
    'fox',
    'hero',
    'bite',
    'spit',
    'iceball',
    'fireball',
    'blast',
];

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
/** The floor never moves, so it has its own canvas and is painted once. */
const floor = find<HTMLCanvasElement>('floor');
const cover = find('cover');
const pauseButton = find<HTMLButtonElement>('pause');
const stepButton = find<HTMLButtonElement>('step');
const context = canvas.getContext('2d');
if (!context) throw new Error('No 2D canvas context');
const g: CanvasRenderingContext2D = context;

const autoplay = new URLSearchParams(location.search).has('autoplay');

const STARTERS: readonly Power[] = ['oil', 'fox', 'fireball'];
const boxes = new Map<Power, HTMLInputElement>();
for (const power of allPowers) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = STARTERS.includes(power);
    const text = document.createElement('span');
    const title = document.createElement('b');
    title.textContent = powers[power].name;
    text.append(title, powers[power].about);
    label.append(box, text);
    find('powers').append(label);
    boxes.set(power, box);
}
const chosen = () => allPowers.filter((power) => boxes.get(power)?.checked);

let active = chosen();
let spec = room(active);
let sim = createSimulation(spec);
let current = sim.snapshot();
let previous = current;
let phase: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
let pending: Point | undefined;
let lines: string[] = [];
let sinceTick = 0;
let lastFrame = 0;
let frameRequest = 0;
/** When each entity was last hurt, for its flash. */
let hurt = new Map<number, number>();

// ------------------------------------------------------------------- drawing

let unit = 1;
let sprites = new Map<string, HTMLCanvasElement>();
const sizes = new Map<string, HTMLCanvasElement>();

function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    if (!width || (sprites.size > 0 && width === canvas.width)) return;
    unit = width / ARENA.width;
    canvas.width = width;
    canvas.height = Math.round(ARENA.height * unit);
    // Every power's kinds, because the choice can change without a resize.
    const radii = new Map(
        room(allPowers).kinds.map(({ id, radius }) => [id, radius]),
    );
    sprites = paintSprites(radii, unit);
    sizes.clear();
    const pool = spec.spawns.find(({ kind }) => kind === 'pool');
    if (pool)
        paintFloor(floor, canvas.width, canvas.height, unit, {
            ...pool.at,
            radius: radii.get('pool') ?? 1,
        });
    draw(0);
}

/**
 * A picture at another size. Resizing in every frame is slow, so sizes are
 * rounded to a few steps and each one is kept.
 */
function resized(name: string, scaleX: number, scaleY: number) {
    const x = Math.round(scaleX * 16);
    const y = Math.round(scaleY * 16);
    const key = `${name}:${x}:${y}`;
    const kept = sizes.get(key);
    if (kept) return kept;
    const sprite = sprites.get(name);
    if (!sprite) return undefined;
    const copy = document.createElement('canvas');
    copy.width = Math.max(1, Math.round((sprite.width * x) / 16));
    copy.height = Math.max(1, Math.round((sprite.height * y) / 16));
    copy.getContext('2d')?.drawImage(sprite, 0, 0, copy.width, copy.height);
    sizes.set(key, copy);
    return copy;
}

function stamp(name: string, at: Point, scaleX = 1, scaleY = scaleX) {
    const sprite =
        scaleX === 1 && scaleY === 1
            ? sprites.get(name)
            : resized(name, scaleX, scaleY);
    if (!sprite) return;
    g.drawImage(
        sprite,
        Math.round(at.x * unit - sprite.width / 2),
        Math.round(at.y * unit - sprite.height / 2),
    );
}

/** Flickers by brightness, because resizing a picture this big is slow. */
function glow(name: 'glow' | 'smallGlow', at: Point, brightness: number) {
    g.globalAlpha = brightness;
    stamp(name, at);
}

const boltLook = () =>
    active.includes('ember')
        ? 'hotBolt'
        : active.includes('frost')
          ? 'coldBolt'
          : 'bolt';

function drawEntity(entity: Entity, tick: number) {
    const { id, kind, at, radius, health } = entity;
    const is = (status: string) => entity.statuses?.includes(status);
    if (kind === 'bolt') return stamp(boltLook(), at);
    const flash = tick - (hurt.get(id) ?? Number.NEGATIVE_INFINITY) < 2;
    if (kind === 'moth')
        stamp(kind, at, 0.75 + 0.25 * Math.sin(tick * 2 + id), 1);
    else if (flash) stamp(kind, at, 1.15, 0.87);
    else stamp(kind, at);

    if (is('rapid') || is('spitting') || is('scared'))
        stamp(is('scared') ? 'scared' : 'armed', {
            x: at.x + radius,
            y: at.y - radius,
        });
    if (is('oily')) stamp('slick', at, radius);
    if (is('chilled')) stamp('frost', at, radius * 1.05);
    if (is('burning') || kind === 'brazier' || kind === 'fireball') {
        const flicker = 1 + 0.12 * Math.sin(tick * 1.7 + id * 2);
        const size = kind === 'brazier' ? 1 : radius * 0.7;
        // Above a burning creature's face, so you can still tell what it is.
        const lift = kind === 'brazier' || kind === 'oil' ? 0.3 : 0.95;
        stamp(
            'flame',
            { x: at.x, y: at.y - radius * lift },
            size * (2 - flicker),
            size * flicker,
        );
    }
    if ((kind !== 'beetle' && kind !== 'fox') || health === undefined) return;
    const full = spec.kinds.find(({ id }) => id === kind)?.health ?? health;
    if (health === full) return;
    const x = (at.x - radius) * unit;
    const y = (at.y - radius - 0.55) * unit;
    g.fillStyle = '#1d1522';
    g.fillRect(x, y, radius * 2 * unit, 0.28 * unit);
    g.fillStyle = '#ffb648';
    g.fillRect(x, y, (radius * 2 * unit * health) / full, 0.28 * unit);
}

/** Draws `progress` of the way from the previous tick to the current one. */
function draw(progress: number) {
    const entities = interpolate(previous, current, progress);
    const tick =
        previous.tick + (current.tick - previous.tick) * Math.min(1, progress);
    g.clearRect(0, 0, canvas.width, canvas.height);
    const drawLayers = (layers: readonly string[]) => {
        for (const layer of layers)
            for (const entity of entities)
                if (entity.kind === layer) drawEntity(entity, tick);
    };
    drawLayers(GROUND);
    g.globalCompositeOperation = 'lighter';
    for (const { id, kind, at, statuses } of entities)
        if (
            kind === 'brazier' ||
            kind === 'fireball' ||
            statuses?.includes('burning')
        )
            glow(
                kind === 'brazier' ? 'glow' : 'smallGlow',
                at,
                0.85 + 0.15 * Math.sin(tick * 1.3 + id),
            );
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    drawLayers(ABOVE);
}

// ---------------------------------------------------------------------- text

const seen = new Set<string>();
const rows = new Map<string, HTMLLIElement>();
for (const { id, label, why } of discoveries) {
    const row = document.createElement('li');
    const reason = document.createElement('small');
    reason.textContent = why;
    row.append(label, reason);
    rows.set(id, row);
    find('discoveries').append(row);
}

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}

/** Runs once per tick: changing text would waste time in every frame. */
function showText() {
    const hero = current.entities.find(({ kind }) => kind === 'hero');
    const full = spec.kinds.find(({ id }) => id === 'hero')?.health ?? 0;
    const health = Math.max(0, hero?.health ?? 0);
    const left = Math.ceil((TIME_LIMIT - current.tick) / TICKS_PER_SECOND);
    put('health', '♥'.repeat(health) + '♡'.repeat(full - health));
    find('health').setAttribute('aria-label', `Health ${health} of ${full}`);
    put('score', `Defeated ${current.counters.defeated} of ${GOAL}`);
    put(
        'clock',
        `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
    );
    put('log', lines.join('\n'));
    put('count', `Combinations found: ${seen.size} of ${discoveries.length}`);
    for (const id of seen) rows.get(id)?.classList.add('seen');
}

function showCover() {
    cover.hidden = phase === 'playing' || phase === 'paused';
    pauseButton.disabled = !cover.hidden;
    pauseButton.textContent = phase === 'paused' ? 'Resume' : 'Pause';
    stepButton.disabled = phase !== 'paused';
    if (cover.hidden) return;
    const { status, counters, tick } = current;
    const seconds = Math.round(tick / TICKS_PER_SECOND);
    if (phase === 'ready') {
        put('title', 'Tinderbox');
        put(
            'story',
            'Drag to move. You shoot by yourself. Grab power-ups before enemies do.',
        );
        put('start', 'Start');
        return;
    }
    put('title', status === 'won' ? 'Room cleared!' : 'Burnt out');
    put(
        'story',
        status === 'won'
            ? `It took ${seconds} seconds. Can other powers do better?`
            : `You defeated ${counters.defeated} of ${GOAL} in ${seconds} seconds. Try other powers.`,
    );
    put('start', 'Play again');
}

// ---------------------------------------------------------------------- loop

function tick() {
    const next = sim.step(autoplay ? chooseTarget(current) : pending);
    pending = undefined;
    const changes = describeChanges(current, next);
    if (changes.length > 0)
        lines = [`${next.tick}: ${changes.join(', ')}`, ...lines].slice(
            0,
            LOG_LINES,
        );
    for (const { id, seen: found } of discoveries)
        if (!seen.has(id) && found(current, next)) seen.add(id);
    const before = new Map(current.entities.map((e) => [e.id, e.health]));
    for (const { id, health } of next.entities)
        if ((health ?? 0) < (before.get(id) ?? 0)) hurt.set(id, next.tick);
    previous = current;
    current = next;
    if (next.status !== 'running') phase = 'over';
    showText();
    if (phase === 'over') showCover();
}

function frame(now: number) {
    frameRequest = 0;
    const gap = Math.max(0, Math.min(now - lastFrame, MAX_GAP_MS));
    lastFrame = now;
    if (phase === 'playing') {
        sinceTick += gap;
        while (sinceTick >= TICK_MS && phase === 'playing') {
            sinceTick -= TICK_MS;
            tick();
        }
    }
    draw(phase === 'over' ? 1 : sinceTick / TICK_MS);
    // Stop once nothing can move. `wake` starts the loop again.
    if (phase === 'playing') frameRequest = requestAnimationFrame(frame);
}

function wake() {
    if (frameRequest) return;
    lastFrame = performance.now();
    frameRequest = requestAnimationFrame(frame);
}

function load(next: typeof phase) {
    active = chosen();
    spec = room(active);
    sim = createSimulation(spec);
    current = sim.snapshot();
    previous = current;
    phase = next;
    sinceTick = 0;
    pending = undefined;
    lines = [];
    hurt = new Map();
    showText();
    showCover();
    wake();
}

function togglePause() {
    if (phase === 'playing') phase = 'paused';
    else if (phase === 'paused') phase = 'playing';
    else return;
    showCover();
    wake();
}

function stepOnce() {
    if (phase !== 'paused') return;
    tick();
    sinceTick = TICK_MS; // Show the whole step.
    wake();
}

// --------------------------------------------------------------------- input

let box = canvas.getBoundingClientRect();
const measure = () => {
    box = canvas.getBoundingClientRect();
};
function aim(event: PointerEvent) {
    pending = {
        x: ((event.clientX - box.left) / box.width) * ARENA.width,
        y: ((event.clientY - box.top) / box.height) * ARENA.height,
    };
}
canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    measure();
    aim(event);
});
canvas.addEventListener('pointermove', (event) => {
    if (event.buttons > 0 || event.pointerType === 'mouse') aim(event);
});
canvas.addEventListener('pointerenter', measure);
addEventListener('scroll', measure, { passive: true });

const held = new Set<string>();
const ARROWS: Record<string, readonly [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
};
/** Points well ahead of the hero, or at the hero to stop. */
function steerByKeys() {
    const hero = current.entities.find(({ kind }) => kind === 'hero');
    if (!hero) return;
    let { x, y } = hero.at;
    for (const key of held) {
        x += ARROWS[key][0] * 40;
        y += ARROWS[key][1] * 40;
    }
    pending = { x, y };
}
addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (ARROWS[event.key] && phase === 'playing') {
        event.preventDefault();
        held.add(event.key);
        steerByKeys();
    }
    if (event.repeat) return;
    if (event.key === 'p' || event.key === 'P') togglePause();
});
addEventListener('keyup', (event) => {
    if (held.delete(event.key)) steerByKeys();
});
addEventListener('blur', () => held.clear());
document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') togglePause();
});

find('start').addEventListener('click', () => load('playing'));
find('change').addEventListener('click', () => load('ready'));
pauseButton.addEventListener('click', togglePause);
stepButton.addEventListener('click', stepOnce);
new ResizeObserver(() => {
    resize();
    measure();
}).observe(canvas);

showText();
showCover();
resize();
if (autoplay) load('playing');
