import { createBest } from '../../src/gamespec/arcade.js';
import {
    type Ghost,
    createGhostRecorder,
    createGhosts,
    ghostAt,
    ghostTicks,
    recordGhost,
} from '../../src/gamespec/ghosts.js';
import type { MenuAction } from '../../src/gamespec/menu.js';
import { type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import { createSounds } from '../../src/gamespec/sound.js';
import { type RivalName, createArt } from './art.js';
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

/** How fast the AI's ghost swims beside its real dive, which is hard to beat. */
const PACES = [
    { name: 'easy', pace: 0.6 },
    { name: 'fair', pace: 0.8 },
    { name: 'full', pace: 1 },
    { name: 'off', pace: 0 },
] as const;
let level = 0;
const recorder = createGhostRecorder('diver');
/** The AI's reef is always the same, so your best floors there are kept. */
const home = createGhosts(`fathom-${run.seed}`);
let mine = home;
const aiGhosts = new Map<number, Ghost | undefined>();

/** The AI's saved dive on a floor of its reef. */
function aiGhost(floor: number) {
    if (!aiGhosts.has(floor)) {
        const way = steer(run, floor);
        aiGhosts.set(
            floor,
            recordGhost(
                game(floors[floor - 1]),
                'diver',
                ({ tick }) => way[tick],
                way.length + 1,
            ),
        );
    }
    return aiGhosts.get(floor);
}

type Rival = Readonly<{ name: RivalName; ghost: Ghost; pace: number }>;
/** Who swims along on this floor. */
let rivals: readonly Rival[] = [];
/** Ticks each rival has taken on the floors that are done. */
let theirs: Partial<Record<RivalName, number>> = {};

/** Every floor is a fresh start for the ghosts, so there is always one to chase. */
function findRivals(floor: number): Rival[] {
    if (watching) return [];
    const { pace } = PACES[level];
    const ai = pace > 0 && seed === run.seed ? aiGhost(floor) : undefined;
    const best = mine.read(floor);
    return [
        ...(ai ? [{ name: 'AI', ghost: ai, pace } as const] : []),
        ...(best ? [{ name: 'You', ghost: best, pace: 1 } as const] : []),
    ];
}

/** How far ahead or behind you are after a floor, such as `AI −1.20`. */
function gaps() {
    return rivals
        .map(({ name }) => {
            const gap = spent - (theirs[name] ?? 0);
            const sign = gap > 0 ? '+' : gap < 0 ? '−' : '±';
            const who = name === 'AI' ? 'AI' : 'Your best';
            return `${who} ${sign}${seconds(Math.abs(gap))}`;
        })
        .join(' · ');
}

art.load(floors[0]);
const page = play(game(floors[0]), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    joystick: 'gradual',
    bot: ({ tick }) => steering[tick],
    resize: art.resize,
    draw({ entities, tick, seconds }) {
        const open = page.snapshot().state === 'open';
        const ghosts = rivals.map(({ name, ghost, pace }) => ({
            name,
            at: ghostAt(ghost, tick, pace),
        }));
        art.draw(g, { entities, tick, seconds, open, ghosts });
        return art.busy();
    },
    ticked(before, after) {
        art.ticked(before, after);
        recorder.ticked(before, after);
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
    rivals = findRivals(depth);
    art.load(floor);
    page.start(game(floor, hearts));
    show();
}

function begin(watch: boolean) {
    if (watch && seed !== run.seed) dig(run.seed);
    watching = watch;
    spent = 0;
    theirs = {};
    enter(1, HEARTS);
    const names = rivals.map(({ name }) =>
        name === 'AI' ? `the AI (${PACES[level].name})` : 'your best',
    );
    find('split').textContent = watch
        ? 'The AI is diving'
        : names.length > 0
          ? `Racing ${names.join(' and ')}`
          : '';
}

function dig(next: number) {
    seed = next;
    // A new reef is never seen again, so its ghosts only last for this visit.
    mine = seed === run.seed ? home : createGhosts();
    floors = dive(seed);
}

function changed(phase: Phase) {
    screen.changed(phase);
    if (phase !== 'over') return;
    const { status, tick, counters } = page.snapshot();
    if (status === 'won') {
        spent += tick;
        if (!watching) {
            for (const { name, ghost, pace } of rivals)
                theirs[name] = (theirs[name] ?? 0) + ghostTicks(ghost, pace);
            find('split').textContent = gaps();
            mine.offer(depth, recorder.ghost());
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
    const best = createBest(`fathom-${seed}`, true);
    const before = best.read();
    const record = won && !watching && best.offer(spent);
    const lines: [string, string][] = [];
    if (won && !watching) {
        if (before > 0) lines.push(['Best before', `${seconds(before)} s`]);
        if (theirs.AI)
            lines.push([
                `AI (${PACES[level].name})`,
                `${seconds(theirs.AI)} s`,
            ]);
    }
    screen.show({
        title: won ? `${seconds(spent)} s` : 'Out of hearts',
        text: won
            ? `${watching ? 'The AI' : 'You'} reached the bottom.`
            : `You got to floor ${depth}.`,
        lines,
        ...(record && before > 0 && { note: 'Your best dive yet!' }),
        actions: dives('Dive again'),
        ends: true,
    });
}

/** What can be done before and after a dive. */
const dives = (label: string): MenuAction[] => [
    { label, press: () => begin(false) },
    seed === run.seed
        ? {
              label: () => `AI: ${PACES[level].name}`,
              press() {
                  level = (level + 1) % PACES.length;
              },
              stays: true,
              small: true,
          }
        : {
              label: "The AI's reef",
              press() {
                  dig(run.seed);
                  begin(false);
              },
              small: true,
          },
    { label: 'Watch the AI', press: () => begin(true), small: true },
    {
        label: 'New reef',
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
Race the ghosts: the AI's, and your own best on each floor.`,
    actions: dives('Dive'),
});
