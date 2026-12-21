import { createSimulation } from '../src/gamespec/simulation';
import { game } from '#game-definition';

function required<T>(value: T | null): T {
    if (value === null) throw new Error('Missing scaffold element or canvas context');
    return value;
}
const sim = createSimulation(game.spec);
const canvas = required(document.querySelector('canvas'));
const ctx = required(canvas.getContext('2d'));
const status = required(document.querySelector('output'));
const start = required(document.querySelector('button'));
required(document.querySelector('h1')).textContent = game.title;
required(document.querySelector('#instructions')).textContent = game.instructions;
document.title = game.title;
const { width, height } = game.spec.arena;
canvas.width = 600;
canvas.height = Math.round(600 * height / width);
canvas.style.aspectRatio = `${width} / ${height}`;
let pointer: { x: number; y: number } | null = null;
let running = false;
function draw() {
    const s = sim.snapshot();
    const sx = canvas.width / width;
    const sy = canvas.height / height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const e of s.entities) {
        ctx.beginPath();
        ctx.fillStyle = game.colors[e.kind] ?? '#888';
        ctx.ellipse(e.at.x * sx, e.at.y * sy, e.radius * sx, e.radius * sy, 0, 0, Math.PI * 2);
        ctx.fill();
    }
    const counters = Object.entries(s.counters).map(([key, value]) => `${key}: ${value}`);
    status.textContent = [`Tick ${s.tick}`, ...counters, s.state, s.status].filter(Boolean).join(' · ');
}
function steer(e: PointerEvent) {
    if (!running) return;
    const r = canvas.getBoundingClientRect();
    pointer = {
        x: (e.clientX - r.left) / r.width * width,
        y: (e.clientY - r.top) / r.height * height,
    };
}
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); steer(e); });
canvas.addEventListener('pointermove', e => { if (e.buttons) steer(e); });
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(name, () => { pointer = null; });
start.addEventListener('click', () => {
    sim.reset(); pointer = null; running = true; start.textContent = 'Restart'; draw();
});
setInterval(() => {
    if (!running) return;
    const s = sim.step(pointer);
    if (s.status !== 'running') running = false;
    draw();
}, 1000 / 12);
draw();
