/**
 * Corner Coach page. `room.ts` makes each fight, `agent.ts` fights it and
 * `contest.ts` links them. This file keeps the run and draws the room, and
 * `hud.tsx` shows the rest.
 */
import { createElement } from 'react';
import { mountOverlay } from '../../src/gamespec/overlay.js';
import { type Frame, type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { Player } from '../../src/gamespec/trials.js';
import type { Upgrade } from '../cinder-keep/game.js';
import { allPowers } from '../tinderbox/game.js';
import { createScene } from '../tinderbox/scene.js';
import { agentFor, anchorOf } from './agent.js';
import {
    again,
    isOver,
    judge,
    luckOf,
    newContest,
    onward,
    planAt,
    upgradesFor,
    usualPlan,
} from './contest.js';
import { Hud } from './hud.js';
import { NO_PLAN, type Plan, readPlan } from './plan.js';
import { TICKS_PER_SECOND, coachRoom } from './room.js';
import { extras } from './sprites.js';
import { createStore } from './store.js';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const autoplay = new URLSearchParams(location.search).has('autoplay');
const freshSeed = () => Math.floor(Math.random() * 1_000_000);

const store = createStore({
    stage: 'welcome',
    contest: newContest(freshSeed()),
    words: '',
    plan: NO_PLAN,
    heard: [],
    script: [],
    timeout: true,
    record: [],
});

let agent: Player = agentFor(() => NO_PLAN, 0);
/** Stops the replays that judge the last plan. */
let stopJudging = () => {};
/** Goes on to the next fight when nobody is playing. */
let next: ReturnType<typeof setTimeout> | undefined;

/** Shows a room and asks for a plan. The last plan stays, for a second try. */
function prepare(contest = store.get().contest, keepPlan = false) {
    stopJudging();
    clearTimeout(next);
    const room = coachRoom(contest.room);
    scene.begin(room);
    game.load(room);
    store.set({
        stage: 'plan',
        contest,
        script: [],
        timeout: true,
        end: undefined,
        verdict: undefined,
        ...(!keepPlan && { words: '', plan: NO_PLAN, heard: [] }),
    });
    if (autoplay) {
        store.set({ plan: usualPlan(contest) });
        fight();
    }
}

function begin(seed = freshSeed()) {
    store.set({ record: [] });
    prepare(newContest(seed));
}

/**
 * Changes only what the new words read differently from the old ones, so typing
 * doesn't undo a setting that was chosen by hand or kept from the last fight.
 */
function say(words: string) {
    const { script, words: old, plan } = store.get();
    const base = script[script.length - 1]?.plan ?? NO_PLAN;
    const before = readPlan(old, base).plan;
    const { plan: after, heard } = readPlan(words, base);
    const changes = Object.entries(after).filter(
        ([key, value]) => value !== before[key as keyof Plan],
    );
    store.set({
        words,
        heard,
        plan: { ...plan, ...Object.fromEntries(changes) },
    });
}

function adjust(change: Partial<Plan>) {
    const { plan, heard } = store.get();
    store.set({
        plan: { ...plan, ...change },
        heard: heard.filter((key) => !(key in change)),
    });
}

function fight() {
    const { contest, plan } = store.get();
    store.set({ stage: 'fight', script: [{ from: 0, plan }] });
    agent = agentFor(
        (tick) => planAt(store.get().script, tick),
        luckOf(contest),
    );
    game.start();
}

function callTimeout() {
    if (game.phase() !== 'playing' || !store.get().timeout) return;
    game.togglePause();
    store.set({ stage: 'timeout', timeout: false, words: '', heard: [] });
}

/** The new plan counts from here, whichever way the fight goes on. */
function endTimeout() {
    const { script, plan } = store.get();
    store.set({
        stage: 'fight',
        script: [...script, { from: game.snapshot().tick, plan }],
    });
}

const choose = (upgrade: Upgrade) =>
    prepare(onward(store.get().contest, game.snapshot(), upgrade));
const retry = () => prepare(again(store.get().contest), true);

function changed(phase: Phase) {
    screen.changed(phase);
    if (phase === 'playing' && store.get().stage === 'timeout') endTimeout();
    if (phase !== 'over') return;
    const { status, entities } = game.snapshot();
    const won = status === 'won';
    const hero = entities.find(({ kind }) => kind === 'hero');
    store.set({
        stage: 'after',
        end: {
            won,
            hearts: won ? hero?.health ?? 0 : 0,
            ranOut: !won && hero !== undefined,
        },
    });
    if (!autoplay) return startJudging();
    next = setTimeout(() => {
        const { contest } = store.get();
        if (isOver(contest, won)) begin();
        else if (won) choose(upgradesFor(contest)[0]);
        else retry();
    }, 400);
}

/** Replays the fight a little in every frame, so that the page stays quick. */
function startJudging() {
    const { contest, script } = store.get();
    const work = judge(contest, script);
    let request = 0;
    function slice() {
        const until = performance.now() + 9;
        let step = work.next();
        while (!step.done && performance.now() < until) step = work.next();
        const { value: verdict, done } = step;
        if (verdict.fights !== store.get().verdict?.fights)
            store.set({ verdict });
        if (done) store.set({ record: [...store.get().record, verdict] });
        else request = requestAnimationFrame(slice);
    }
    request = requestAnimationFrame(slice);
    stopJudging = () => cancelAnimationFrame(request);
}

const boltLook = () => {
    const { upgrades } = store.get().contest.room;
    if (upgrades.includes('ember')) return 'hotBolt';
    return upgrades.includes('frost') ? 'coldBolt' : 'bolt';
};

/** Rings the spot that the plan names, so a coach sees that it got through. */
function markPlace({ entities, tick, unit }: Frame) {
    const g = canvas.getContext('2d');
    const hero = entities.find(({ kind }) => kind === 'hero');
    const plan = planAt(store.get().script, tick);
    const at = hero && anchorOf(plan, hero.at, entities);
    if (!g || !at) return;
    g.setLineDash([0.5 * unit, 0.4 * unit]);
    g.lineWidth = 0.12 * unit;
    g.strokeStyle = 'rgba(140, 230, 255, 0.55)';
    g.beginPath();
    g.arc(at.x * unit, at.y * unit, 3 * unit, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
}

// Every kind that any upgrade adds, because upgrades arrive without a resize.
const scene = createScene(
    canvas,
    find('floor'),
    coachRoom({ ...store.get().contest.room, upgrades: allPowers }),
    extras,
);
const game = play(coachRoom(store.get().contest.room), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    bot: (now) => agent(now, game.order, game.can),
    resize: scene.resize,
    draw(frame) {
        scene.draw(frame, boltLook());
        markPlace(frame);
    },
    ticked: scene.ticked,
    changed,
});

const { arena } = coachRoom(store.get().contest.room);
const screen = createScreen({
    title: 'Corner Coach',
    cabinet: {
        panel: '#a83a3a',
        trim: '#1b1720',
        marquee: '#ffd98a',
        buttons: ['#1f6fc4', '#ffb648'],
    },
    sticks: 0,
    stage: find('stage'),
    shape: arena.width / arena.height,
    status: find('status'),
    tools: find('tools'),
    togglePause: game.togglePause,
    startOver: begin,
    paused: false, // The menus are in `hud.tsx`.
});
mountOverlay(
    game,
    document.body,
    createElement(Hud, {
        store,
        actions: {
            begin,
            say,
            adjust,
            fight,
            callTimeout,
            togglePause: () => game.togglePause(),
            choose,
            retry,
        },
    }),
);

// Holding a finger down must not open a menu, except in the text box.
addEventListener('contextmenu', (event) => {
    if (!(event.target instanceof HTMLTextAreaElement)) event.preventDefault();
});
if (autoplay) begin();
