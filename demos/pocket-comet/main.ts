/**
 * Pocket Comet page. It draws snapshots and turns a pull into a flick. Every
 * rule lives in `game.ts`.
 */
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { drawAim } from '../../src/gamespec/sprites.js';
import { FLICKS, REACH, TICKS_PER_SECOND, tables } from './game.js';

type Entity = GameSnapshot['entities'][number];
type Ring = {
    at: Point;
    age: number;
    seconds: number;
    size: number;
    color: string;
    /** What the moon that fell in here scored. */
    points: string;
};

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
function brush(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas context');
    return context;
}
const canvas = find<HTMLCanvasElement>('arena');
/** Nothing here moves, so it is painted once. */
const space = find<HTMLCanvasElement>('space');
const g = brush(canvas);

let table = 0;
const { width, height } = tables[0].spec.arena;
const radii = new Map<string, number>(
    tables[0].spec.kinds.map(({ id, radius }) => [id, radius]),
);
const moons = () =>
    tables[table].spec.spawns.filter(({ kind }) => kind === 'moon').length;
const RING_COLORS: Record<string, string> = {
    nova: '#ffb14d',
    moon: '#b9a3ff',
    bloom: '#ff8fd0',
};
const MOON_COLORS = ['#ff8fa3', '#7fd8be', '#8ab6ff', '#d6a2ff', '#ffb870'];

let unit = 1;
let sprites = new Map<string, HTMLCanvasElement>();
let rings: Ring[] = [];

const bestKey = () => `pocket-comet-best-${table}`;
/** The best score on this table. Without storage there is none to beat. */
function best() {
    try {
        return Number(localStorage.getItem(bestKey())) || 0;
    } catch {
        return 0;
    }
}
function saveBest(score: number) {
    try {
        localStorage.setItem(bestKey(), String(score));
    } catch {
        // Playing still works when the browser refuses to store anything.
    }
}

function disc(
    on: CanvasRenderingContext2D,
    { x, y }: Point,
    radius: number,
    color: string | CanvasGradient,
) {
    on.beginPath();
    on.arc(x * unit, y * unit, radius * unit, 0, Math.PI * 2);
    on.fillStyle = color;
    on.fill();
}

/** A lit ball, drawn once at its size on screen. */
function paintBall(radius: number, color: string, craters: boolean) {
    const sprite = document.createElement('canvas');
    const size = Math.ceil(radius * 2 * unit) + 4;
    sprite.width = size;
    sprite.height = size;
    const on = brush(sprite);
    const middle = size / unit / 2;
    disc(on, { x: middle, y: middle }, radius, color);
    on.globalCompositeOperation = 'source-atop';
    if (craters)
        for (const [x, y, part] of [
            [-0.35, 0.25, 0.24],
            [0.38, 0.4, 0.17],
            [0.25, -0.35, 0.2],
        ])
            disc(
                on,
                { x: middle + x * radius, y: middle + y * radius },
                part * radius,
                'rgba(20, 16, 60, 0.22)',
            );
    const shade = on.createRadialGradient(
        size * 0.36,
        size * 0.32,
        0,
        size * 0.36,
        size * 0.32,
        size * 0.72,
    );
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    shade.addColorStop(0.4, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(1, 'rgba(10, 8, 50, 0.6)');
    on.fillStyle = shade;
    on.fillRect(0, 0, size, size);
    return sprite;
}

/** Paints the sky, the patches and the holes of the table being played. */
function paintSpace() {
    space.width = canvas.width;
    space.height = canvas.height;
    const on = brush(space);
    on.fillStyle = '#181c40';
    on.fillRect(0, 0, space.width, space.height);
    for (let i = 0; i < 90; i++) {
        // Scattered evenly, and the same at every size.
        const at = {
            x: ((i * 0.7549) % 1) * width,
            y: ((i * 0.5698) % 1) * height,
        };
        disc(on, at, 0.03 + (i % 4) * 0.015, 'rgba(220, 226, 255, 0.5)');
    }
    for (const { kind, at } of tables[table].spec.spawns) {
        const radius = radii.get(kind) ?? 1;
        if (kind === 'sand') {
            disc(on, at, radius, 'rgba(214, 160, 92, 0.42)');
            for (let i = 0; i < 40; i++) {
                const far = Math.sqrt((i + 0.5) / 40) * (radius - 0.2);
                const angle = i * 2.4;
                const grain = {
                    x: at.x + Math.cos(angle) * far,
                    y: at.y + Math.sin(angle) * far,
                };
                disc(on, grain, 0.09, 'rgba(255, 214, 150, 0.6)');
            }
        }
        if (kind === 'ice') {
            disc(on, at, radius, 'rgba(130, 214, 255, 0.3)');
            on.lineWidth = 0.1 * unit;
            on.strokeStyle = 'rgba(225, 247, 255, 0.55)';
            for (const shift of [-0.9, 0, 0.9]) {
                on.beginPath();
                on.moveTo((at.x + shift - 0.7) * unit, (at.y + 0.9) * unit);
                on.lineTo((at.x + shift + 0.7) * unit, (at.y - 0.9) * unit);
                on.stroke();
            }
        }
        if (kind !== 'hole') continue;
        const { x, y } = at;
        const glow = on.createRadialGradient(
            x * unit,
            y * unit,
            radius * 0.5 * unit,
            x * unit,
            y * unit,
            radius * 1.25 * unit,
        );
        glow.addColorStop(0, '#04040c');
        glow.addColorStop(0.6, '#04040c');
        glow.addColorStop(0.75, '#7d5cff');
        glow.addColorStop(1, 'rgba(125, 92, 255, 0)');
        disc(on, at, radius * 1.25, glow);
    }
}

function resize(size: number) {
    unit = size;
    paintSpace();
    const ball = radii.get('moon') ?? 1;
    sprites = new Map([
        ['comet', paintBall(ball, '#fff3c4', false)],
        ...MOON_COLORS.map((color, index): [string, HTMLCanvasElement] => [
            `moon${index}`,
            paintBall(ball, color, true),
        ]),
    ]);
}

function star({ at, radius }: Entity, tick: number) {
    g.save();
    g.translate(at.x * unit, at.y * unit);
    g.rotate(tick * 0.06);
    g.beginPath();
    for (let i = 0; i < 16; i++) {
        const reach =
            radius * (i % 2 ? 0.62 : 1.05 + 0.1 * Math.sin(tick * 0.5));
        const angle = (i * Math.PI) / 8;
        g.lineTo(
            Math.cos(angle) * reach * unit,
            Math.sin(angle) * reach * unit,
        );
    }
    g.closePath();
    g.fillStyle = '#ff5d4d';
    g.fill();
    g.beginPath();
    g.arc(0, 0, radius * 0.45 * unit, 0, Math.PI * 2);
    g.fillStyle = '#ffe08a';
    g.fill();
    g.restore();
}

function flower(at: Point, radius: number, tick: number) {
    const open = radius * (0.62 + 0.05 * Math.sin(tick * 0.3));
    for (let i = 0; i < 5; i++) {
        const angle = (i / 5) * Math.PI * 2 + tick * 0.02;
        const petal = {
            x: at.x + Math.cos(angle) * open,
            y: at.y + Math.sin(angle) * open,
        };
        disc(g, petal, radius * 0.45, '#ff8fd0');
    }
    disc(g, at, radius * 0.42, '#fff0a8');
}

function drawRing(at: Point, radius: number, color: string, wide = 0.14) {
    g.beginPath();
    g.arc(at.x * unit, at.y * unit, radius * unit, 0, Math.PI * 2);
    g.lineWidth = wide * unit;
    g.strokeStyle = color;
    g.stroke();
}

function draw(frame: Frame) {
    const { entities, tick, seconds, flick } = frame;
    g.clearRect(0, 0, canvas.width, canvas.height);
    const ready = page.snapshot().state === 'aim' && !flick;
    for (const entity of entities) {
        const { id, kind, at, radius } = entity;
        if (kind === 'nova') star(entity, tick);
        if (kind === 'bloom') flower(at, radius, tick);
        if (kind === 'spring') {
            disc(g, at, radius, '#2b7d74');
            drawRing(at, radius * 0.8, '#6ff0d2');
            disc(g, at, radius * 0.35, '#6ff0d2');
        }
        const sprite = sprites.get(
            kind === 'moon' ? `moon${id % MOON_COLORS.length}` : kind,
        );
        if (sprite) {
            // Painted at a ball's own size, which a bloom changes for a while.
            const size = (sprite.width * radius) / (radii.get(kind) ?? radius);
            g.drawImage(
                sprite,
                at.x * unit - size / 2,
                at.y * unit - size / 2,
                size,
                size,
            );
        }
        if (kind !== 'comet') continue;
        if (ready)
            drawRing(
                at,
                radius + 0.4 + 0.15 * Math.sin(tick * 0.5),
                '#ffd76a',
                0.1,
            );
        drawAim(g, frame);
    }
    rings = rings.filter((ring) => {
        ring.age += seconds;
        const part = ring.age / ring.seconds;
        if (part >= 1) return false;
        g.globalAlpha = 1 - part;
        drawRing(ring.at, ring.size * Math.sqrt(part), ring.color, 0.3);
        if (ring.points) {
            g.font = `800 ${1.3 * unit}px ui-rounded, system-ui, sans-serif`;
            g.textAlign = 'center';
            g.fillStyle = '#ffd76a';
            // Kept inside the arena, because every hole is in a corner.
            const x = Math.max(2.5, Math.min(width - 2.5, ring.at.x));
            const y = Math.max(3.5, ring.at.y - 1.5) - part;
            g.fillText(ring.points, x * unit, y * unit);
        }
        g.globalAlpha = 1;
        return true;
    });
    return rings.length > 0;
}

function showText({ counters }: GameSnapshot) {
    find('flicks').textContent = `Flicks ${counters.flicks}`;
    find('moons').textContent = `Moons ${counters.moons}/${moons()}`;
    find('score').textContent = `Score ${counters.score}`;
}

function ticked(before: GameSnapshot, after: GameSnapshot) {
    const left = new Set(after.entities.map(({ id }) => id));
    const sunk = before.entities.filter(
        ({ id, kind }) => kind === 'moon' && !left.has(id),
    );
    let chain = after.counters.chain - sunk.length;
    for (const { id, kind, at } of before.entities) {
        if (left.has(id) || kind === 'blast') continue;
        const nova = kind === 'nova';
        const color = RING_COLORS[kind] ?? '#ff6b6b';
        if (kind === 'moon') chain++;
        rings.push({
            at,
            age: 0,
            seconds: kind === 'moon' ? 1.2 : 0.5,
            points: kind === 'moon' ? `+${chain * 100}` : '',
            size: nova ? radii.get('blast') ?? 4 : 2.4,
            color,
        });
    }
    showText(after);
}

const HOW = `Pull back and let go to flick the comet. Knock every moon into a black hole. Sink several with one flick and each scores more. You have ${FLICKS} flicks, and each moon gives one back.`;

function changed(phase: Phase) {
    const now = page.snapshot();
    const { status, counters } = now;
    showText(now);
    screen.changed(phase);
    if (phase !== 'over') return;
    const next = tables[table + 1];
    const record = best();
    const won = status === 'won';
    if (won && counters.score > record) saveBest(counters.score);
    screen.show(
        won
            ? {
                  title: next ? 'All down!' : 'Every table cleared!',
                  text: `${counters.score} points.`,
                  note:
                      counters.score > record
                          ? 'Your best on this table!'
                          : `Your best here is ${record}.`,
                  actions: [
                      {
                          label: next ? `Next: ${next.name}` : 'Play again',
                          press() {
                              table = (table + 1) % tables.length;
                              paintSpace();
                              begin();
                          },
                      },
                      ...(next
                          ? [{ label: 'Play this one again', press: begin }]
                          : []),
                  ],
                  ends: true,
              }
            : {
                  title: 'Out of flicks',
                  text: `You sank ${counters.moons} of ${moons()} moons.`,
                  actions: [{ label: 'Try again', press: begin }],
                  ends: true,
              },
    );
}

const page = play(tables[table].spec, {
    canvas,
    surface: document.body,
    ticksPerSecond: TICKS_PER_SECOND,
    flick: { command: 'flick', reach: REACH },
    resize,
    draw,
    ticked,
    changed,
});
/** Plays this table from its first flick. */
function begin() {
    rings = [];
    page.start(tables[table].spec);
}
const screen = createScreen({
    title: 'Pocket Comet',
    cabinet: {
        panel: '#5561c4',
        trim: '#0d1026',
        marquee: '#ffe9a0',
        buttons: ['#e5485a', '#ffd76a'],
    },
    sticks: 0,
    stage: find('stage'),
    shape: width / height,
    status: find('status'),
    togglePause: page.togglePause,
    startOver: begin,
    paused: () => ({ text: HOW }),
});
showText(page.snapshot());
screen.show({
    title: 'Pocket Comet',
    text: HOW,
    actions: [{ label: 'Start', press: begin }],
});
