import { describeMap } from '../../src/gamespec/map.js';
import { type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import { drawThings, paintGround } from './art.js';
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

function repaint() {
    ground.width = canvas.width;
    ground.height = canvas.height;
    paintGround(u, drawn, unit);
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
        repaint();
    },
    draw: (frame) => drawThings(g, frame),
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
        repaint();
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
