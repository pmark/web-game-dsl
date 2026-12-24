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
    orderFor,
    refundFor,
    upgrades,
} from './game.js';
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
const autoplay = new URLSearchParams(location.search).has('autoplay');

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

const ACTIONS = ['build', 'upgrade', 'sell'] as const;
type Action = (typeof ACTIONS)[number];
const buttons = new Map(
    ACTIONS.map((action) => [action, find<HTMLButtonElement>(action)]),
);

const isBuilt = (kind: string) => refundFor(kind) !== undefined;

/** Buttons act on the pad or totem nearest to the player, which has a ring. */
function nearest({ entities }: Pick<GameSnapshot, 'entities'>) {
    const hero = entities.find(({ kind }) => kind === 'hero');
    if (!hero) return undefined;
    let best: (typeof entities)[number] | undefined;
    let least = Number.POSITIVE_INFINITY;
    for (const entity of entities) {
        if (entity.kind !== 'pad' && !isBuilt(entity.kind)) continue;
        const gap = Math.hypot(
            entity.at.x - hero.at.x,
            entity.at.y - hero.at.y,
        );
        if (gap >= least) continue;
        least = gap;
        best = entity;
    }
    return best;
}

function orderNow(action: Action) {
    const spot = nearest(game.snapshot());
    return spot && { command: commandFor(spot.kind, action), target: spot.id };
}

/** Selling an empty pad isn't a command, so ask for one that can't work. */
const commandFor = (kind: string, action: Action) =>
    action === 'sell' && !isBuilt(kind) ? 'sell-totem' : orderFor(kind, action);

function act(action: Action) {
    const order = orderNow(action);
    if (order && phase === 'playing' && game.can(order)) game.order(order);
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
    put('health', '♥'.repeat(health) + '♡'.repeat(full - health));
    find('health').setAttribute('aria-label', `Health ${health} of ${full}`);
    const wave = WAVES.findIndex((state) => state === now.state) + 1;
    put(
        'progress',
        `Room ${plan.room} of ${ROOMS}, wave ${wave || WAVES.length} of ${
            WAVES.length
        }`,
    );
    put('gold', `${now.counters.gold} gold`);
    const spot = nearest(now);
    put(
        'sell',
        `Sell${
            spot && isBuilt(spot.kind) ? ` (+${refundFor(spot.kind)})` : ''
        }`,
    );
    for (const [action, button] of buttons) {
        const order = orderNow(action);
        const off = phase !== 'playing' || !order || !game.can(order);
        if (button.disabled !== off) button.disabled = off;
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
    scene.clear();
    showUpgrades();
    showSave();
    game.start(keepRoom(plan));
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
    const spot = nearest(frame);
    const g = canvas.getContext('2d');
    if (!spot || !g) return;
    g.beginPath();
    g.arc(
        spot.at.x * frame.unit,
        spot.at.y * frame.unit,
        spot.radius * 1.35 * frame.unit,
        0,
        Math.PI * 2,
    );
    g.lineWidth = 0.14 * frame.unit;
    g.strokeStyle = '#fffbe6';
    g.stroke();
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
    ticked(before, after) {
        scene.ticked(before, after);
        showText(after);
    },
    changed,
});

put('build', `Build (${PRICES.build})`);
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
