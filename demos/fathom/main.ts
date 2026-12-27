import { type Phase, play } from '../../src/gamespec/play.js';
import { createSounds } from '../../src/gamespec/sound.js';
import { createStartOver } from '../../src/gamespec/startOver.js';
import { createArt } from './art.js';
import { HEARTS, TICKS_PER_SECOND, game } from './game.js';
import { dive } from './levels.js';
import { steer } from './replay.js';
import { run } from './run.js';
import { sound } from './sounds.js';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const context = canvas.getContext('2d');
if (!context) throw new Error('No 2D canvas context');
const g = context;

/** How long the last moment of a floor stays up before the next one. */
const PAUSE_MS = 350;
const art = createArt(find<HTMLCanvasElement>('ground'));
let seed = run.seed;
let floors = dive(seed);
let depth = 1;
/** Ticks spent on the floors above this one. */
let spent = 0;
/** Where the AI steers on this floor, or nothing while a person plays. */
let steering: ReturnType<typeof steer> = [];
let watching = false;
/** Goes on to the next floor. */
let next: ReturnType<typeof setTimeout> | undefined;

const seconds = (ticks: number) => (ticks / TICKS_PER_SECOND).toFixed(2);
const aiTicks = (to: number) =>
    run.floors.slice(0, to).reduce((sum, { ticks }) => sum + ticks, 0);

art.load(floors[0]);
const page = play(game(floors[0]), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    player: 'diver',
    bot: ({ tick }) => steering[tick],
    resize: art.resize,
    draw({ entities, tick, seconds }) {
        const open = page.snapshot().state === 'open';
        art.draw(g, { entities, tick, seconds, open });
        return art.busy();
    },
    ticked(before, after) {
        art.ticked(before, after);
        sounds.ticked(before, after);
        show();
    },
    changed,
});
const sounds = createSounds(game(floors[0]), sound);

function show() {
    const { counters, tick } = page.snapshot();
    find('clock').textContent = seconds(spent + tick);
    const hearts = Math.max(0, counters.hearts);
    find('hearts').textContent = '♥'.repeat(hearts);
    find('hearts').setAttribute('aria-label', `${hearts} hearts`);
    find('floor').textContent = `Floor ${depth} of ${floors.length}`;
}

/** Loads a floor and swims on at once. */
function enter(to: number, hearts: number) {
    clearTimeout(next);
    depth = to;
    const floor = floors[depth - 1];
    steering = watching ? steer(run, depth) : [];
    art.load(floor);
    page.start(game(floor, hearts));
    show();
}

function begin(watch: boolean) {
    if (watch && seed !== run.seed) dig(run.seed);
    watching = watch;
    spent = 0;
    find('split').textContent = watch ? 'The AI is diving' : '';
    enter(1, HEARTS);
}

function dig(next: number) {
    seed = next;
    floors = dive(seed);
}

function changed(phase: Phase) {
    find('cover').hidden = phase === 'playing' || phase === 'over';
    again.show(phase !== 'ready');
    if (phase === 'paused') {
        find('title').textContent = 'Paused';
        find('story').textContent = '';
        find('start').textContent = 'Swim on';
    }
    if (phase !== 'over') return;
    const { status, tick, counters } = page.snapshot();
    if (status === 'won') {
        spent += tick;
        if (!watching && seed === run.seed) {
            const ahead = (spent - aiTicks(depth)) / TICKS_PER_SECOND;
            find('split').textContent = `${ahead > 0 ? '+' : '−'}${Math.abs(
                ahead,
            ).toFixed(2)} against the AI`;
        }
        if (depth < floors.length) {
            next = setTimeout(
                () => enter(depth + 1, counters.hearts),
                PAUSE_MS,
            );
            return;
        }
    }
    const won = status === 'won';
    find('title').textContent = won ? `${seconds(spent)} s` : 'Out of hearts';
    find('story').textContent = won
        ? `${watching ? 'The AI' : 'You'} reached the bottom.`
        : `You got to floor ${depth}.`;
    find('start').textContent = 'Dive again';
    find('cover').hidden = false;
    again.show(false);
}

find('story').textContent = `Ten floors, dug from the number ${seed}.
Take every pearl to open the hatch. Blue jets make you fast enough to smash coral, urchins and jellies.
The AI's best is ${seconds(aiTicks(run.floors.length))} s.`;
find('start').addEventListener('click', () => {
    if (page.phase() === 'paused') page.togglePause();
    else begin(false);
});
find('watch').addEventListener('click', () => begin(true));
find('fresh').addEventListener('click', () => {
    dig(Math.floor(Math.random() * 1e6));
    begin(false);
});
const again = createStartOver(find('buttons'), () => begin(watching));
const mute = find<HTMLButtonElement>('mute');
const label = () => {
    mute.textContent = sounds.muted() ? 'Sound: off' : 'Sound: on';
};
mute.addEventListener('click', () => {
    sounds.mute(!sounds.muted());
    label();
});
label();
show();
