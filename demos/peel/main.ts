import { clock } from '../../src/gamespec/menu';
import { openRecord } from '../../src/gamespec/record';
import { createScreen } from '../../src/gamespec/screen';
import { createSounds } from '../../src/gamespec/sound';
import type { GameSpec } from '../../src/gamespec/spec';
import { touchLikeApp } from '../../src/gamespec/touch';
import { createBot } from './bot';
import { createLook } from './look';
import { ORANGE, TICKS, createPeel } from './peel';
import { starsFor } from './stars';

const find = <T extends Element>(id: string) =>
    document.getElementById(id) as unknown as T;
const stage = find<HTMLElement>('stage');
const canvas = find<HTMLCanvasElement>('arena');
const grip = find<SVGElement>('grip');
const pull = find<SVGElement>('pull');
const guide = find<SVGElement>('guide');
const asked = new URLSearchParams(location.search);
const autoplay = asked.has('autoplay');

/** How near a finger has to be to loose skin, in CSS pixels. */
const REACH = 46;
/** How far off the fruit the hand lifts the skin, in ball radii. */
const LIFT = 1.45;
/** Skin off before the hand that shows how to pull goes away. */
const LEARNED = 0.09;

const silent: GameSpec = {
    version: 1,
    arena: { width: 1, height: 1 },
    counters: {},
    kinds: [{ id: 'orange', radius: 0.1 }],
    spawns: [],
    contacts: [],
    outcomes: [],
};
const sounds = createSounds(silent, {
    sounds: {
        rip: { wave: 'noise', notes: [2600], slide: 0.5, seconds: 0.05, volume: 0.13 },
        tear: { wave: 'noise', notes: [1300], slide: 0.4, seconds: 0.07, volume: 0.22 },
        split: [
            { wave: 'noise', notes: [900], slide: 0.25, seconds: 0.22, volume: 0.5 },
            { wave: 'sine', notes: [190], slide: 0.4, seconds: 0.2, volume: 0.5 },
        ],
        grab: { wave: 'sine', notes: [330], slide: 1.5, seconds: 0.06, volume: 0.2 },
        bare: { wave: 'triangle', notes: [523, 659, 784, 1047], seconds: 0.55, volume: 0.35 },
    },
    cues: [],
});

type Best = Readonly<{ version: 1; seconds: number; pieces: number }>;
const record = openRecord('peel');
function readBest(): Best | undefined {
    const best = record.read() as Best | undefined;
    return best?.version === 1 ? best : undefined;
}

/** `?best` is for taking pictures. It looks its best however slow that is, and holds still after so many ticks. */
const pose = asked.has('best') ? 200 : Infinity;
const look = createLook(canvas, asked.has('best'));
const skin = look.plain ? { ...ORANGE, detail: 8 } : ORANGE;
let peel = createPeel(skin, 1);
let bot = createBot(peel, 2.4);
let phase: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
/** The clock waits for the first pull. */
let started = -1;
let finger: { id: number; x: number; y: number; lift: number } | undefined;
let shown = '';
let quiet = 0;

const screen = createScreen({
    title: 'Peel',
    cabinet: {
        panel: '#e98a2b',
        trim: '#2a1710',
        marquee: '#ffe9c2',
        buttons: ['#3f7d3a', '#fff0d0'],
    },
    sticks: 0,
    stage,
    shape: () => (innerWidth > innerHeight ? 1.2 : 0.78),
    status: find<HTMLElement>('status'),
    togglePause() {
        change(phase === 'paused' ? 'playing' : 'paused');
    },
    startOver: begin,
    sounds,
    paused: () => ({ content: cards() }),
});

function change(to: typeof phase) {
    phase = to;
    letGo();
    screen.changed(to);
}

const picture = (inside: string) =>
    `<svg viewBox="0 0 80 62" aria-hidden="true">${inside}</svg>`;
const HAND = guide.innerHTML;
const ball = '<circle cx="34" cy="38" r="20" fill="#ff9a2e" stroke="#ffd9a0" />';
/** How to play, for people who don't read. */
function cards() {
    const list = document.createElement('ul');
    list.className = 'cards';
    list.innerHTML = [
        [
            `${ball}<path d="M22 24C26 8 42 4 54 12c-8 2-12 8-13 14z" fill="#ffe9c2" stroke="#ff9a2e" /><g transform="translate(46 8) scale(1.25)" fill="#fff6e6" stroke="#4a2412" stroke-width="1.2">${HAND}</g>`,
            'Pull it off',
        ],
        [
            `<g stroke-width="7"><circle cx="40" cy="31" r="21" stroke="#5b3a28" /><circle cx="40" cy="31" r="21" stroke="#ff4a26" pathLength="100" stroke-dasharray="88 100" transform="rotate(-90 40 31)" /></g><path d="M41 18l-7 11 10 3-6 12" stroke="#ffe9c2" stroke-width="4" />`,
            'Red ring? Slow',
        ],
        [
            '<path d="M12 20C32 4 62 14 66 44c-10-2-14 4-18 12C46 34 32 26 12 32z" fill="#ff9a2e" stroke="#ffe3b3" /><path d="M29 41l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#ffc22e" stroke="#fff0b8" stroke-width="1" />',
            'Big pieces',
        ],
    ]
        .map(([inside, words]) => `<li>${picture(inside)}${words}</li>`)
        .join('');
    return list;
}

function begin() {
    // Another orange each time, with its weak spots somewhere else.
    peel = createPeel(skin, autoplay ? 3 : 1 + Math.floor(Math.random() * 1e6));
    bot = createBot(peel, 2.4);
    turn[0] = turn[1] = 0;
    look.reset(peel);
    started = -1;
    shown = '';
    tell();
    change('playing');
}

function finish() {
    tell();
    const seconds = (peel.ticks() - started) / TICKS;
    const pieces = peel.pieces();
    const best = readBest();
    const stars = starsFor(seconds, pieces);
    const record_ = !best || seconds < best.seconds;
    if (record_ && !autoplay) record.write({ version: 1, seconds, pieces });
    change('over');
    sounds.play('bare');
    const row = document.createElement('div');
    row.className = 'stars';
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', `${stars} of 3 stars`);
    row.innerHTML = [0, 1, 2]
        .map(
            (n) =>
                `<svg viewBox="0 0 24 24" class="${
                    n < stars ? 'won' : ''
                }"><path d="M12 2.500l2.900 6.200 6.700.8-5 4.600 1.400 6.700L12 17.400 6 20.800l1.400-6.700-5-4.600 6.700-.8z" /></svg>`,
        )
        .join('');
    screen.show({
        title: 'All peeled!',
        content: row,
        lines: [
            ['Time', clock(seconds)],
            ['Pieces', String(pieces)],
            ...(best ? [['Best', clock(best.seconds)] as const] : []),
        ],
        note: record_ && best ? 'New best!' : undefined,
        actions: autoplay ? [] : [{ label: 'Next', press: begin }],
        ends: true,
    });
    const over = peel;
    if (autoplay)
        setTimeout(() => {
            if (peel === over) begin();
        }, 3000);
}

/** Updates the numbers above the game, when one changed. */
function tell() {
    const seconds = started >= 0 ? (peel.ticks() - started) / TICKS : 0;
    const done = Math.floor(peel.done() * 100);
    const now = [clock(seconds), `${done}%`, String(peel.pieces())];
    if (now.join() === shown) return;
    shown = now.join();
    for (const [n, id] of ['time', 'done', 'pieces'].entries()) {
        const part = find<HTMLElement>(id);
        (part.querySelector('b') as HTMLElement).textContent = now[n];
        part.setAttribute('aria-label', `${['Time', 'Peeled', 'Pieces'][n]}: ${now[n]}`);
    }
    find<SVGElement>('ring').setAttribute('stroke-dasharray', `${done} 100`);
}

/** Where a finger is on the game, from -1 to 1 each way. */
let box = canvas.getBoundingClientRect();
const place = (event: PointerEvent) => [
    ((event.clientX - box.left) / box.width) * 2 - 1,
    1 - ((event.clientY - box.top) / box.height) * 2,
];

function letGo() {
    finger = undefined;
    peel.letGo();
}
touchLikeApp(stage);
stage.addEventListener('pointerdown', (event) => {
    if (phase !== 'playing' || finger || autoplay) return;
    torn = false;
    box = canvas.getBoundingClientRect();
    // Synthetic and lost pointers can't be captured.
    if (event.isTrusted) stage.setPointerCapture(event.pointerId);
    const [x, y] = place(event);
    finger = { id: event.pointerId, x, y, lift: 0 };
    const cell = look.pick(x, y, REACH);
    if (cell < 0) return;
    finger.lift = peel.at[cell * 3 + 2];
    if (!peel.grab(cell)) return;
    sounds.play('grab');
    if (started < 0) started = peel.ticks();
});
stage.addEventListener('pointermove', (event) => {
    if (finger?.id !== event.pointerId) return;
    const [x, y] = place(event);
    // A finger that holds no skin turns the orange.
    if (!peel.holding() && phase === 'playing' && !torn) {
        const dx = (x - finger.x) * (box.width / box.height);
        const dy = y - finger.y;
        turn[0] += dx * 2.2;
        turn[1] += dy * 2.2;
    }
    finger.x = x;
    finger.y = y;
});
/** How far the orange still has to turn after a finger, sideways and up. It eases there, however rarely a phone reports touches. */
const turn: [number, number] = [0, 0];
/** A piece came off in this finger. It has to let go before it can turn the orange. */
let torn = false;
for (const type of ['pointerup', 'pointercancel'] as const)
    stage.addEventListener(type, (event) => {
        if (finger?.id !== event.pointerId) return;
        torn = false;
        letGo();
    });
addEventListener('blur', () => {
    torn = false;
    letGo();
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden && phase === 'playing') change('paused');
});

function step() {
    if (autoplay) {
        if (started < 0 && peel.holding()) started = peel.ticks();
        bot();
    }
    const held = peel.holding();
    const far = Math.hypot(...turn);
    if (far > 0.001 && !held) {
        peel.rollBy([-turn[1], turn[0], 0], far * 0.25);
        turn[0] *= 0.75;
        turn[1] *= 0.75;
    } else turn[0] = turn[1] = 0;
    if (finger && held) {
        finger.lift += (LIFT - finger.lift) * 0.09;
        peel.pull(look.reach(finger.x, finger.y, finger.lift));
    }
    let peeled = 0;
    let tears = 0;
    for (const news of peel.tick()) {
        if (news === 'peel') peeled++;
        if (news === 'tear') tears++;
        if (news === 'piece') {
            sounds.play('split');
            if (!autoplay) navigator.vibrate?.(35);
        }
        if (news === 'bare') return true;
    }
    if (held && !peel.holding() && finger) torn = true;
    // One crackle for a few cells, or a fast pull would roar.
    if (quiet > 0) quiet--;
    else if (tears || peeled) {
        sounds.play(tears ? 'tear' : 'rip');
        quiet = 3;
    }
    return false;
}

/** Kept up to date here, because asking the page in each frame makes it lay itself out again. */
let size = { width: 0, height: 0 };
new ResizeObserver(([entry]) => {
    size = entry.contentRect;
}).observe(stage);

/** The ring around the finger, and the hand that shows what to do. */
function point(now: number) {
    const holds = peel.holding() && phase === 'playing';
    grip.toggleAttribute('hidden', !holds);
    const { width, height } = size;
    if (holds) {
        const [x, y] = finger ? [finger.x, finger.y] : look.seen(peel.held());
        const tension = peel.tension();
        grip.style.transform = `translate(${((x + 1) / 2) * width}px, ${((1 - y) / 2) * height}px)`;
        pull.setAttribute('stroke-dasharray', `${tension * 100} 100`);
        pull.setAttribute('stroke', tension > 0.92 ? '#ff3b1f' : tension > 0.75 ? '#ffb02e' : '#fff0d0');
        grip.classList.toggle('hot', tension > 0.92);
    }
    const teach = phase === 'playing' && !autoplay && !peel.holding() && peel.done() < LEARNED;
    guide.toggleAttribute('hidden', !teach);
    if (!teach) return;
    // Takes the loosest corner and pulls it down over the fruit, again and again.
    let top = -1;
    for (const i of peel.loose())
        if (top < 0 || peel.at[i * 3 + 1] > peel.at[top * 3 + 1]) top = i;
    if (top < 0) return;
    const [x, y] = look.seen(top);
    const part = (now / 1900) % 1;
    const gone = Math.min(1, part * 1.4) ** 2 * 0.75;
    guide.style.transform = `translate(${((x + 1) / 2) * width}px, ${((1 - y + gone) / 2) * height}px)`;
    guide.style.opacity = String(Math.min(1, part * 8, (1 - part) * 5));
}

let last = performance.now();
let owed = 0;
/** How the bare fruit turns, to be looked at. */
let proud = 0;
function frame(now: number) {
    requestAnimationFrame(frame);
    // A phone too slow for 30 frames a second plays slower, as catching up would make it worse.
    const real = (now - last) / 1000;
    const seconds = Math.min(2 / TICKS, real);
    last = now;
    if (phase === 'paused' || peel.ticks() > pose) return;
    if (phase === 'playing' || phase === 'over') {
        // A display close to 60 Hz gets one tick for each frame, so nothing stutters.
        owed += Math.abs(seconds * TICKS - 1) < 0.2 ? 1 / TICKS : seconds;
        for (; owed >= 0.99 / TICKS; owed -= 1 / TICKS) {
            if (phase === 'over') {
                peel.tick();
                proud = Math.min(0.6, proud + 0.02);
                peel.rollBy([0.15, 1, 0], proud / TICKS);
            } else if (step()) finish();
        }
    }
    if (phase === 'playing') {
        proud = 0;
        tell();
    }
    point(now);
    look.draw(phase === 'playing' ? real : 0);
}

look.reset(peel);
tell();
if (autoplay) begin();
else
    screen.show({
        title: 'Peel',
        content: cards(),
        actions: [{ label: 'Start', press: begin }],
    });
requestAnimationFrame(frame);
