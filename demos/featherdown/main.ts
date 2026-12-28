import { type Phase, play } from '../../src/gamespec/play.js';
import { createScreen } from '../../src/gamespec/screen.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { createSounds } from '../../src/gamespec/sound.js';
import type { Point } from '../../src/gamespec/spec.js';
import { createArt } from './art.js';
import { autopilot } from './bot.js';
import { SAFE, TANK, TICKS_PER_SECOND, game } from './game.js';
import { WORTH, survey } from './land.js';
import { MOST_LEAN, createPilot, landerIn } from './pilot.js';
import { sound } from './sounds.js';
import { goOn, reward, start } from './trip.js';

function find<T extends HTMLElement>(id: string): T {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing #${id}`);
    return element as T;
}
const canvas = find<HTMLCanvasElement>('arena');
const context = canvas.getContext('2d');
if (!context) throw new Error('No 2D canvas context');
const g = context;

const watching = new URLSearchParams(location.search).has('autoplay');
const BEST = 'featherdown-best';
/** How far a finger slides for the farthest lean, in CSS pixels. */
const SLIDE = 64;
/** How long the last moment of a site stays up before the next one. */
const LANDED_MS = 1900;
const CRASHED_MS = 500;

const art = createArt(find<HTMLCanvasElement>('sky'));
const pilot = createPilot();
let seed = watching ? 3 : Math.floor(Math.random() * 1e6);
let trip = start;
let site = survey(seed, trip.depth);
let bot = autopilot(site, 5);
let best = readBest();
let speed = 0;

/** The finger that burns, where it went down and how far it has slid. */
let finger: { id: number; from: Point; lean: number } | undefined;
const keys = new Set<string>();

function readBest() {
    try {
        return Number(localStorage.getItem(BEST)) || 0;
    } catch {
        return 0; // Some embedded pages may not store anything.
    }
}

/** What the person asks for now. A finger burns as long as it is down. */
function stick(now: GameSnapshot) {
    if (watching) return bot(now);
    if (finger) return { lean: finger.lean, burn: true };
    const is = (...names: string[]) => names.some((name) => keys.has(name));
    return {
        lean:
            (Number(is('arrowright', 'd')) - Number(is('arrowleft', 'a'))) *
            0.75,
        burn: is('arrowup', 'w', ' '),
    };
}

art.load(site);
const page = play(game(site, trip.fuel), {
    canvas,
    ticksPerSecond: TICKS_PER_SECOND,
    // The orders go into the same tick. Nothing here follows the pointer.
    bot(now) {
        pilot.steer(now, stick(now), page.order);
        return undefined;
    },
    resize: art.resize,
    draw({ entities, tick, seconds }) {
        const playing = page.phase() === 'playing';
        const ratio = canvas.width / canvas.clientWidth;
        return art.draw(g, {
            entities,
            tick,
            seconds: page.phase() === 'paused' ? 0 : seconds,
            // It stands up straight once it is down.
            tilt: page.phase() === 'over' ? 0 : pilot.tilt(tick % 1),
            burning: playing && pilot.burning(),
            speed,
            ...(playing &&
                finger && {
                    stick: {
                        from: {
                            x: finger.from.x * ratio,
                            y: finger.from.y * ratio,
                        },
                        lean: finger.lean * MOST_LEAN,
                    },
                }),
        });
    },
    ticked(before, after) {
        const one = landerIn(before)?.at;
        const two = landerIn(after)?.at;
        speed =
            one && two
                ? Math.sqrt((two.x - one.x) ** 2 + (two.y - one.y) ** 2)
                : 0;
        if (one && !two) art.ended(one, false);
        if (two && after.status === 'won') art.ended(two, true);
        if (pilot.burning() && after.tick % 4 === 0) sounds.play('burn');
        sounds.ticked(before, after);
        show(after);
    },
    changed,
});
const sounds = createSounds(game(site, trip.fuel), sound);

function show({ counters }: GameSnapshot) {
    const gauge = (id: string, part: number) => {
        const bar = find(id).querySelector('b');
        if (bar) bar.style.transform = `scaleX(${Math.min(1, part)})`;
    };
    gauge('fuel', counters.fuel / TANK);
    // The mark in the middle is SAFE.
    gauge('speed', speed / SAFE / 2);
    find('speed').classList.toggle('calm', speed <= SAFE);
}

let quiet: ReturnType<typeof setTimeout> | undefined;
function say(text: string, ms: number) {
    clearTimeout(quiet);
    find('news').textContent = text;
    quiet = setTimeout(() => {
        find('news').textContent = '';
    }, ms);
}

const GREETING: Readonly<Record<string, string>> = {
    '10': 'That little moon pulls',
    '20': 'Two little moons, two pulls',
    '01': 'When the vent glows, wait',
    '02': 'Two vents. Watch their glow',
    '11': 'A moon that pulls, a vent that pushes',
    '21': 'Everything pulls or pushes here',
};

/** Goes on after a landing or a crash. */
let next: ReturnType<typeof setTimeout> | undefined;

/** Goes to the site that the trip has reached, or to the same one after a crash. */
function enter() {
    clearTimeout(next);
    site = survey(seed, trip.depth);
    bot = autopilot(site, WORTH[trip.depth % 3]);
    speed = 0;
    pilot.reset();
    art.load(site);
    find('score').textContent = String(trip.score);
    find('place').textContent = `Landing ${trip.landings + 1}`;
    const { sky } = art.look();
    document.body.style.background = sky[0];
    page.start(game(site, trip.fuel));
    screen.blend();
    // Whoever left between two places finds the next one waiting.
    if (document.hidden) page.togglePause();
    show(page.snapshot());
    const words = GREETING[`${site.moonlets.length}${site.vents.length}`];
    if (words) say(words, 2600);
}

function begin() {
    if (trip !== start) seed = Math.floor(Math.random() * 1e6);
    trip = start;
    enter();
}

function changed(phase: Phase) {
    screen.changed(phase);
    flying = phase === 'playing' || phase === 'over';
    if (phase === 'paused') {
        keys.clear();
        finger = undefined;
    }
    if (phase !== 'over') return;
    const end = page.snapshot();
    const { points, fuel } = reward(trip, end);
    trip = goOn(trip, end);
    find('score').textContent = String(trip.score);
    if (trip.fuel > 0) {
        const won = end.status === 'won';
        const how = end.counters.feather
            ? 'Like a feather! Double'
            : 'Down safely';
        say(
            won
                ? `${how}\n+${points}, and ${fuel} fuel`
                : `Lost it. A new lander costs ${-fuel} fuel`,
            won ? LANDED_MS : 2200,
        );
        next = setTimeout(enter, won ? LANDED_MS : CRASHED_MS);
        return;
    }
    next = setTimeout(finish, CRASHED_MS);
}

/** Keeps the score if it beats the best, and returns whether it did. */
function keepBest() {
    const record = trip.score > best && !watching;
    if (record) {
        best = trip.score;
        try {
            localStorage.setItem(BEST, String(best));
        } catch {
            // The page still shows it until it closes.
        }
    }
    return record;
}

function finish() {
    flying = false;
    const record = keepBest();
    const times = trip.landings === 1 ? 'landing' : 'landings';
    screen.show({
        title: String(trip.score),
        text: `${trip.landings} ${times}, and no fuel for another.`,
        note: record ? 'Your best yet!' : `Your best is ${best}.`,
        actions: [{ label: 'Fly again', press: begin }],
        ends: true,
    });
}

// Anywhere on the screen, so that the thumb needn't cover the lander.
const area = document.body;
area.addEventListener('pointerdown', (event) => {
    if (event.button || finger || page.phase() !== 'playing') return;
    if ((event.target as Element).closest('button')) return;
    const box = canvas.getBoundingClientRect();
    finger = {
        id: event.pointerId,
        from: { x: event.clientX - box.left, y: event.clientY - box.top },
        lean: 0,
    };
});
area.addEventListener('pointermove', (event) => {
    if (event.pointerId !== finger?.id) return;
    const { left } = canvas.getBoundingClientRect();
    const slid = event.clientX - left - finger.from.x;
    // The start follows a finger that goes too far, so that turning back is quick.
    if (Math.abs(slid) > SLIDE) finger.from.x += slid - Math.sign(slid) * SLIDE;
    finger.lean = Math.max(-1, Math.min(1, slid / SLIDE));
});
for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    area.addEventListener(end, (event) => {
        if (event.pointerId === finger?.id) finger = undefined;
    });
const FLYING = /^(arrow(up|left|right)|[wad ])$/;
/** Whether a trip is under way, also between two places. */
let flying = false;
addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    // Between two places too, where someone may still hold a key down.
    if (!FLYING.test(key) || !flying) return;
    // A space would also press the button that was used last.
    event.preventDefault();
    keys.add(key);
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
addEventListener('blur', () => {
    keys.clear();
    finger = undefined;
});

const HOW = `Hold a finger down anywhere to burn. Slide it to lean.
Touch a pad while the speed bar is green. Smaller pads give more points and more fuel.`;
const { width, height } = game(site, trip.fuel).arena;
const screen = createScreen({
    stage: find('stage'),
    shape: width / height,
    status: find('status'),
    togglePause: page.togglePause,
    startOver() {
        keepBest();
        say('', 0);
        begin();
    },
    sounds,
    paused: () => ({ text: HOW }),
});
show(page.snapshot());
if (watching) begin();
else
    screen.show({
        title: 'Featherdown',
        text: matchMedia('(hover: none)').matches
            ? HOW
            : `${HOW}\n\nOn a keyboard: up burns, left and right lean.`,
        note: best ? `Your best is ${best}.` : undefined,
        actions: [{ label: 'Start', press: begin }],
    });
