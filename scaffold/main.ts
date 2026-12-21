import { createSimulation } from '../src/gamespec/simulation';
import { collectionExample } from '../src/gamespec/examples';

const sim = createSimulation(collectionExample);
const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
const status = document.querySelector('output')!;
let pointer: { x: number; y: number } | null = null;
function draw() {
    const s = sim.snapshot();
    const scale = canvas.width / collectionExample.arena.width;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const colors: Record<string, string> = { cursor: '#3ca8ff', coin: '#e8ac26', sprite: '#ed6475' };
    for (const e of s.entities) {
        ctx.beginPath();
        ctx.fillStyle = colors[e.kind] ?? '#888';
        ctx.arc(e.at.x * scale, e.at.y * scale, e.radius * scale, 0, Math.PI * 2);
        ctx.fill();
    }
    status.textContent = `Tick ${s.tick} · Coins ${s.counters.coins} · ${s.status}`;
}
function steer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer = {
        x: (e.clientX - r.left) / r.width * collectionExample.arena.width,
        y: (e.clientY - r.top) / r.height * collectionExample.arena.height,
    };
}
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); steer(e); });
canvas.addEventListener('pointermove', e => { if (e.buttons) steer(e); });
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(name, () => { pointer = null; });
document.querySelector('button')!.addEventListener('click', () => { sim.reset(); pointer = null; draw(); });
setInterval(() => { sim.step(pointer); draw(); }, 1000 / 12);
draw();
