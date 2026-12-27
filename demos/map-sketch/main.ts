import { describeMap } from '../../src/gamespec/map.js';
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { TICKS_PER_SECOND, game, legend, rows } from './game.js';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
/** Ground and walls never move, so they are painted once per map. */
const ground = find<HTMLCanvasElement>('ground');
const drawing = find<HTMLTextAreaElement>('drawing');
const go = find<HTMLButtonElement>('go');
const context = canvas.getContext('2d');
const under = ground.getContext('2d');
if (!context || !under) throw new Error('No 2D canvas context');
const g = context;
const u = under;

let drawn: readonly string[] = rows;
let unit = 1;

function disc(
    on: CanvasRenderingContext2D,
    at: Point,
    r: number,
    fill: string,
) {
    on.fillStyle = fill;
    on.beginPath();
    on.arc(at.x * unit, at.y * unit, r * unit, 0, Math.PI * 2);
    on.fill();
}

function paintGround() {
    ground.width = canvas.width;
    ground.height = canvas.height;
    u.fillStyle = '#e9dcbc';
    u.fillRect(0, 0, ground.width, ground.height);
    drawn.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            const at = { x: x + 0.5, y: y + 0.5 };
            if (letter === '~') disc(u, at, 0.62, '#7f9a5b');
            if (letter !== '#') return;
            u.fillStyle = '#2f5d50';
            u.fillRect(x * unit, y * unit, unit + 1, unit + 1);
            if (drawn[y + 1]?.[x] !== '#') {
                u.fillStyle = '#1f4239';
                u.fillRect(x * unit, (y + 0.7) * unit, unit + 1, unit * 0.3);
            }
        }),
    );
}

function draw({ entities, tick }: Frame) {
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (const { kind, at, id, statuses } of entities) {
        if (kind === 'gem') {
            const r = 0.36 * unit;
            const x = at.x * unit;
            const y = (at.y + Math.sin(tick / 4 + id) * 0.06) * unit;
            g.fillStyle = '#2a7fd4';
            g.beginPath();
            g.moveTo(x, y - r);
            g.lineTo(x + r * 0.8, y);
            g.lineTo(x, y + r);
            g.lineTo(x - r * 0.8, y);
            g.fill();
        }
        if (kind === 'fire') {
            const flicker = Math.sin(tick + id) * 0.04;
            disc(g, at, 0.46, '#5a3a35');
            disc(g, at, 0.32 + flicker, '#f0732f');
            disc(g, at, 0.17 - flicker, '#ffd166');
        }
        if (kind === 'beetle') {
            disc(
                g,
                at,
                0.4,
                statuses?.includes('burning') ? '#f0732f' : '#5b2a55',
            );
            disc(g, { x: at.x - 0.14, y: at.y - 0.1 }, 0.08, '#fff');
            disc(g, { x: at.x + 0.14, y: at.y - 0.1 }, 0.08, '#fff');
        }
        if (kind === 'hero') {
            disc(g, at, 0.42, '#fff');
            disc(g, at, 0.34, '#d8344a');
        }
    }
}

const status = () => {
    const { gems, hearts } = page.snapshot().counters;
    find('score').textContent = `${'♥'.repeat(
        Math.max(0, hearts),
    )}  ${gems} gems left`;
};

function changed(phase: Phase) {
    find('cover').hidden = phase === 'playing';
    again.show(phase === 'playing' || phase === 'paused');
    const result = page.snapshot().status;
    find('title').textContent =
        result === 'won'
            ? 'Every gem found!'
            : result === 'lost'
              ? 'Out of hearts'
              : 'Map Sketch';
    go.textContent = phase === 'over' ? 'Play again' : 'Play';
    status();
}

const page = play(game(rows), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'hero',
    resize: (size) => {
        unit = size;
        paintGround();
    },
    draw,
    ticked: status,
    changed,
});

const again = createStartOver(find('top'), () => page.start());

function redraw() {
    const next = drawing.value.trimEnd().split('\n');
    const report = find('report');
    try {
        const spec = game(next);
        page.load(spec);
        drawn = next;
        // The canvas follows its frame, and repaints the ground, if this changes.
        find('stage').style.setProperty(
            '--ratio',
            `${spec.arena.width / spec.arena.height}`,
        );
        paintGround();
        report.textContent = describeMap(
            { rows: next, legend },
            { from: 'P', blocks: ['#'] },
        );
        report.className = '';
    } catch (error) {
        report.textContent =
            error instanceof Error ? error.message : String(error);
        report.className = 'bad';
    }
}

go.addEventListener('click', () => {
    if (page.snapshot().status === 'running' && page.snapshot().tick > 0)
        page.togglePause();
    else page.start();
});
drawing.addEventListener('input', redraw);
// Keys typed into the map are letters, not steering or pause.
drawing.addEventListener('keydown', (event) => event.stopPropagation());
find('reset').addEventListener('click', () => {
    drawing.value = rows.join('\n');
    redraw();
});
drawing.value = rows.join('\n');
drawing.rows = rows.length + 1;
redraw();
