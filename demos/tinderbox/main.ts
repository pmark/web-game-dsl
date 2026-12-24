/**
 * Tinderbox page. It draws GameSpec snapshots and passes on pointer input.
 * Every rule lives in `game.ts`, which steps at a fixed 12 ticks per second.
 */
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { createSounds } from '../../src/gamespec/sound.js';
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
import { sound } from './sounds.js';
import { paintFloor, paintSprites } from './sprites.js';

type Entity = GameSnapshot['entities'][number];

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
let lines: string[] = [];
/** When each entity was last hurt, for its flash. */
let hurt = new Map<number, number>();

// ------------------------------------------------------------------- drawing

let unit = 1;
let sprites = new Map<string, HTMLCanvasElement>();
const sizes = new Map<string, HTMLCanvasElement>();

function resize(size: number) {
    unit = size;
    // Every power's kinds, because the choice can change without a resize.
    const radii = new Map(
        room(allPowers).kinds.map(({ id, radius }) => [id, radius]),
    );
    sprites = paintSprites(radii, unit);
    sizes.clear();
    const pool = spec.spawns.find(({ kind }) => kind === 'pool');
    if (pool)
        paintFloor(floor, ARENA.width * unit, ARENA.height * unit, unit, {
            ...pool.at,
            radius: radii.get('pool') ?? 1,
        });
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

function draw({ entities, tick }: Frame) {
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
function showText(current: GameSnapshot) {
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

function showCover(phase: Phase) {
    cover.hidden = phase === 'playing' || phase === 'paused';
    pauseButton.disabled = !cover.hidden;
    pauseButton.textContent = phase === 'paused' ? 'Resume' : 'Pause';
    stepButton.disabled = phase !== 'paused';
    if (cover.hidden) return;
    const { status, counters, tick } = game.snapshot();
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

// ----------------------------------------------------------------------- run

// Every power's kinds, because the choice can change between runs.
const sounds = createSounds(room(allPowers), sound);

function ticked(before: GameSnapshot, after: GameSnapshot) {
    sounds.ticked(before, after);
    const changes = describeChanges(before, after);
    if (changes.length > 0)
        lines = [`${after.tick}: ${changes.join(', ')}`, ...lines].slice(
            0,
            LOG_LINES,
        );
    for (const { id, seen: found } of discoveries)
        if (!seen.has(id) && found(before, after)) seen.add(id);
    const old = new Map(before.entities.map((e) => [e.id, e.health]));
    for (const { id, health } of after.entities)
        if ((health ?? 0) < (old.get(id) ?? 0)) hurt.set(id, after.tick);
    showText(after);
}

const game = play(spec, {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'hero',
    bot: autoplay ? chooseTarget : undefined,
    resize,
    draw,
    ticked,
    changed: showCover,
});

/** Puts the chosen powers in the room, and clears what the last run left. */
function load() {
    active = chosen();
    spec = room(active);
    lines = [];
    hurt = new Map();
    game.load(spec);
    showText(game.snapshot());
}

function start() {
    load();
    game.start();
}

function showMute() {
    put('mute', sounds.muted() ? 'Sound: off' : 'Sound: on');
}
find('mute').addEventListener('click', () => {
    sounds.mute(!sounds.muted());
    showMute();
});
showMute();

find('start').addEventListener('click', start);
find('change').addEventListener('click', load);
pauseButton.addEventListener('click', game.togglePause);
stepButton.addEventListener('click', game.stepOnce);

load();
if (autoplay) start();
