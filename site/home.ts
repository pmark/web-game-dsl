/** Runs the homepage's example, with the rules up to the step that is open. */
import { paintSprites } from '../demos/tinderbox/sprites';
import { type Frame, play } from '../src/gamespec/play';
import { bot } from './home-bot';
import { TICKS_PER_SECOND, gameAt, steps } from './home-rules';

function find<T extends Element>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) throw new Error(`The page has no ${selector}`);
    return found;
}
const canvas = find<HTMLCanvasElement>('#game');
const output = find<HTMLOutputElement>('output');
const pause = find<HTMLButtonElement>('#pause');
const buttons = [...document.querySelectorAll('.steps button')];
const context = canvas.getContext('2d');
if (!context) throw new Error('No canvas');

const { width, height } = gameAt(0).arena;
canvas.style.aspectRatio = `${width} / ${height}`;

/** How long the end of a run stays up before the next one. */
const BETWEEN_MS = 1400;
/** Which of Tinderbox's pictures each kind has, from the ground up. */
const LOOKS = [
    ['torch', 'brazier'],
    ['coin', 'gold'],
    ['slime', 'slime'],
    ['fox', 'fox'],
    ['hero', 'hero'],
];

let pictures: ReturnType<typeof paintSprites> = new Map();
let step = 0;
/** The bot comes back once nobody has steered for this long. */
const IDLE_MS = 4000;
let steeredAt = Number.NEGATIVE_INFINITY;
let holding = false;
const taken = () => holding || performance.now() - steeredAt < IDLE_MS;
/** Paused by the button, so scrolling back doesn't start it again. */
let stopped = matchMedia('(prefers-reduced-motion: reduce)').matches;
let visible = false;
/** This page pauses or resumes now, and not somebody with the P key. */
let settling = false;
let next: ReturnType<typeof setTimeout> | undefined;

function draw({ entities, unit, tick }: Frame) {
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const put = (
        name: string,
        { x, y }: Readonly<{ x: number; y: number }>,
        size = 1,
    ) => {
        const picture = pictures.get(name);
        if (!picture) return;
        const wide = picture.width * size;
        const high = picture.height * size;
        context.drawImage(
            picture,
            x * unit - wide / 2,
            y * unit - high / 2,
            wide,
            high,
        );
    };
    for (const [kind, name] of LOOKS)
        for (const entity of entities) {
            if (entity.kind !== kind) continue;
            const { at, id, statuses } = entity;
            put(name, at);
            if (kind !== 'torch' && !statuses?.includes('burning')) continue;
            const flicker = 1 + 0.12 * Math.sin(tick * 1.1 + id);
            put('smallGlow', at, 1.5);
            put('flame', { x: at.x, y: at.y - 0.6 }, flicker);
        }
}

function show() {
    const { counters, status } = run.snapshot();
    const ends = { won: 'You win!', lost: 'Caught!', running: '' };
    output.textContent = ends[status] || `${counters.coins} of 5 coins`;
    pause.textContent = run.phase() === 'playing' ? 'Pause' : 'Play';
}

// The rest of the page still scrolls with the arrow keys, and zooms with a pinch.
addEventListener(
    'keydown',
    (event) => {
        if (!event.key.startsWith('Arrow')) return;
        if (document.activeElement === canvas) steeredAt = performance.now();
        else event.stopPropagation();
    },
    { capture: true },
);
addEventListener(
    'gesturestart',
    (event) => {
        if (event.target !== canvas) event.stopPropagation();
    },
    { capture: true },
);

const run = play(gameAt(0), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'hero',
    bot: (now) => (taken() ? undefined : bot(now)),
    resize(unit) {
        pictures = paintSprites(
            new Map([
                ['hero', 1],
                ['slime', 0.9],
                ['fox', 0.8],
                ['brazier', 1],
                ['gold', 0.7],
            ]),
            unit,
            {
                gold(g) {
                    g.beginPath();
                    g.arc(0, 0, 0.92, 0, Math.PI * 2);
                    g.fillStyle = '#ffc83d';
                    g.fill();
                    g.lineWidth = 0.18;
                    g.strokeStyle = '#8a4b12';
                    g.stroke();
                    g.fillStyle = '#ffe9a8';
                    g.fillRect(-0.16, -0.5, 0.32, 1);
                },
            },
        );
    },
    draw,
    ticked: () => show(),
    changed(phase) {
        if (phase === 'over') next = setTimeout(begin, BETWEEN_MS);
        else if (!settling && !document.hidden && phase !== 'ready') {
            stopped = phase === 'paused';
            queueMicrotask(settle);
        }
    },
});
run.subscribe(show);

function begin() {
    clearTimeout(next);
    run.load(gameAt(step));
    settle();
}

/** Plays only while somebody can see it. */
function settle() {
    const wanted = visible && !document.hidden && !stopped;
    const phase = run.phase();
    settling = true;
    if (wanted && phase === 'ready') run.start();
    else if (wanted ? phase === 'paused' : phase === 'playing')
        run.togglePause();
    settling = false;
    show();
}

canvas.addEventListener('pointerdown', () => {
    holding = true;
    steeredAt = performance.now();
});
canvas.addEventListener('pointermove', () => {
    steeredAt = performance.now();
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(end, () => {
        holding = false;
    });
pause.addEventListener('click', () => {
    stopped = run.phase() === 'playing';
    if (run.phase() === 'over') begin();
    else settle();
});
document.addEventListener('visibilitychange', settle);
new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    settle();
}).observe(canvas);

function open(chosen: number) {
    step = chosen;
    buttons.forEach((button, i) => {
        button.setAttribute('aria-expanded', String(i === chosen));
        button.closest('li')?.classList.toggle('in', i <= chosen);
    });
    stopped = false;
    begin();
}
buttons.forEach((button, i) => {
    button.addEventListener('click', () => {
        // The step above closes, so hold what was tapped where it was.
        const { top } = button.getBoundingClientRect();
        open(i);
        scrollBy({
            top: button.getBoundingClientRect().top - top,
            behavior: 'instant',
        });
    });
});
if (buttons.length !== steps.length) throw new Error('A step has no button');
