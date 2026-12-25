/**
 * The page that `film.mjs` records: the AI's saved dive beside a clock, its
 * splits and a chart of every floor. It draws any moment it is asked for, so
 * a slow computer still makes a smooth video.
 */
import { interpolate } from '../../src/gamespec/interpolate.js';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation.js';
import { renderTone, soundsFor } from '../../src/gamespec/sound.js';
import { colors, createArt, paintFloor, sheet } from './art.js';
import { HEARTS, TICKS_PER_SECOND, game } from './game.js';
import { FLOORS, HEIGHT, WIDTH, dive } from './levels.js';
import { steer } from './replay.js';
import { run } from './run.js';
import { sound } from './sounds.js';

const FPS = 60;
const INTRO = 3.2;
/** The drop from one hatch into the next floor. */
const DROP = 0.55;
const OUTRO = 6;
const RATE = 44100;
const FONT = '"DejaVu Sans", "Liberation Sans", sans-serif';
const GOLD = '#ffc933';
const PALE = '#9fc3d1';

const UNIT = 46;
const BOARD = { x: 610, y: 11, width: WIDTH * UNIT, height: HEIGHT * UNIT };

const floors = dive(run.seed);
const time = (ticks: number) => (ticks / TICKS_PER_SECOND).toFixed(2);

/** Every floor replayed once, tick by tick. */
let clock = INTRO;
let hearts = HEARTS;
let spent = 0;
const parts = floors.map((floor) => {
    const spec = game(floor, hearts);
    const sim = createSimulation(spec);
    const shots: GameSnapshot[] = [sim.snapshot()];
    for (const point of steer(run, floor.depth)) shots.push(sim.step(point));
    const last = shots[shots.length - 1];
    if (last.status !== 'won')
        throw new Error(`The saved dive fails on floor ${floor.depth}`);
    hearts = last.counters.hearts;
    const ticks = shots.length - 1;
    const part = {
        floor,
        spec,
        shots,
        ticks,
        from: clock,
        until: clock + ticks / TICKS_PER_SECOND,
        before: spent,
    };
    clock = part.until + DROP;
    spent += ticks;
    return part;
});
const total = spent;
const end = parts[FLOORS - 1].until;
const length = end + OUTRO;

const { canvas, g } = sheet(1920, 1080);
const art = createArt();
art.resize(UNIT);
const board = sheet(BOARD.width, BOARD.height);
const small = floors.map((floor) => {
    const chart = sheet(WIDTH * 10, HEIGHT * 10);
    paintFloor(chart.g, floor, 10);
    return chart.canvas;
});

function text(
    words: string,
    x: number,
    y: number,
    size: number,
    color = '#e6fbff',
    align: CanvasTextAlign = 'left',
    weight = 'bold',
) {
    g.font = `${weight} ${size}px ${FONT}`;
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(words, x, y);
}

/** Digits a fixed width apart, so a running clock doesn't jitter. */
function digits(
    words: string,
    right: number,
    y: number,
    size: number,
    color: string,
) {
    let x = right;
    for (const letter of [...words].reverse()) {
        const width = /\d/.test(letter) ? size * 0.7 : size * 0.38;
        text(letter, x - width / 2, y, size, color, 'center');
        x -= width;
    }
}

let shown = -1;
let ticked = 0;
function drawBoard(now: number, seconds: number) {
    const index = Math.max(
        0,
        parts.findLastIndex(({ from }) => now >= from - DROP / 2),
    );
    const part = parts[index];
    if (index !== shown) {
        shown = index;
        ticked = 0;
        art.load(part.floor);
    }
    const at = Math.max(
        0,
        Math.min(part.ticks, (now - part.from) * TICKS_PER_SECOND),
    );
    // A tick's effects start once the drawing has caught up with it.
    for (; ticked < Math.floor(at + 1e-6); ticked++)
        art.ticked(part.shots[ticked], part.shots[ticked + 1]);
    const low = Math.min(Math.floor(at), part.ticks - 1);
    const shot = part.shots[Math.min(part.ticks, Math.floor(at + 1e-6))];
    art.draw(board.g, {
        entities: interpolate(part.shots[low], part.shots[low + 1], at - low),
        tick: at,
        seconds,
        open: shot.state === 'open',
    });
    // The old floor rushes up and away, and the new one comes from below.
    const leaving = Math.max(0, (now - part.until) / (DROP / 2));
    const coming = Math.max(0, (part.from - now) / (DROP / 2));
    const last = index === FLOORS - 1;
    const slide = last ? 0 : -(Math.min(1, leaving) ** 2);
    const rise = index === 0 ? 0 : Math.min(1, coming) ** 2;
    g.save();
    g.beginPath();
    g.roundRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height, 18);
    g.clip();
    g.fillStyle = '#02040f';
    g.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    g.drawImage(board.canvas, BOARD.x, BOARD.y + (slide + rise) * BOARD.height);
    g.restore();
    return { index, part, at, shot };
}

function panel(now: number, view: ReturnType<typeof drawBoard>) {
    const { index, part, at, shot } = view;
    const left = 60;
    const right = 560;
    text('FATHOM', left, 92, 58, GOLD);
    text(`Reef number ${run.seed}`, left, 134, 24, PALE, 'left', 'normal');
    text('First try', 420, 196, 19, PALE, 'right', 'normal');
    text('This run', right, 196, 19, PALE, 'right', 'normal');
    parts.forEach((each, i) => {
        const y = 236 + i * 51;
        const done = now >= each.until;
        const current = i === index && now >= INTRO;
        if (current) {
            g.fillStyle = 'rgba(255, 201, 51, 0.14)';
            g.beginPath();
            g.roundRect(left - 16, y - 32, right - left + 32, 46, 10);
            g.fill();
        }
        const color = done || current ? '#e6fbff' : '#4d6d7d';
        text(`${i + 1}`, left + 26, y, 25, color, 'right');
        text(each.floor.style, left + 44, y, 23, color, 'left', 'normal');
        const { first, firstHurt } = run.floors[i];
        if (firstHurt) text(`−${firstHurt}♥`, 336, y, 19, '#ff6b5e', 'right');
        if (firstHurt === null) text('died', 420, y, 23, '#ff6b5e', 'right');
        else
            digits(time(first), 420, y, 23, done || current ? PALE : '#4d6d7d');
        if (done) digits(time(each.ticks), right, y, 25, '#7dffa0');
        else if (current) digits(time(Math.floor(at)), right, y, 25, GOLD);
    });
    const ticks = now < INTRO ? 0 : part.before + at;
    digits(time(ticks), right, 860, 104, now >= end ? '#7dffa0' : GOLD);
    text('seconds', right, 898, 22, PALE, 'right', 'normal');
    text('♥'.repeat(shot.counters.hearts), left, 1010, 44, '#ff6b5e');
    const pearls = shot.counters.pearls;
    text(
        now < INTRO
            ? ''
            : pearls > 0
              ? `${pearls} ${pearls === 1 ? 'pearl' : 'pearls'} left`
              : 'hatch open',
        right,
        1006,
        28,
        pearls > 0 ? '#fff4ec' : '#8cffaa',
        'right',
    );
}

function chart(now: number, { index, shot }: ReturnType<typeof drawBoard>) {
    const x = 1366;
    text('The whole reef', x, 62, 30);
    text(
        'Ten floors, all dug from one number',
        x,
        96,
        21,
        PALE,
        'left',
        'normal',
    );
    const wide = 94;
    const high = (wide * HEIGHT) / WIDTH;
    small.forEach((picture, i) => {
        const left = x + (i % 5) * 104;
        const top = 122 + Math.floor(i / 5) * (high + 40);
        g.globalAlpha = i <= index ? 1 : 0.38;
        g.drawImage(picture, left, top, wide, high);
        g.globalAlpha = 1;
        if (i === index) {
            g.strokeStyle = GOLD;
            g.lineWidth = 4;
            g.strokeRect(left - 2, top - 2, wide + 4, high + 4);
            const diver = shot.entities.find(({ kind }) => kind === 'diver');
            if (diver) {
                g.fillStyle = GOLD;
                g.beginPath();
                g.arc(
                    left + (diver.at.x / WIDTH) * wide,
                    top + (diver.at.y / HEIGHT) * high,
                    6,
                    0,
                    Math.PI * 2,
                );
                g.fill();
            }
        }
        const label = i <= index ? '#e6fbff' : '#4d6d7d';
        text(`${i + 1}`, left + wide / 2, top + high + 24, 19, label, 'center');
    });
    const y = 540;
    const { found } = run.floors[index];
    text('The player is a program', x, y, 30);
    const lines = [
        'It sees the whole floor and plans the',
        'quickest way to every pearl and the hatch.',
        `It practiced each floor ${run.dives} times.`,
    ];
    lines.forEach((line, i) =>
        text(line, x, y + 38 + i * 30, 21, PALE, 'left', 'normal'),
    );
    text(`Floor ${index + 1}: best on dive ${found}`, x, y + 150, 24, GOLD);
    const key = [
        ['pearl', 'Take them all to open the hatch'],
        ['jet', 'A burst of speed that breaks things'],
        ['coral', 'Blocks a shortcut, unless jetting'],
        ['urchin', 'Stings, like jellies and eels'],
        ['open', 'The way down'],
    ] as const;
    key.forEach(([name, words], i) => {
        const top = y + 208 + i * 58;
        art.icon(g, name, x + 24, top, 46);
        text(words, x + 62, top + 8, 21, '#e6fbff', 'left', 'normal');
    });
}

function card(lines: readonly [string, number, string][], shade: number) {
    g.save();
    g.globalAlpha = shade;
    g.fillStyle = 'rgba(3, 9, 24, 0.86)';
    g.beginPath();
    g.roundRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height, 18);
    g.fill();
    let y = 400;
    for (const [words, size, color] of lines) {
        y += size * 1.5;
        text(words, BOARD.x + BOARD.width / 2, y, size, color, 'center');
    }
    g.restore();
}

/** Draws one moment. Moments must come in order, because bubbles drift. */
function draw(index: number) {
    const now = index / FPS;
    g.fillStyle = '#06101f';
    g.fillRect(0, 0, 1920, 1080);
    const view = drawBoard(now, 1 / FPS);
    g.fillStyle = colors(view.index + 1).edge;
    g.fillRect(0, 0, 10, 1080 * Math.min(1, now / end));
    panel(now, view);
    chart(now, view);
    if (now < INTRO)
        card(
            [
                ['AI speedrun', 64, GOLD],
                ['Ten floors nobody drew', 32, '#e6fbff'],
                [`dug from the number ${run.seed}`, 28, PALE],
            ],
            Math.min(1, (INTRO - now) / 0.5),
        );
    if (now > end + 0.5) {
        const died = run.floors.filter((f) => f.firstHurt === null).length;
        const first = run.floors.reduce((sum, f) => sum + f.first, 0);
        card(
            [
                [`${time(total)} s`, 96, '#7dffa0'],
                [
                    hearts === HEARTS
                        ? 'Ten floors, no hearts lost'
                        : `Ten floors, ${
                              HEARTS - hearts
                          } of ${HEARTS} hearts lost`,
                    32,
                    '#e6fbff',
                ],
                died
                    ? [
                          `Its first try died on ${died} ${
                              died === 1 ? 'floor' : 'floors'
                          }`,
                          28,
                          PALE,
                      ]
                    : [`Its first try took ${time(first)} s`, 28, PALE],
            ],
            Math.min(1, (now - end - 0.5) / 0.4),
        );
    }
}

/** Every sound the dive sets off, over a slow chord, as 16-bit samples. */
function mix() {
    const track = new Float32Array(Math.ceil(length * RATE));
    const add = (samples: Float32Array, at: number, volume: number) => {
        const from = Math.round(at * RATE);
        for (let i = 0; i < samples.length && from + i < track.length; i++)
            track[from + i] += samples[i] * volume;
    };
    const voices = new Map(
        Object.entries(sound.sounds).map(([name, tone]) => {
            if ('file' in tone) throw new Error('Only tones can be filmed');
            return [name, renderTone(tone, RATE)];
        }),
    );
    for (const { spec, shots, from } of parts)
        for (let i = 1; i < shots.length; i++)
            for (const name of soundsFor(
                spec,
                sound.cues,
                shots[i - 1],
                shots[i],
            )) {
                const samples = voices.get(name);
                if (samples) add(samples, from + i / TICKS_PER_SECOND, 0.8);
            }
    // A quiet pulse in four chords. It climbs an octave for the last floors.
    const beat = 0.2;
    const chords = [
        [110, 164.8, 220, 261.6],
        [87.3, 130.8, 174.6, 220],
        [130.8, 196, 261.6, 329.6],
        [98, 146.8, 196, 246.9],
    ];
    const order = [0, 2, 1, 3, 2, 1, 3, 2];
    const notes = new Map<string, Float32Array>();
    const note = (
        wave: 'triangle' | 'sine',
        pitch: number,
        seconds: number,
    ) => {
        const name = `${wave}${pitch}${seconds}`;
        const known =
            notes.get(name) ??
            renderTone({ wave, notes: [pitch], seconds, volume: 1 }, RATE);
        notes.set(name, known);
        return known;
    };
    const late = parts[6].from;
    for (let i = 0; i * beat < end; i++) {
        const chord = chords[Math.floor(i / 16) % 4];
        const at = i * beat;
        const up = at >= late ? 4 : 2;
        add(
            note('triangle', chord[order[i % 8]] * up, 0.35),
            at,
            at < INTRO ? 0.05 : 0.085,
        );
        if (i % 4 === 0 && at >= INTRO)
            add(note('sine', chord[0] / 2, 0.7), at, 0.34);
    }
    for (const pitch of [110, 220, 277.2, 329.6, 440])
        add(note('triangle', pitch, 4.5), end + 0.1, 0.11);
    const bytes = new Int16Array(track.length);
    track.forEach((value, i) => {
        bytes[i] = Math.tanh(value) * 32000;
    });
    return bytes;
}

function base64(bytes: Uint8Array) {
    let words = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        words += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(words);
}

const film = {
    fps: FPS,
    rate: RATE,
    frames: Math.ceil(length * FPS),
    /** Draws and packs a frame, or draws it only to keep bubbles in step. */
    frame(index: number, keep = true) {
        draw(index);
        return keep ? canvas.toDataURL('image/jpeg', 0.93).slice(23) : '';
    },
    sound: () => base64(new Uint8Array(mix().buffer)),
};
export type Film = typeof film;
Object.assign(window, { film });
