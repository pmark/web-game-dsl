import { touchLikeApp } from '../../src/gamespec/touch.js';
import { createPainter } from './paint.js';
import { palettes } from './palettes.js';
import {
    SHORT_SIDE,
    type Stone,
    type Tool,
    createSea,
    stones as fields,
    scenes,
} from './sea.js';

const find = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector) as T;
const canvas = find<HTMLCanvasElement>('#sea');
const stoneLayer = find('#stones');
const hint = find('#hint');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** From the best to the least a phone may need: grains, then dots per point. */
const QUALITY = [
    { grains: 52000, sharpness: 2 },
    { grains: 36000, sharpness: 1.5 },
    { grains: 24000, sharpness: 1 },
    { grains: 14000, sharpness: 0.75 },
    { grains: 8000, sharpness: 0.5 },
    // For browsers that draw without a graphics processor. It has no haze.
    { grains: 600, sharpness: 0.25 },
];
const TAP_SECONDS = 0.25;
const TAP_REACH = 9;

const TOOLS: { id: Tool; name: string; hint: string; art: string }[] = [
    {
        id: 'well',
        name: 'Well',
        hint: 'Tap to drop a well. Hold to gather, then let go.',
        art: '<circle class="solid" cx="26" cy="26" r="5"/><circle cx="26" cy="26" r="12"/>',
    },
    {
        id: 'spring',
        name: 'Spring',
        hint: 'A spring pushes everything away.',
        art: '<circle cx="26" cy="26" r="6"/><path d="M26 14v-4M26 42v-4M14 26h-4M42 26h-4M17.5 17.5l-2.8-2.8M37.300 37.300l-2.800-2.800M17.500 34.500l-2.800 2.800M37.300 14.700l-2.800 2.800"/>',
    },
    {
        id: 'whirl',
        name: 'Whirl',
        hint: 'A whirl spins what it catches.',
        art: '<g class="turn"><path d="M26 26c0-5 8-5 8 1s-9 10-14 5-3-17 7-17 15 8 14 14"/></g>',
    },
    {
        id: 'magnet',
        name: 'Magnet',
        hint: 'Magnets sort the grains by color. Every second one is the other pole.',
        art: '<circle cx="26" cy="26" r="12"/><path d="M26 20.500v11M20.500 26h11"/>',
    },
    {
        id: 'wind',
        name: 'Wind',
        hint: 'Draw a line and the grains will follow it.',
        art: '<path d="M10 21h22c6 0 6-9 0-9-3 0-4 2-4 4M10 28h29M10 35h16c6 0 6 8 1 8"/>',
    },
];
const SOUTH = '<circle cx="26" cy="26" r="12"/><path d="M20.500 26h11"/>';

const sea = createSea(QUALITY[0].grains, Date.now());
let painter = createPainter(canvas);
/** Keeps the best picture however slow it is, for taking pictures. */
const best = location.search === '?best';
let quality = painter?.software && !best ? QUALITY.length - 1 : 0;
let tool: Tool = 'well';
let scene = 0;
let palette = 0;
/** Screen points to one unit of the sea. */
let scale = 1;

function say(text: string) {
    hint.textContent = text;
    hint.classList.remove('gone');
    clearTimeout(hideHint);
    hideHint = window.setTimeout(() => hint.classList.add('gone'), 6000);
}
let hideHint = 0;

function resize() {
    const { innerWidth: width, innerHeight: height } = window;
    if (!width || !height) return;
    scale = Math.min(width, height) / SHORT_SIDE;
    sea.margin.top = find('#top').offsetHeight / scale + 20;
    sea.margin.bottom = find('#tools').offsetHeight / scale + 24;
    const across = width / scale / sea.width;
    const down = height / scale / sea.height;
    for (const finger of fingers.values()) {
        finger.x *= across;
        finger.startX *= across;
        finger.y *= down;
        finger.startY *= down;
    }
    sea.resize(width / scale, height / scale);
    const { sharpness, grains } = QUALITY[quality];
    const dots = Math.min(devicePixelRatio, 2) * (sharpness / 2);
    painter?.resize(Math.round(width * dots), Math.round(height * dots));
    sea.grains.count = grains;
}

function choosePalette(index: number) {
    palette = index % palettes.length;
    const { ink, ground } = palettes[palette];
    document.documentElement.style.setProperty('--ink', ink);
    document.documentElement.style.setProperty('--ground', ground[0]);
}

function setLoose(loose: boolean) {
    sea.loose = loose;
    find('#loose').setAttribute('aria-pressed', String(loose));
}

function openScene(index: number) {
    scene = index % scenes.length;
    const next = scenes[scene];
    sea.clear();
    next.set(sea);
    setLoose(next.loose && !calm);
    choosePalette(next.palette);
    find('#scene span').textContent = next.name;
}

function chooseTool(id: Tool) {
    tool = id;
    for (const button of find('#tools').querySelectorAll('button'))
        button.setAttribute('aria-pressed', String(button.dataset.tool === id));
}

for (const { id, name, hint: about, art } of TOOLS) {
    const button = document.createElement('button');
    button.dataset.tool = id;
    button.innerHTML = `<svg viewBox="6 6 40 40" aria-hidden="true">${art.replace(
        'class="turn"',
        '',
    )}</svg>${name}`;
    button.addEventListener('click', () => {
        chooseTool(id);
        say(about);
    });
    find('#tools').append(button);
}
find('#scene').addEventListener('click', () => openScene(scene + 1));
find('#palette').addEventListener('click', () => {
    choosePalette(palette + 1);
    say(palettes[palette].name);
});
find('#loose').addEventListener('click', () => {
    setLoose(!sea.loose);
    say(
        sea.loose
            ? 'The stones move each other now. Flick one.'
            : 'The stones stay where you put them.',
    );
});
find('#clear').addEventListener('click', () => {
    sea.clear();
    say('Still water. Tap anywhere to start.');
});

type Finger = {
    x: number;
    y: number;
    startX: number;
    startY: number;
    since: number;
    lastMove: number;
    vx: number;
    vy: number;
    tool: Tool;
    pole: number;
    stone?: Stone;
    dragged: boolean;
};
const fingers = new Map<number, Finger>();
const seconds = () => performance.now() / 1000;

canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    const x = event.clientX / scale;
    const y = event.clientY / scale;
    const now = seconds();
    const stone = sea.stones
        .filter((s) => !s.held && Math.hypot(s.x - x, s.y - y) < 30)
        .sort(
            (a, b) =>
                Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
        )[0];
    if (stone) stone.held = true;
    const pole = sea.nextPole();
    fingers.set(event.pointerId, {
        x,
        y,
        startX: x,
        startY: y,
        since: now,
        lastMove: now,
        vx: 0,
        vy: 0,
        tool,
        pole: tool === 'magnet' ? pole : 1,
        stone,
        dragged: false,
    });
    if (stone || tool === 'wind') return;
    const field = fields[tool];
    const sign = tool === 'magnet' ? pole : 1;
    sea.fingers.set(event.pointerId, {
        ...field,
        x,
        y,
        // Stronger than a stone, and wide enough to see around a fingertip.
        pull: (field.pull ?? 0) * 1.7 * sign,
        swirl: (field.swirl ?? 0) * 1.7,
        core: field.core * 1.6,
    });
});

canvas.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const x = event.clientX / scale;
    const y = event.clientY / scale;
    const now = seconds();
    const passed = Math.max(0.004, now - finger.lastMove);
    finger.vx += ((x - finger.x) / passed - finger.vx) * 0.4;
    finger.vy += ((y - finger.y) / passed - finger.vy) * 0.4;
    finger.lastMove = now;
    if (Math.hypot(x - finger.startX, y - finger.startY) > TAP_REACH)
        finger.dragged = true;
    const { stone } = finger;
    if (stone) {
        if (finger.dragged) {
            // By how far the finger went, so that it doesn't jump when grabbed.
            stone.x += x - finger.x;
            stone.y += y - finger.y;
            stone.vx = 0;
            stone.vy = 0;
        }
    } else if (finger.tool === 'wind') {
        const far = Math.hypot(x - finger.x, y - finger.y);
        // Wait until there is a direction worth following.
        if (far < 12) return;
        const steps = Math.min(12, Math.ceil(far / 18));
        const speed = 260 / far;
        for (let i = 1; i <= steps; i++)
            sea.blow(
                finger.x + ((x - finger.x) * i) / steps,
                finger.y + ((y - finger.y) * i) / steps,
                (x - finger.x) * speed,
                (y - finger.y) * speed,
            );
    } else {
        const field = sea.fingers.get(event.pointerId);
        if (field) {
            field.x = x;
            field.y = y;
        }
    }
    finger.x = x;
    finger.y = y;
});

function lift(event: PointerEvent) {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    fingers.delete(event.pointerId);
    sea.fingers.delete(event.pointerId);
    const now = seconds();
    const held = now - finger.since;
    const tapped =
        event.type === 'pointerup' && !finger.dragged && held < TAP_SECONDS;
    const { stone, x, y } = finger;
    if (stone) {
        stone.held = false;
        if (tapped) sea.stones = sea.stones.filter((s) => s !== stone);
        else if (finger.dragged && now - finger.lastMove < 0.08) {
            stone.vx = finger.vx;
            stone.vy = finger.vy;
        }
        return;
    }
    if (finger.tool === 'wind') return;
    if (tapped) {
        sea.add(finger.tool, x, y, { pole: finger.pole });
        return;
    }
    if (event.type !== 'pointerup') return;
    // What a finger gathered flies out again, and a spring falls back in.
    const full = Math.min(1, held / 1.4);
    sea.bursts.push({
        x,
        y,
        pull: (finger.tool === 'spring' ? 90000 : -210000) * full,
        core: 34,
        reach: 330,
        left: 0.16,
    });
}
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);

const pictures = new Map<Stone, SVGElement>();
function drawStones() {
    for (const [stone, picture] of pictures)
        if (!sea.stones.includes(stone)) {
            picture.remove();
            pictures.delete(stone);
        }
    for (const stone of sea.stones) {
        let picture = pictures.get(stone);
        if (!picture) {
            picture = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'svg',
            );
            picture.setAttribute('viewBox', '0 0 52 52');
            picture.innerHTML =
                stone.tool === 'magnet' && stone.pole < 0
                    ? SOUTH
                    : TOOLS.find(({ id }) => id === stone.tool)?.art ?? '';
            stoneLayer.append(picture);
            pictures.set(stone, picture);
        }
        picture.style.transform = `translate(${stone.x * scale}px, ${
            stone.y * scale
        }px) scale(${stone.held ? 1.25 : 1})`;
    }
}

/** Frames to watch before judging, and how long to wait for them. */
const SAMPLE = 40;
const PATIENCE = 0.8;
let gaps: number[] = [];
let watched = 0;
/** The typical gap at the last, better quality, once it has been lowered. */
let gapBefore = 0;
let settled = best;
/** Gives up grains and sharpness until the picture is smooth. */
function keepSmooth(gap: number) {
    if (settled || gap > 0.2) return;
    gaps.push(gap);
    watched += gap;
    if (gaps.length < SAMPLE && watched < PATIENCE) return;
    const typical = gaps.sort((a, b) => a - b)[gaps.length >> 1];
    gaps = [];
    watched = 0;
    if (gapBefore && typical > gapBefore * 0.93) {
        // Less to draw didn't help, so the phone is saving power. Go back.
        quality--;
        settled = true;
        resize();
    } else if (typical > 0.0185 && quality < QUALITY.length - 1) {
        gapBefore = typical;
        quality++;
        resize();
    } else gapBefore = 0;
}

let last = 0;
function frame(now: number) {
    requestAnimationFrame(frame);
    const gap = (now - last) / 1000;
    last = now;
    if (!painter) return;
    keepSmooth(gap);
    const passed = Math.min(1 / 30, gap) * (calm ? 0.35 : 1);
    if (passed <= 0) return;
    sea.step(passed);
    painter.draw(
        sea,
        sea.grains.count,
        passed,
        palettes[palette],
        quality < QUALITY.length - 1,
    );
    drawStones();
}

touchLikeApp(canvas);
// Browsers drop the picture of a page that has been away for long.
canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    painter = undefined;
});
canvas.addEventListener('webglcontextrestored', () => {
    painter = createPainter(canvas);
    resize();
});
window.addEventListener('resize', resize);
chooseTool('well');
resize();
openScene(0);
say(
    painter
        ? 'Tap to drop a well. Hold to gather, then let go.'
        : 'This toy needs a newer browser to draw its grains.',
);
requestAnimationFrame((now) => {
    last = now;
    requestAnimationFrame(frame);
});
