/**
 * Cinder Keep page. `game.ts` makes each room and `run.ts` links them. This
 * file shows them, asks for the upgrade and keeps the save.
 */
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { allPowers } from '../tinderbox/game.js';
import { createScene } from '../tinderbox/scene.js';
import { chooseMove, chooseOrder } from './bot.js';
import {
    PRICES,
    ROOMS,
    TICKS_PER_SECOND,
    UNLOCK,
    type Upgrade,
    WAVES,
    fullHealth,
    keepRoom,
    refundFor,
    upgrades,
} from './game.js';
import { ACTIONS, type Action, orderNow, spotFor } from './pads.js';
import { newRun, nextRoom, offers, progress, readSave } from './run.js';
import { extras } from './sprites.js';

const SAVE_KEY = 'cinder-keep';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const cover = find('cover');
const choices = find('choices');
const pauseButton = find<HTMLButtonElement>('pause');
const seedBox = find<HTMLInputElement>('seed');
const settings = new URLSearchParams(location.search);
const autoplay = settings.has('autoplay');

/** Storage can be blocked, and the game should still play. */
function stored(): string | null {
    try {
        return localStorage.getItem(SAVE_KEY);
    } catch {
        return null;
    }
}
let save = readSave(stored());
/** What this run can offer. A new unlock joins from the next run. */
let runSave = save;

function keep(cleared: number) {
    save = progress(save, cleared);
    try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
        // The unlock lasts until the page closes.
    }
}

const freshSeed = () => Math.floor(Math.random() * 1_000_000);
let plan = newRun(freshSeed());
seedBox.value = String(plan.seed);

const boltLook = () =>
    plan.upgrades.includes('ember')
        ? 'hotBolt'
        : plan.upgrades.includes('frost')
          ? 'coldBolt'
          : 'bolt';

// --------------------------------------------------------------------- pads

const buttons = new Map(
    ACTIONS.map((action) => [action, find<HTMLButtonElement>(action)]),
);
/** What each button would act on now, which has a ring. */
let marked = new Map<number, 'change' | 'sell'>();

function ready(action: Action, now = game.snapshot()) {
    const order = phase === 'playing' ? orderNow(now, action) : undefined;
    return order && game.can(order) ? order : undefined;
}

function act(action: Action) {
    const order = ready(action);
    if (order) game.order(order);
}

// --------------------------------------------------------------------- text

function put(id: string, text: string) {
    const element = find(id);
    if (element.textContent !== text) element.textContent = text;
}

/** Runs once per tick: changing text would waste time in every frame. */
function showText(now: GameSnapshot) {
    const hero = now.entities.find(({ kind }) => kind === 'hero');
    const full = fullHealth(plan.upgrades);
    const health = Math.max(0, hero?.health ?? 0);
    put('health', '♥'.repeat(health) + '♡'.repeat(Math.max(0, full - health)));
    find('health').setAttribute('aria-label', `Health ${health} of ${full}`);
    const wave = WAVES.findIndex((state) => state === now.state) + 1;
    put(
        'progress',
        `Room ${plan.room} of ${ROOMS}, wave ${wave || WAVES.length} of ${
            WAVES.length
        }`,
    );
    put('gold', `${now.counters.gold} gold`);
    const sell = spotFor(now, 'sell');
    const pad = spotFor(now, 'build');
    put('sell', sell ? `Sell (+${refundFor(sell.kind)})` : 'Sell');
    put('build', pad || !hero ? `Build (${PRICES.build})` : 'No free pad');
    marked = new Map();
    // Selling comes last, so a totem to upgrade keeps its solid ring.
    for (const [action, button] of buttons) {
        const order = ready(action, now);
        if (button.disabled !== !order) button.disabled = !order;
        if (order && !marked.has(order.target))
            marked.set(order.target, action === 'sell' ? 'sell' : 'change');
    }
}

function showUpgrades() {
    const list = find('upgrades');
    list.replaceChildren(
        ...plan.upgrades.map((id) => {
            const item = document.createElement('li');
            const name = document.createElement('b');
            name.textContent = upgrades[id].name;
            item.append(name, ` ${upgrades[id].about}`);
            return item;
        }),
    );
    find('none').hidden = plan.upgrades.length > 0;
}

function showSave() {
    const { name } = upgrades[UNLOCK.upgrade];
    put(
        'save',
        save.unlocked.includes(UNLOCK.upgrade)
            ? `Unlocked: ${name} can now appear as an upgrade. Best run: ${save.best} of ${ROOMS} rooms.`
            : `Clear room ${UNLOCK.room} to unlock ${name} for later runs. Best run: ${save.best} of ${ROOMS} rooms.`,
    );
}

function button(label: string, about: string, run: () => void) {
    const element = document.createElement('button');
    element.type = 'button';
    const name = document.createElement('b');
    name.textContent = label;
    element.append(name, about);
    element.addEventListener('click', run);
    return element;
}

function showCover(title: string, story: string, options: HTMLButtonElement[]) {
    put('title', title);
    put('story', story);
    choices.replaceChildren(...options);
}

let phase: Phase = 'ready';

function changed(next: Phase) {
    phase = next;
    cover.hidden = next === 'playing' || next === 'paused';
    pauseButton.disabled = !cover.hidden;
    pauseButton.textContent = next === 'paused' ? 'Resume' : 'Pause';
    showText(game.snapshot());
    if (next === 'over') roomOver(game.snapshot());
}

// ----------------------------------------------------------------------- run

function begin(seed: number) {
    plan = newRun(seed);
    runSave = save;
    seedBox.value = String(seed);
    enterRoom();
}

function enterRoom() {
    const next = keepRoom(plan);
    scene.begin(next);
    showUpgrades();
    showSave();
    game.start(next);
}

const again = () => [
    button('New run', 'Different rooms and upgrades', () => begin(freshSeed())),
    button('Same run again', `Seed ${plan.seed}, from room 1`, () =>
        begin(plan.seed),
    ),
];

function roomOver(end: GameSnapshot) {
    if (end.status === 'lost') {
        showCover(
            'Burnt out',
            `You reached room ${plan.room} of ${ROOMS}.`,
            again(),
        );
    } else {
        const known = save.unlocked.length;
        keep(plan.room);
        showSave();
        const news =
            save.unlocked.length > known
                ? ` You unlocked ${
                      upgrades[UNLOCK.upgrade].name
                  } for later runs!`
                : '';
        if (plan.room === ROOMS)
            showCover(
                'The keep is yours!',
                `You cleared all ${ROOMS} rooms.${news}`,
                again(),
            );
        else
            showCover(
                `Room ${plan.room} cleared`,
                `Your hearts and gold come with you. Totems stay behind.${news} Choose one upgrade:`,
                offers(plan, runSave).map((id: Upgrade) =>
                    button(upgrades[id].name, upgrades[id].about, () => {
                        plan = nextRoom(plan, end, id);
                        enterRoom();
                    }),
                ),
            );
    }
    const first = choices.querySelector('button');
    first?.focus({ preventScroll: true });
    if (autoplay) setTimeout(() => first?.click(), 400);
}

function draw(frame: Frame) {
    scene.draw(frame, boltLook());
    const g = canvas.getContext('2d');
    if (!g) return;
    g.lineWidth = 0.14 * frame.unit;
    g.strokeStyle = '#fffbe6';
    for (const { id, at, radius } of frame.entities) {
        const mark = marked.get(id);
        if (!mark) continue;
        g.setLineDash(mark === 'sell' ? [0.4 * frame.unit] : []);
        g.beginPath();
        g.arc(
            at.x * frame.unit,
            at.y * frame.unit,
            radius * 1.35 * frame.unit,
            0,
            Math.PI * 2,
        );
        g.stroke();
    }
    g.setLineDash([]);
}

// Every kind that any upgrade adds, because upgrades arrive without a resize.
const scene = createScene(
    canvas,
    find('floor'),
    keepRoom({ ...plan, upgrades: allPowers }),
    extras,
);

const game = play(keepRoom(plan), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'hero',
    bot: autoplay
        ? (now) => {
              const order = chooseOrder(now);
              if (order) game.order(order);
              return chooseMove(now);
          }
        : undefined,
    resize: scene.resize,
    draw,
    backdrop:
        settings.get('backdrop') === 'off'
            ? undefined
            : import('./backdrop.js').then(({ openForge }) =>
                  openForge(
                      find<HTMLCanvasElement>('backdrop'),
                      scene.setBare,
                      settings.get('backdrop') === 'force',
                  ),
              ),
    ticked(before, after) {
        scene.ticked(before, after);
        showText(after);
    },
    changed,
});

put('upgrade', `Upgrade (${PRICES.upgrade})`);
for (const [action, element] of buttons)
    element.addEventListener('click', () => act(action));
addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.repeat) return;
    const action = ACTIONS[Number(event.key) - 1];
    if (action) act(action);
});
pauseButton.addEventListener('click', game.togglePause);
find('replay').addEventListener('submit', (event) => {
    event.preventDefault();
    seedBox.blur(); // Or keys 1, 2 and 3 would go on typing in it.
    begin(Math.trunc(Number(seedBox.value)) || 0);
});

showCover(
    'Cinder Keep',
    'Five rooms, and one upgrade after each. Drag to move. You shoot by yourself. Spend gold on totems that fight beside you.',
    [button('Enter the keep', '', () => begin(plan.seed))],
);
showUpgrades();
showSave();
showText(game.snapshot());
if (autoplay) begin(plan.seed);
