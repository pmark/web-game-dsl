/**
 * Kitchen Sink page. It draws GameSpec snapshots and passes on pointer input.
 * Every rule lives in `game.ts`, which steps at a fixed 12 ticks per second.
 * Particles, shake and flashes are decoration and never touch the rules.
 */
import { interpolate } from '../../src/gamespec/interpolate.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import type { GameSpec, Point } from '../../src/gamespec/spec.js';
import { describeChanges } from '../../src/gamespec/trace.js';
import { chooseTarget } from './bot.js';
import { features } from './features.js';
import { TICKS_PER_SECOND, kitchenSink } from './game.js';
import { paintSink, paintSprites } from './sprites.js';

type Entity = GameSnapshot['entities'][number];

const TICK_MS = 1000 / TICKS_PER_SECOND;
/** Longest gap to catch up on, so a hidden tab resumes instead of racing ahead. */
const MAX_GAP_MS = 250;
const LOG_LINES = 60;
const MAX_PARTICLES = 160;

const spec: GameSpec = kitchenSink;
const kinds = new Map(spec.kinds.map((kind) => [kind.id, kind]));
const radii = new Map(spec.kinds.map(({ id, radius }) => [id, radius]));
const timeLimit = Math.max(
    ...spec.outcomes.map(({ when }) =>
        when.type === 'tick' ? when.atLeast : 0,
    ),
);

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
/** The sink never moves, so it has its own canvas and is painted once. */
const sink = find<HTMLCanvasElement>('sink');
const cover = find('cover');
const startButton = find<HTMLButtonElement>('start');
const pauseButton = find<HTMLButtonElement>('pause');
const stepButton = find<HTMLButtonElement>('step');
const ranges = find<HTMLInputElement>('ranges');
const context = canvas.getContext('2d');
if (!context) throw new Error('No 2D canvas context');
const g: CanvasRenderingContext2D = context;

const autoplay = new URLSearchParams(location.search).has('autoplay');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const sim = createSimulation(spec);
let current = sim.snapshot();
let previous = current;
let phase: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
let pending: Point | undefined;
let lines: string[] = [];
let sinceTick = 0;
let lastFrame = 0;
let frameRequest = 0;
/** When each entity appeared, for the ring that shows its remaining time. */
let born = new Map<number, number>();
/** When each entity was last hurt, for its flash. */
let hurt = new Map<number, number>();

// ---------------------------------------------------------------- decoration

type Particle = {
    x: number;
    y: number;
    dx: number;
    dy: number;
    age: number;
    life: number;
    size: number;
    color: string;
    text?: string;
};
let particles: Particle[] = [];
let shake = 0;

const BURSTS: Record<string, readonly [color: string, count: number]> = {
    grease: ['#a26a2b', 9],
    droplet: ['#ffffff', 7],
    pan: ['#54646e', 16],
    soda: ['#ff8d80', 14],
    tablet: ['#39b6ea', 10],
    sparkle: ['#ffffff', 4],
    soap: ['#ff9ec4', 10],
    bubble: ['#d8f4ff', 3],
    plug: ['#47555d', 12],
    clog: ['#7f9a4c', 34],
    sponge: ['#ffd23f', 24],
};

function add(particle: Particle) {
    if (particles.length < MAX_PARTICLES) particles.push(particle);
}

function burst({ at, kind, radius }: Entity) {
    const look = BURSTS[kind];
    if (!look) return;
    const [color, count] = look;
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 5;
        add({
            x: at.x + Math.cos(angle) * radius * 0.5,
            y: at.y + Math.sin(angle) * radius * 0.5,
            dx: Math.cos(angle) * speed,
            dy: Math.sin(angle) * speed,
            age: 0,
            life: 0.3 + Math.random() * 0.35,
            size: 0.12 + Math.random() * 0.16,
            color,
        });
    }
}

function say(at: Point, text: string, color: string) {
    add({
        x: at.x,
        y: at.y - 1,
        dx: 0,
        dy: -1.8,
        age: 0,
        life: 0.8,
        size: 0.9,
        color,
        text,
    });
}

function decorate(before: GameSnapshot, after: GameSnapshot) {
    const left = new Map(after.entities.map((entity) => [entity.id, entity]));
    for (const old of before.entities) {
        const now = left.get(old.id);
        if (!now) {
            // A shot that just ran out of range needs no burst.
            const expired =
                after.tick - (born.get(old.id) ?? 0) ===
                kinds.get(old.kind)?.lifetime;
            if (!expired) burst(old);
            if (old.kind === 'clog' && !calm.matches) shake = 0.6;
            continue;
        }
        const change = (now.health ?? 0) - (old.health ?? 0);
        if (change < 0) hurt.set(old.id, after.tick);
        if (old.kind !== 'sponge' || change === 0) continue;
        say(
            now.at,
            change > 0 ? `+${change}` : `${change}`,
            change > 0 ? '#ffffff' : '#ff5a4f',
        );
        if (change < 0 && !calm.matches) shake = 0.35;
    }
    const sponge = after.entities.find(({ kind }) => kind === 'sponge');
    const wiped = before.counters.spots - after.counters.spots;
    if (sponge && wiped > 0) say(sponge.at, 'wiped!', '#ffffff');
}

// ------------------------------------------------------------------- drawing

let unit = 1;
let sprites = new Map<string, HTMLCanvasElement>();

function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    if (!width || (sprites.size > 0 && width === canvas.width)) return;
    unit = width / spec.arena.width;
    canvas.width = width;
    canvas.height = Math.round(spec.arena.height * unit);
    sprites = paintSprites(radii, unit);
    paintSink(sink, canvas.width, canvas.height, unit);
    draw(0);
}

function ring(at: Point, radius: number, color: string, part = 1, width = 2) {
    g.beginPath();
    g.arc(
        at.x * unit,
        at.y * unit,
        radius * unit,
        -Math.PI / 2,
        -Math.PI / 2 + part * Math.PI * 2,
    );
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
}

/** A few bubbles that circle something fizzy. */
function drawFoam(at: Point, radius: number, tick: number) {
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 6; i++) {
        const angle = i * 1.05 + tick * 0.12;
        g.beginPath();
        g.arc(
            (at.x + Math.cos(angle) * radius) * unit,
            (at.y + Math.sin(angle) * radius) * unit,
            (i % 2 ? 0.2 : 0.3) * unit,
            0,
            Math.PI * 2,
        );
        g.fill();
    }
}

function drawEntity(entity: Entity, tick: number) {
    const { id, kind, at, radius, health } = entity;
    const sprite = sprites.get(kind);
    if (!sprite) return;
    const age = tick - (born.get(id) ?? 0);
    const rule = kinds.get(kind);
    const grow = kind === 'splash' ? Math.min(1, 0.5 + age / 3) : 1;
    const pulse =
        kind === 'soap' || kind === 'tablet' || kind === 'gurgle'
            ? 1 + 0.07 * Math.sin(tick * 0.9)
            : 1;
    const flash = tick - (hurt.get(id) ?? Number.NEGATIVE_INFINITY) < 2.5;
    const scale = grow * pulse;
    const half = sprite.width / 2;
    g.save();
    g.translate(at.x * unit, at.y * unit);
    if (kind === 'swirl') g.rotate(tick * -0.5);
    if (kind === 'marble') g.rotate((at.x + at.y) * 1.4);
    if (kind === 'duck' || kind === 'duckling') {
        const old = previous.entities.find((other) => other.id === id);
        const now = current.entities.find((other) => other.id === id);
        if (old && now && now.at.x < old.at.x) g.scale(-1, 1);
    }
    if (flash) g.scale(1.14, 0.88);
    if (kind === 'plug' && current.state === 'pull')
        g.translate(Math.sin(tick * 4) * 0.12 * unit, 0);
    if (scale !== 1) g.scale(scale, scale);
    g.drawImage(sprite, -half, -half);
    g.restore();

    if (flash) ring(at, radius + 0.15, '#ffffff', 1, 3);
    if (entity.statuses?.includes('fizzy')) drawFoam(at, radius, tick);
    if (entity.statuses?.includes('greased'))
        ring(at, radius + 0.12, '#8a5a24', 1, 4);
    if (kind === 'plug' && current.state === 'pull')
        ring(at, radius + 0.5 + 0.2 * Math.sin(tick * 0.6), '#ffd23f', 1, 4);
    if (rule?.lifetime && (kind === 'droplet' || kind === 'tablet'))
        ring(
            at,
            radius + 0.28,
            kind === 'droplet' ? '#7a4310' : '#1583b8',
            Math.max(0, 1 - age / rule.lifetime),
        );
    if (rule?.health && rule.health > 2 && kind !== 'sponge') {
        const width = radius * 2;
        const x = (at.x - radius) * unit;
        const y = (at.y - radius - 0.7) * unit;
        g.fillStyle = '#17323c';
        g.fillRect(x, y, width * unit, 0.34 * unit);
        g.fillStyle = '#ffd23f';
        g.fillRect(
            x,
            y,
            (width * unit * Math.max(0, health ?? 0)) / rule.health,
            0.34 * unit,
        );
    }
}

/** Hit circles, plus each ranged rule drawn around the thing that owns it. */
function drawRanges(entities: readonly Entity[]) {
    const { width, height } = spec.arena;
    const wide = Math.max(width, height);
    g.setLineDash([5, 5]);
    for (const { kind, at, radius } of entities) {
        ring(at, radius, '#000000');
        const rule = kinds.get(kind);
        const reach = [
            rule?.emitter?.aim?.range,
            ...(rule?.movement ?? []).map((move) =>
                'range' in move && !move.around ? move.range : undefined,
            ),
            // A companion's range around its owner belongs to the owner.
            ...(rule?.carries ?? []).flatMap((carry) =>
                (kinds.get(carry.kind)?.movement ?? []).map((move) =>
                    'range' in move && move.around ? move.range : undefined,
                ),
            ),
            ...(spec.proximity ?? []).map(({ first, range }) =>
                first === kind ? range : undefined,
            ),
        ];
        for (const range of reach)
            if (range && range < wide) ring(at, range, '#0b5c8a', 1, 1.5);
    }
    g.setLineDash([]);
}

function drawParticles() {
    g.textAlign = 'center';
    for (const { x, y, age, life, size, color, text } of particles) {
        g.globalAlpha = Math.max(0, 1 - age / life);
        g.fillStyle = color;
        if (text) {
            g.font = `800 ${size * unit}px ui-rounded, system-ui, sans-serif`;
            g.lineWidth = 0.16 * unit;
            g.strokeStyle = '#17323c';
            g.strokeText(text, x * unit, y * unit);
            g.fillText(text, x * unit, y * unit);
        } else {
            g.beginPath();
            g.arc(x * unit, y * unit, size * unit, 0, Math.PI * 2);
            g.fill();
        }
    }
    g.globalAlpha = 1;
}

/** Draws `progress` of the way from the previous tick to the current one. */
function draw(progress: number) {
    const entities = interpolate(previous, current, progress);
    const tick =
        previous.tick + (current.tick - previous.tick) * Math.min(1, progress);
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.save();
    if (shake > 0)
        g.translate(
            Math.sin(shake * 90) * shake * 0.5 * unit,
            Math.cos(shake * 70) * shake * 0.5 * unit,
        );
    for (const entity of entities) drawEntity(entity, tick);
    // The sponge goes on top, so a crowd never hides the player.
    const sponge = entities.find(({ kind }) => kind === 'sponge');
    if (sponge) drawEntity(sponge, tick);
    if (ranges.checked) drawRanges(entities);
    drawParticles();
    g.restore();
}

// ---------------------------------------------------------------------- text

const seen = new Set<string>();
const rows = new Map<string, HTMLLIElement>();
for (const { family, label } of features) {
    const row = document.createElement('li');
    row.textContent = `${family} · ${label}`;
    rows.set(label, row);
    find('features').append(row);
}

function goal() {
    const { state, counters, status } = current;
    if (status === 'won') return 'Sparkling clean!';
    if (status === 'lost') return 'The grease wins this time';
    switch (state) {
        case 'pull':
            return 'The plug is loose. Pull it!';
        case 'clog':
            return 'Beat the clog! Grab tablets to launch fizz';
        case 'rinse':
            return 'Down the drain!';
        default:
            return `Wipe up ${Math.max(0, counters.spots)} more droplets`;
    }
}

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}

/** Runs once per tick: changing text would waste time in every frame. */
function showText() {
    const sponge = current.entities.find(({ kind }) => kind === 'sponge');
    const full = kinds.get('sponge')?.health ?? 0;
    const health = Math.max(0, sponge?.health ?? 0);
    const left = Math.ceil((timeLimit - current.tick) / TICKS_PER_SECOND);
    put('goal', goal());
    put('health', '♥'.repeat(health) + '♡'.repeat(full - health));
    find('health').setAttribute('aria-label', `Health ${health} of ${full}`);
    put('score', `Score ${current.counters.score}`);
    put(
        'clock',
        `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`,
    );
    put('log', lines.join('\n'));
    put('count', `Engine features seen: ${seen.size} of ${features.length}`);
    for (const label of seen) rows.get(label)?.classList.add('seen');
}

function showCover() {
    cover.hidden = phase === 'playing' || phase === 'paused';
    pauseButton.disabled = phase === 'ready' || phase === 'over';
    pauseButton.textContent = phase === 'paused' ? 'Resume' : 'Pause';
    stepButton.disabled = phase !== 'paused';
    if (cover.hidden) return;
    const { status, counters, tick, state } = current;
    if (phase === 'ready') {
        put('title', 'You are the sponge');
        put(
            'story',
            'Drag to move. Your bubbles fire by themselves at nearby grease. Dodge the grease, then wipe up the orange droplets before they grow back.',
        );
        put('start', 'Start');
        return;
    }
    const seconds = Math.round(tick / TICKS_PER_SECOND);
    put('title', status === 'won' ? 'Sparkling!' : 'Washed up');
    put(
        'story',
        status === 'won'
            ? `The sink is clean in ${seconds} seconds, with ${counters.score} points.`
            : `${
                  state === 'worn' ? 'The sponge wore out' : 'Time ran out'
              } after ${seconds} seconds, with ${counters.score} points. ${
                  counters.pulled
                      ? 'Keep moving, and use the tablets.'
                      : 'Soap heals you, and soda cans burst.'
              }`,
    );
    put('start', 'Play again');
}

// ---------------------------------------------------------------------- loop

function tick() {
    const next = sim.step(autoplay ? chooseTarget(current) : pending);
    pending = undefined;
    for (const { id } of next.entities)
        if (!born.has(id)) born.set(id, next.tick);
    const changes = describeChanges(current, next);
    if (changes.length > 0)
        lines = [`${next.tick}: ${changes.join(', ')}`, ...lines].slice(
            0,
            LOG_LINES,
        );
    for (const feature of features)
        if (!seen.has(feature.label) && feature.seen(current, next))
            seen.add(feature.label);
    decorate(current, next);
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
    const seconds = gap / 1000;
    shake = Math.max(0, shake - seconds);
    for (const particle of particles) {
        particle.age += seconds;
        particle.x += particle.dx * seconds;
        particle.y += particle.dy * seconds;
    }
    particles = particles.filter(({ age, life }) => age < life);
    draw(phase === 'over' ? 1 : sinceTick / TICK_MS);
    // Stop once nothing can move. `wake` starts the loop again.
    if (phase === 'playing' || particles.length > 0 || shake > 0)
        frameRequest = requestAnimationFrame(frame);
}

function wake() {
    if (frameRequest) return;
    lastFrame = performance.now();
    frameRequest = requestAnimationFrame(frame);
}

function restart() {
    current = sim.reset();
    previous = current;
    phase = 'playing';
    sinceTick = 0;
    pending = undefined;
    lines = [];
    born = new Map(current.entities.map(({ id }) => [id, 0]));
    hurt = new Map();
    particles = [];
    shake = 0;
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
        x: ((event.clientX - box.left) / box.width) * spec.arena.width,
        y: ((event.clientY - box.top) / box.height) * spec.arena.height,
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
/** Points well ahead of the sponge, or at the sponge to stop it. */
function steerByKeys() {
    const sponge = current.entities.find(({ kind }) => kind === 'sponge');
    if (!sponge) return;
    let { x, y } = sponge.at;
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
    if (event.key === 'r' || event.key === 'R') restart();
    if (event.key === 'p' || event.key === 'P') togglePause();
});
addEventListener('keyup', (event) => {
    if (held.delete(event.key)) steerByKeys();
});
addEventListener('blur', () => held.clear());
document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') togglePause();
});

startButton.addEventListener('click', restart);
pauseButton.addEventListener('click', togglePause);
stepButton.addEventListener('click', stepOnce);
find('restart').addEventListener('click', restart);
ranges.addEventListener('change', wake);
new ResizeObserver(() => {
    resize();
    measure();
}).observe(canvas);

showText();
showCover();
resize();
if (autoplay) restart();
