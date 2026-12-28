import { describeMap } from '../../src/gamespec/map.js';
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { Point } from '../../src/gamespec/spec.js';
import { TICKS_PER_SECOND, game, legend, rows } from './game.js';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
/** Ground and walls never move, so they are painted once per map. */
const ground = find<HTMLCanvasElement>('ground');
/** The map as text, and what an agent reads back from it. It goes in a menu. */
const sketch = document.createElement('div');
sketch.id = 'sketch';
const drawing = document.createElement('textarea');
drawing.wrap = 'off';
drawing.spellcheck = false;
drawing.autocapitalize = 'off';
drawing.setAttribute('aria-label', 'The map');
const report = document.createElement('pre');
report.setAttribute('aria-live', 'polite');
sketch.append(drawing, report);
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
    screen.changed(phase);
    status();
    if (phase !== 'over') return;
    screen.show({
        title:
            page.snapshot().status === 'won'
                ? 'Every gem found!'
                : 'Out of hearts',
        actions: [{ label: 'Play again', press: begin }, edit],
        ends: true,
    });
}

const page = play(game(rows), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    joystick: 'gradual',
    resize: (size) => {
        unit = size;
        paintGround();
    },
    draw,
    ticked: status,
    changed,
});

const begin = () => page.start();
/** Whether the map that is written now can be played. */
let good = true;
const edit = {
    label: 'Change the map',
    press() {
        screen.show({
            title: 'The map is text',
            text: 'Change a letter: # wall, ~ bog, ^ fire, b beetle, g gem, P you, and a dot for floor.',
            content: sketch,
            actions: [
                {
                    label: 'Play this map',
                    press() {
                        // The last map that works is still there.
                        if (good) begin();
                        else edit.press();
                    },
                },
                {
                    label: 'Put the first map back',
                    press() {
                        drawing.value = rows.join('\n');
                        redraw();
                    },
                    stays: true,
                    small: true,
                },
            ],
        });
    },
};
const screen = createScreen({
    title: 'Map Sketch',
    cabinet: {
        panel: '#4f9a72',
        trim: '#17332c',
        marquee: '#f3ead3',
        buttons: ['#d9582f', '#ffd166'],
    },
    stage: find('stage'),
    shape: () => drawn[0].length / drawn.length,
    status: find('status'),
    togglePause: page.togglePause,
    startOver: begin,
    paused: () => ({ actions: [edit] }),
});

function redraw() {
    const next = drawing.value.trimEnd().split('\n');
    try {
        const spec = game(next);
        page.load(spec);
        drawn = next;
        // The canvas follows its frame, and repaints the ground, if this changes.
        screen.fit();
        paintGround();
        report.textContent = describeMap(
            { rows: next, legend },
            { from: 'P', blocks: ['#'] },
        );
        report.className = '';
        good = true;
    } catch (error) {
        report.textContent =
            error instanceof Error ? error.message : String(error);
        report.className = 'bad';
        good = false;
    }
}

drawing.addEventListener('input', redraw);
// Keys typed into the map are letters, not steering or pause.
drawing.addEventListener('keydown', (event) => event.stopPropagation());
drawing.value = rows.join('\n');
drawing.rows = rows.length + 1;
redraw();
screen.show({
    title: 'Map Sketch',
    text: 'Slide your thumb to walk. Collect every gem. Lure beetles through fire, or slow them in the bog.',
    actions: [{ label: 'Play', press: begin }, edit],
});
