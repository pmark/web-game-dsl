/**
 * The pictures: a child in pajamas with a lantern, ghosts that can't resist its
 * light, brass ghost traps and two moonlit yards. Everything is drawn around
 * (0, 0) in arena units, so move there first. No rules in here.
 *
 * Soft lights and long curves are slow on a phone, so whatever has them is drawn
 * once for each step of its movement, and then only copied.
 */
import { randomFrom } from '../../src/gamespec/random';
import type { Point } from '../../src/gamespec/spec';
import type { CapturePose } from './capture';

type Pen = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
/** Dots to an arena unit, on every canvas that these are drawn on. */
export const DOTS = 32;
/** Steps in a movement that repeats. */
const STEPS = 16;
const INK = '#1b1636';
const MINT = '#7dffcb';
const VIOLET = '#a874ff';

function dot(g: Pen, x: number, y: number, rx: number, ry = rx) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, TAU);
    g.fill();
}
function line(g: Pen, width: number, ...points: number[]) {
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
        g.lineTo(points[i], points[i + 1]);
    g.stroke();
}

const copies = new Map<string, HTMLCanvasElement>();
/**
 * Draws something once, and copies it from then on. It must stay within `half` of
 * (0, 0). `key` names it, with everything that it depends on.
 */
function copy(g: Pen, key: string, half: number, draw: (pen: Pen) => void) {
    let made = copies.get(key);
    if (!made) {
        made = document.createElement('canvas');
        made.width = made.height = Math.ceil(half * 2 * DOTS);
        const pen = made.getContext('2d') as Pen;
        pen.scale(DOTS, DOTS);
        pen.translate(half, half);
        draw(pen);
        copies.set(key, made);
    }
    const now = g.getTransform();
    if (now.b || now.c || now.a !== DOTS || now.d !== DOTS) {
        g.drawImage(made, -half, -half, half * 2, half * 2);
        return;
    }
    // Dot for dot is much faster than in between.
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(
        made,
        Math.round(now.e - made.width / 2),
        Math.round(now.f - made.height / 2),
    );
    g.setTransform(now);
}

/** Which step a movement is at that takes `seconds` to repeat. */
const stepAt = (time: number, seconds: number) =>
    Math.floor((((time / seconds) % 1) + 1) * STEPS) % STEPS;

/** A soft round light. Few radii only, as each is kept. */
function glow(g: Pen, color: string, radius: number, strength: number) {
    const before = g.globalAlpha;
    g.globalAlpha = before * Math.max(0, Math.min(1, strength));
    copy(g, `glow ${color} ${radius}`, radius, (pen) => {
        const fade = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
        fade.addColorStop(0, color);
        fade.addColorStop(0.35, `${color}77`);
        fade.addColorStop(1, `${color}00`);
        pen.fillStyle = fade;
        pen.fillRect(-radius, -radius, radius * 2, radius * 2);
    });
    g.globalAlpha = before;
}

export type Mood = 'float' | 'eager' | 'caught';

/** Seconds in which a ghost waves once, on its own and in a trap's light. */
const WAVE = 1.3;
const PANIC = 0.35;
/** Seconds that each ghost is ahead of the one before, so that they don't move as one. */
const AHEAD = 1.7;
/** How far the child walks with two steps, in arena units. */
const PACE = 2.4;

/** The sheet and arms at one step of their waving. */
function drawSheet(g: Pen, sheet: string, mood: Mood, step: number) {
    const turn = (step / STEPS) * TAU;
    glow(g, '#a9c8ff', 2.4, 0.4);
    g.beginPath();
    g.moveTo(-0.98, 0.95);
    g.bezierCurveTo(-0.92, 0.3, -1, -1.5, 0, -1.5);
    g.bezierCurveTo(1, -1.5, 0.92, 0.3, 0.98, 0.95);
    const folds = 4;
    const wide = 1.96 / folds;
    for (let i = 0; i < folds; i++) {
        const x = 0.98 - i * wide;
        const dip = Math.sin(turn + i * 1.6) * 0.14;
        g.quadraticCurveTo(x - wide * 0.25, 1.5 + dip, x - wide / 2, 1.12);
        g.quadraticCurveTo(x - wide * 0.75, 0.8 - dip, x - wide, 0.95);
    }
    g.closePath();
    g.fillStyle = sheet;
    g.globalAlpha = 0.94;
    g.fill();
    // Its shaded side.
    g.save();
    g.clip();
    g.fillStyle = '#8fa4e066';
    dot(g, 0.95, 0.5, 0.55, 2);
    g.restore();

    // Arms, up in the air when it is caught.
    g.strokeStyle = sheet;
    g.lineCap = 'round';
    const wave = Math.sin(turn) * 0.12;
    const lift = mood === 'caught' ? -1.05 : mood === 'eager' ? -0.35 : 0.15;
    for (const side of [-1, 1])
        line(g, 0.36, side * 0.8, 0, side * 1.22, lift + wave * side);
}

/** One of three faces, looking `way`, in radians. */
function drawFace(
    g: Pen,
    face: number,
    mood: Mood,
    way: number,
    blinks: boolean,
) {
    g.fillStyle = INK;
    if (mood === 'caught') {
        for (const x of [-0.36, 0.36]) {
            g.fillStyle = INK;
            dot(g, x, -0.6, 0.31, 0.36);
            g.fillStyle = '#fff';
            dot(g, x, -0.6, 0.23, 0.28);
            g.fillStyle = INK;
            dot(g, x + Math.cos(way) * 0.1, -0.6 + Math.sin(way) * 0.1, 0.09);
        }
        dot(g, 0, 0.12, 0.24, 0.34);
    } else {
        const open = blinks ? 0.12 : 1;
        for (const x of [-0.34, 0.34]) {
            g.fillStyle = INK;
            dot(g, x, -0.55, 0.19, 0.28 * open);
            g.fillStyle = '#fff';
            if (open === 1) dot(g, x + 0.06, -0.65, 0.07);
        }
        g.fillStyle = '#ff9fc077';
        dot(g, -0.62, -0.2, 0.16, 0.1);
        dot(g, 0.62, -0.2, 0.16, 0.1);
        g.fillStyle = INK;
        if (mood === 'eager') {
            dot(g, 0, 0.02, 0.27, 0.32);
            g.fillStyle = '#ff7fa8';
            dot(g, 0, 0.17, 0.17, 0.14);
        } else if (face === 1) dot(g, 0, -0.08, 0.13, 0.16);
        else {
            g.beginPath();
            g.arc(0, -0.18, 0.26, 0, Math.PI);
            g.fill();
            g.fillStyle = '#fff';
            if (face === 2) g.fillRect(0.02, -0.18, 0.13, 0.12);
        }
    }
}

/** A sheet with a wavy hem. Its number picks its face. */
export function drawGhost(
    g: Pen,
    look: Readonly<{
        id: number;
        time: number;
        /** Which way it looks, from -1 to 1 each way. */
        eyes: Point;
        mood: Mood;
    }>,
) {
    const { id, eyes, mood } = look;
    const time = look.time + id * AHEAD;
    const sheet = ['#f4f7ff', '#e6fbff', '#f6ecff'][id % 3];
    const step = stepAt(time, mood === 'caught' ? PANIC : WAVE);
    g.save();
    g.translate(0, Math.sin(time * 2.6) * 0.12 - 0.1);
    copy(g, `ghost ${sheet} ${mood} ${step}`, 2.4, (pen) =>
        drawSheet(pen, sheet, mood, step),
    );

    // Its eyes go to where it looks, one of sixteen ways. Now and then it blinks.
    const way = Math.round((Math.atan2(eyes.y, eyes.x) / TAU) * 16) & 15;
    const blinks = (time * 0.4) % 1 < 0.05;
    g.translate(eyes.x * 0.24, eyes.y * 0.16 - 0.35);
    copy(g, `face ${id % 3} ${mood} ${way} ${blinks}`, 1, (pen) => {
        pen.translate(0, 0.35);
        drawFace(pen, id % 3, mood, (way / 16) * TAU, blinks);
    });
    g.restore();
}

function lantern(g: Pen, lit: number) {
    if (lit) glow(g, '#ffd36b', 1.5, 0.9 * lit);
    g.strokeStyle = '#6d4526';
    g.lineWidth = 0.08;
    g.beginPath();
    g.arc(0, -0.32, 0.2, Math.PI, 0);
    g.stroke();
    g.fillStyle = lit ? '#fff0a8' : '#4b4a63';
    g.fillRect(-0.24, -0.28, 0.48, 0.56);
    g.fillStyle = '#ff9a3c';
    if (lit) dot(g, 0, 0.06, 0.09, 0.17);
    g.fillStyle = '#a8652f';
    g.fillRect(-0.32, -0.38, 0.64, 0.14);
    g.fillRect(-0.32, 0.24, 0.64, 0.14);
}

/** The pool of warm light on the grass, under everybody. */
export function drawLight(g: Pen, time: number, lit = 1) {
    glow(g, '#ffc65c', 4.4, 0.34 * lit + Math.sin(time * 9) * 0.01);
}

export type KidLook = Readonly<{
    time: number;
    /** 1 to face right and -1 to face left. */
    facing: number;
    /** How far it has walked, in arena units. */
    walked: number;
    moving: boolean;
    /** Red running shoes for Quick Feet. */
    quick: boolean;
    mood: 'play' | 'cheer' | 'spooked';
}>;

/** Striped pajamas, a nightcap, and a lantern that ghosts can't resist. */
export function drawKid(g: Pen, look: KidLook) {
    const { time, facing, walked, moving, quick, mood } = look;
    const step = moving
        ? stepAt(walked, PACE)
        : stepAt(time, { play: 2, cheer: 0.4, spooked: 0.15 }[mood]);
    copy(g, `kid ${facing} ${moving} ${quick} ${mood} ${step}`, 2.6, (pen) =>
        paintKid(pen, look, (step / STEPS) * TAU),
    );
}

/** `turn` is where in its movement the child is, up to a full turn. */
function paintKid(
    g: Pen,
    { facing, moving, quick, mood }: KidLook,
    turn: number,
) {
    const stride = moving ? Math.sin(turn) : 0;
    const bounce = Math.abs(Math.sin(turn / 2));
    const hop =
        mood === 'cheer'
            ? bounce * 0.5
            : mood === 'spooked'
              ? bounce * 0.1
              : Math.abs(stride) * 0.1;
    g.save();
    g.fillStyle = '#060a1a88';
    dot(g, 0, 1.2, 0.85 - hop * 0.3, 0.24);
    g.scale(facing, 1);
    if (quick && moving) {
        g.strokeStyle = '#ffffff88';
        for (const [y, x] of [
            [-0.3, -1.2],
            [0.25, -1.45],
            [0.8, -1.2],
        ])
            line(g, 0.09, x, y, x - 0.7 - Math.sin(turn * 3 + y * 9) * 0.2, y);
    }
    g.translate(0, -hop);
    g.lineCap = 'round';

    // Legs, and slippers with bunny ears or red running shoes.
    for (const side of [-1, 1]) {
        const step = stride * side * 0.34;
        g.strokeStyle = '#3f7fd0';
        line(g, 0.4, side * 0.24, 0.55, side * 0.24 + step, 0.98);
        const x = side * 0.24 + step + 0.1;
        g.fillStyle = quick ? '#ff3d4f' : '#ffb3cf';
        dot(g, x, 1.1, 0.34, 0.19);
        if (quick) {
            g.fillStyle = '#fff';
            g.fillRect(x - 0.3, 1.18, 0.6, 0.08);
        } else {
            dot(g, x - 0.02, 0.9, 0.07, 0.2);
            dot(g, x + 0.16, 0.9, 0.07, 0.2);
        }
    }

    // The pajama top with its stripes.
    g.save();
    g.beginPath();
    g.roundRect(-0.56, -0.2, 1.12, 0.98, 0.34);
    g.fillStyle = '#5aa2f5';
    g.fill();
    g.clip();
    g.fillStyle = '#e8f3ff';
    for (const x of [-0.48, -0.12, 0.24]) g.fillRect(x, -0.3, 0.16, 1.2);
    g.restore();

    // The arm behind.
    g.strokeStyle = '#4a90e6';
    if (mood === 'play') line(g, 0.3, -0.5, 0.1, -0.72, 0.45 + stride * 0.15);
    else line(g, 0.3, -0.5, 0.1, -0.95, -0.5);

    // The head.
    g.fillStyle = '#5b3420';
    dot(g, -0.1, -0.72, 0.74, 0.66);
    g.fillStyle = '#e9b48a';
    dot(g, 0.06, -0.6, 0.66, 0.6);
    g.fillStyle = '#ff8f7a88';
    dot(g, -0.2, -0.4, 0.13, 0.09);
    dot(g, 0.56, -0.4, 0.11, 0.09);
    if (mood === 'spooked') {
        for (const x of [-0.06, 0.42]) {
            g.fillStyle = '#fff';
            dot(g, x, -0.62, 0.2, 0.24);
            g.fillStyle = INK;
            dot(g, x, -0.62, 0.07);
        }
        dot(g, 0.18, -0.24, 0.13, 0.16);
    } else {
        g.fillStyle = INK;
        dot(g, -0.04, -0.6, 0.09, 0.14);
        dot(g, 0.4, -0.6, 0.09, 0.14);
        g.beginPath();
        g.arc(0.18, -0.38, mood === 'cheer' ? 0.2 : 0.14, 0, Math.PI);
        g.fill();
    }

    // The nightcap, whose tip swings behind.
    const swing = mood === 'spooked' ? -0.9 : stride * 0.12;
    g.fillStyle = '#ffd24a';
    g.beginPath();
    g.moveTo(-0.66, -0.82);
    g.quadraticCurveTo(-0.3, -1.75, 0.2, -1.62);
    g.quadraticCurveTo(0.75, -1.5, 0.72, -0.86);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(0.3, -1.6);
    g.quadraticCurveTo(-0.6, -1.95, -1.05, -0.75 + swing);
    g.quadraticCurveTo(-0.7, -1.2, -0.45, -1.05);
    g.closePath();
    g.fill();
    g.fillStyle = '#a45be0';
    for (const [x, y] of [
        [-0.15, -1.25],
        [0.3, -1.2],
        [0.1, -1.48],
        [-0.66, -1.2],
    ])
        dot(g, x, y, 0.09);
    g.beginPath();
    g.roundRect(-0.74, -1, 1.54, 0.28, 0.14);
    g.fill();
    dot(g, -1.05, -0.68 + swing, 0.22);

    // The arm in front, with the lantern held out.
    const up = mood === 'cheer' ? -0.85 : mood === 'spooked' ? -0.5 : 0;
    g.strokeStyle = '#5aa2f5';
    line(g, 0.3, 0.42, 0.12, 0.92, 0.12 + up);
    g.fillStyle = '#e9b48a';
    dot(g, 0.98, 0.12 + up, 0.15);
    g.translate(1.02, 0.62 + up);
    g.rotate(Math.sin(turn) * 0.06 + stride * 0.12);
    lantern(g, mood === 'spooked' ? 0 : 1);
    g.restore();
}

/** The Decoy Lantern on its post. `lit` falls to 0 as it burns out. */
export function drawDecoy(g: Pen, lit: number) {
    g.fillStyle = '#060a1a88';
    dot(g, 0, 1.25, 0.6, 0.18);
    g.strokeStyle = '#7a4d2b';
    g.lineCap = 'round';
    line(g, 0.18, -0.1, 1.2, -0.1, -1.35, 0.5, -1.35);
    g.save();
    g.translate(0.4, -0.5);
    g.scale(1.5, 1.5);
    lantern(g, lit);
    g.restore();
}

const READY: CapturePose['trap'] = {
    doors: 1,
    full: false,
    bang: 0,
    size: 1,
    turn: 0,
};

/** Seconds in which the light in a trap goes around. */
const WHIRL = 1.25;

/** Where a ghost touches the trap, as a ring on the ground that turns. */
function drawReach(g: Pen, radius: number, step: number) {
    const dash = (radius * TAU) / 14;
    glow(g, MINT, 3, 0.3);
    g.strokeStyle = MINT;
    g.lineWidth = 0.13;
    g.setLineDash([dash * 0.45, dash * 0.55]);
    g.lineDashOffset = (-step / STEPS) * dash;
    g.beginPath();
    g.arc(0, 0, radius, 0, TAU);
    g.stroke();
    g.setLineDash([]);
}

/** A trap that waits, with its ring. */
export function drawReadyTrap(g: Pen, radius: number, time: number) {
    const step = stepAt(time, WHIRL);
    copy(g, `trap ${radius} ${step}`, 3.1, (pen) => {
        drawReach(pen, radius, step);
        drawTrap(pen, (step / STEPS) * WHIRL, 0);
    });
}

/** Where the ghost goes in, from the middle of the trap. */
export const MOUTH: Point = { x: 0, y: -0.45 };

/** A brass box with two doors on top, another dimension inside and a window in front. */
function drawTrap(g: Pen, time: number, id: number, pose = READY) {
    const { doors, full, bang, size, turn } = pose;
    if (size <= 0) return;
    g.save();
    g.fillStyle = '#060a1a88';
    dot(g, 0, 1.12, 1.5 * size, 0.28 * size);
    g.translate(bang * 0.22, -Math.abs(bang) * 0.22);
    g.rotate(turn + bang * 0.12);
    // It bulges where the ghost bangs.
    g.scale(size * (1 + Math.abs(bang) * 0.1), size);

    // Light from the other dimension.
    if (doors > 0) {
        g.save();
        g.translate(MOUTH.x, MOUTH.y);
        glow(g, VIOLET, 2.1, doors * 0.9);
        g.fillStyle = '#2a0f55';
        dot(g, 0, 0, 1.15, 0.42);
        g.scale(1, 0.38);
        g.lineCap = 'round';
        for (let arm = 0; arm < 3; arm++) {
            g.strokeStyle = [MINT, VIOLET, '#ff8be0'][arm];
            g.lineWidth = 0.15;
            g.beginPath();
            for (let i = 0; i <= 10; i++) {
                const angle = (arm / 3) * TAU + i * 0.38 + (time / WHIRL) * TAU;
                const far = 1.02 * (1 - i / 11);
                g.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
            }
            g.stroke();
        }
        g.restore();
    }

    // The doors, hinged at both ends.
    for (const side of [-1, 1]) {
        g.save();
        g.translate(side * 1.22, MOUTH.y);
        g.scale(side, 1);
        g.rotate(-doors * 2.1);
        g.fillStyle = '#e0a83f';
        g.beginPath();
        g.roundRect(-1.24, -0.16, 1.28, 0.28, 0.08);
        g.fill();
        g.fillStyle = '#8a5a1f';
        dot(g, 0, 0, 0.15);
        g.restore();
    }

    // The box, with feet and rivets.
    g.fillStyle = '#7a4d1c';
    g.fillRect(-1.1, 0.95, 0.4, 0.25);
    g.fillRect(0.7, 0.95, 0.4, 0.25);
    g.fillStyle = '#c98a2e';
    g.beginPath();
    g.roundRect(-1.35, -0.32, 2.7, 1.4, 0.24);
    g.fill();
    g.fillStyle = '#f0c363';
    g.beginPath();
    g.roundRect(-1.35, -0.32, 2.7, 0.3, 0.15);
    g.fill();
    g.fillStyle = '#7a4d1c';
    for (const x of [-1.13, 1.13]) dot(g, x, 0.88, 0.08);
    // Two lamps: ready, or full.
    const alarm = full && Math.sin(time * 30) > 0;
    for (const x of [-1.03, 1.03]) {
        g.fillStyle = full ? (alarm ? '#ff5f8f' : '#7c1f45') : MINT;
        dot(g, x, 0.32, 0.17);
    }

    // The window. A ghost on it says what the box is for.
    g.fillStyle = '#7a4d1c';
    dot(g, 0, 0.4, 0.68, 0.6);
    g.fillStyle = full ? '#6a35c9' : '#1c1440';
    dot(g, 0, 0.4, 0.55, 0.48);
    g.beginPath();
    g.ellipse(0, 0.4, 0.55, 0.48, 0, 0, TAU);
    g.clip();
    g.translate(bang * 0.3, full ? 0.62 : 0.45);
    if (full) {
        g.scale(0.52, 0.52);
        drawGhost(g, {
            id,
            time,
            eyes: { x: Math.sign(bang) * 0.6, y: 0 },
            mood: 'caught',
        });
    } else {
        g.fillStyle = MINT;
        g.beginPath();
        g.arc(0, -0.08, 0.24, Math.PI, 0);
        for (const [x, y] of [
            [0.24, 0.26],
            [0.12, 0.16],
            [0, 0.26],
            [-0.12, 0.16],
            [-0.24, 0.26],
        ])
            g.lineTo(x, y);
        g.fill();
        g.fillStyle = '#1c1440';
        dot(g, -0.09, -0.06, 0.05, 0.07);
        dot(g, 0.09, -0.06, 0.05, 0.07);
    }
    g.restore();
}

/** A whole catch, `time` seconds into the game. `trap` and `ghost` are places in the arena. */
export function drawCapture(
    g: Pen,
    trap: Point,
    id: number,
    time: number,
    pose: CapturePose,
) {
    const { ghost, beam, flash, wink } = pose;
    g.save();
    g.translate(trap.x, trap.y);
    if (ghost) {
        const x = ghost.at.x - trap.x;
        const y = ghost.at.y - trap.y;
        // Light from the trap that holds the ghost.
        const far = Math.hypot(x - MOUTH.x, y - MOUTH.y) || 1;
        const nx = (-(y - MOUTH.y) / far) * 1.3 * ghost.size;
        const ny = ((x - MOUTH.x) / far) * 1.3 * ghost.size;
        g.fillStyle = '#b9ffe4';
        g.globalAlpha = beam * (0.34 + Math.sin(time * 40) * 0.08);
        g.beginPath();
        g.moveTo(MOUTH.x - 0.35, MOUTH.y);
        g.lineTo(x + nx, y + ny);
        g.lineTo(x - nx, y - ny);
        g.lineTo(MOUTH.x + 0.35, MOUTH.y);
        g.fill();
        g.globalAlpha = 1;
    }
    drawTrap(g, time, id, pose.trap);
    if (ghost) {
        g.save();
        g.translate(ghost.at.x - trap.x, ghost.at.y - trap.y);
        // Pulls it long toward the trap without turning it over.
        g.rotate(ghost.turn);
        g.scale(1 + ghost.stretch * 0.7, 1 - ghost.stretch * 0.35);
        g.rotate(-ghost.turn);
        g.scale(ghost.size, ghost.size);
        drawGhost(g, {
            id,
            time,
            eyes: { x: Math.cos(ghost.turn), y: Math.sin(ghost.turn) },
            mood: 'caught',
        });
        g.restore();
    }
    if (flash > 0) {
        glow(g, '#ffffff', 3.2, flash);
        g.strokeStyle = '#ffffff';
        g.globalAlpha = flash;
        g.lineWidth = 0.2 * flash;
        g.beginPath();
        g.arc(0, 0, 1.4 + (1 - flash) * 2.2, 0, TAU);
        g.stroke();
        g.globalAlpha = 1;
    }
    if (wink !== undefined) {
        const bright = Math.sin(wink * Math.PI);
        glow(g, MINT, 2.4, bright);
        g.rotate(wink * 0.8);
        g.fillStyle = '#ffffff';
        const long = 2 * bright;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
            const far = i % 2 ? long * 0.12 : long;
            g.lineTo(
                Math.cos((i / 8) * TAU) * far,
                Math.sin((i / 8) * TAU) * far,
            );
        }
        g.fill();
    }
    g.restore();
}

/** Makes the copies that a run needs from its first second, so that none of them holds up a frame. */
export function prepare(trapRadius: number) {
    const spare = document.createElement('canvas').getContext('2d') as Pen;
    const look = { walked: 0, quick: false, mood: 'play' } as const;
    // A little past the start of each step, so that rounding can't miss one.
    for (let i = 0; i < STEPS; i++) {
        const part = (i + 0.5) / STEPS;
        drawReadyTrap(spare, trapRadius, part * WHIRL);
        for (const mood of ['float', 'eager', 'caught'] as const)
            for (let id = 0; id < 3; id++)
                drawGhost(spare, {
                    id,
                    // Each ghost is that far ahead of the others.
                    time:
                        part * (mood === 'caught' ? PANIC : WAVE) - id * AHEAD,
                    eyes: { x: Math.cos(part * TAU), y: Math.sin(part * TAU) },
                    mood,
                });
        for (const facing of [-1, 1])
            for (const moving of [false, true])
                drawKid(spare, {
                    ...look,
                    facing,
                    moving,
                    time: part * 2,
                    walked: part * PACE,
                });
    }
}

/** Mist where a ghost is about to rise. `near` goes from 0 to 1. */
export function drawMist(g: Pen, time: number, near: number) {
    g.save();
    g.globalAlpha = near;
    glow(g, '#a9c8ff', 2.4, 0.7);
    g.strokeStyle = '#dbe6ff';
    g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
        const turn = time * 4 + (i / 3) * TAU;
        g.lineWidth = 0.14;
        g.beginPath();
        g.ellipse(0, 0.6 - i * 0.35, 1.1 - i * 0.25, 0.3, 0, turn, turn + 2.4);
        g.stroke();
    }
    g.restore();
}

/** Paints a yard once, `wide` arena units across. */
export function paintYard(yard: 1 | 2, wide: number) {
    const made = document.createElement('canvas');
    made.width = made.height = wide * DOTS;
    const g = made.getContext('2d') as Pen;
    const random = randomFrom(yard * 31).next;
    g.scale(DOTS, DOTS);
    const [near, far, blade] =
        yard === 1
            ? ['#27506a', '#122a48', '#3b7480']
            : ['#3d3f72', '#1c1b44', '#5a5a92'];
    const light = g.createRadialGradient(
        wide / 2,
        wide * 0.4,
        1,
        wide / 2,
        wide / 2,
        wide * 0.75,
    );
    light.addColorStop(0, near);
    light.addColorStop(1, far);
    g.fillStyle = light;
    g.fillRect(0, 0, wide, wide);

    // Blades of grass and a few flowers.
    g.strokeStyle = blade;
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
        const x = random() * wide;
        const y = 1.5 + random() * (wide - 1.5);
        g.globalAlpha = 0.3 + random() * 0.4;
        line(g, 0.07, x - 0.16, y - 0.24, x, y, x + 0.04, y - 0.36);
        line(g, 0.07, x, y, x + 0.24, y - 0.2);
    }
    for (let i = 0; i < 12; i++) {
        g.globalAlpha = 0.5;
        g.fillStyle = i % 2 ? '#ffe9a8' : '#ffc1dc';
        dot(g, random() * wide, 2 + random() * (wide - 2), 0.12);
    }
    g.globalAlpha = 1;

    if (yard === 2)
        for (const [x, y] of [
            [2.2, 3.2],
            [18.3, 11.2],
            [1.7, 14.6],
            [10.2, 18.6],
        ]) {
            g.fillStyle = '#12113088';
            dot(g, x, y + 0.7, 0.95, 0.25);
            g.fillStyle = '#6b6d9c';
            g.beginPath();
            g.roundRect(
                x - 0.65,
                y - 0.85,
                1.3,
                1.55,
                [0.65, 0.65, 0.08, 0.08],
            );
            g.fill();
            g.strokeStyle = '#4b4c7c';
            line(g, 0.11, x - 0.28, y - 0.15, x + 0.28, y - 0.15);
            line(g, 0.11, x - 0.2, y + 0.15, x + 0.2, y + 0.15);
        }

    // A fence along the back.
    const wood = yard === 1 ? '#7d8fb8' : '#6a6aa0';
    g.fillStyle = yard === 1 ? '#5c6c98' : '#4c4c80';
    g.fillRect(0, 0.45, wide, 0.22);
    for (let x = 0.1; x < wide; x += 0.95) {
        g.fillStyle = wood;
        g.beginPath();
        g.moveTo(x, 1.15);
        g.lineTo(x, 0.3);
        g.lineTo(x + 0.35, 0);
        g.lineTo(x + 0.7, 0.3);
        g.lineTo(x + 0.7, 1.15);
        g.fill();
    }
    return made;
}
