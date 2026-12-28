import { type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import { createSounds } from '../../src/gamespec/sound.js';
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
    joystick: 'gradual',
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
    screen.changed(phase);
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
    screen.show({
        title: won ? `${seconds(spent)} s` : 'Out of hearts',
        text: won
            ? `${watching ? 'The AI' : 'You'} reached the bottom.`
            : `You got to floor ${depth}.`,
        actions: dives('Dive again'),
        ends: true,
    });
}

/** What can be done before and after a dive. */
const dives = (label: string) => [
    { label, press: () => begin(false) },
    { label: 'Watch the AI', press: () => begin(true) },
    {
        label: 'Dig a new reef',
        press() {
            dig(Math.floor(Math.random() * 1e6));
            begin(false);
        },
        small: true,
    },
];
const { width, height } = game(floors[0]).arena;
const screen = createScreen({
    title: 'Fathom',
    cabinet: {
        panel: '#1f8a9c',
        trim: '#06101f',
        marquee: '#b8f4ff',
        buttons: ['#e5582a', '#ffc933'],
    },
    stage: find('stage'),
    shape: width / height,
    status: find('status'),
    togglePause: page.togglePause,
    startOver: () => begin(watching),
    sounds,
});
show();
screen.show({
    title: 'Fathom',
    text: `Ten floors, dug from the number ${seed}.
Take every pearl to open the hatch. Blue jets make you fast enough to smash coral, urchins and jellies.
The AI's best is ${seconds(aiTicks(run.floors.length))} s.`,
    actions: dives('Dive'),
});
