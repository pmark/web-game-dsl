/**
 * Draws Fathom from snapshots. Rock, weed and light are painted once per floor
 * or size and reused, so a frame is a few picture copies and small shapes.
 */
import { randomFrom } from '../../src/gamespec/random.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import type { Point } from '../../src/gamespec/spec.js';
import { type Floor, HEIGHT, WIDTH } from './levels.js';

type Entity = GameSnapshot['entities'][number];
type Context = CanvasRenderingContext2D;
/** Whose ghost swims along. */
export type RivalName = 'AI' | 'You';
type GhostView = Readonly<{ name: RivalName; at: Point | undefined }>;
type Speck = {
    at: Point;
    going: Point;
    age: number;
    life: number;
    size: number;
    color: string;
};

const TURN = Math.PI * 2;
/** Water and rock at the top and at the bottom of the dive. */
const TOP = { water: [22, 128, 150], rock: [9, 62, 84], edge: [70, 178, 176] };
const DEEP = { water: [30, 24, 78], rock: [12, 9, 34], edge: [122, 84, 190] };

export function colors(depth: number) {
    const part = (depth - 1) / 9;
    const mix = (name: keyof typeof TOP) =>
        `rgb(${TOP[name]
            .map((from, i) => Math.round(from + (DEEP[name][i] - from) * part))
            .join()})`;
    return { water: mix('water'), rock: mix('rock'), edge: mix('edge') };
}

export function sheet(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const g = canvas.getContext('2d');
    if (!g) throw new Error('No 2D canvas context');
    return { canvas, g };
}

function disc(g: Context, x: number, y: number, r: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TURN);
    g.fill();
}

/** Everything on a floor that never moves. */
export function paintFloor(g: Context, floor: Floor, unit: number) {
    const { rows, depth } = floor;
    const random = randomFrom(depth, 'art', ...rows);
    const look = colors(depth);
    const rock = (x: number, y: number) => rows[y]?.[x] === '#';
    g.save();
    g.scale(unit, unit);
    g.fillStyle = look.water;
    g.fillRect(0, 0, WIDTH, HEIGHT);
    // Pale sand in the open, so the way through reads at a glance.
    g.globalAlpha = 0.1;
    rows.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            if (letter === '#') return;
            for (let i = 0; i < 3; i++)
                disc(
                    g,
                    x + random.next(),
                    y + random.next(),
                    0.04 + random.next() * 0.1,
                    '#fff',
                );
        }),
    );
    g.globalAlpha = 1;
    /** All the rock as one worn shape, `size` from the middle of each cell. */
    function reef(size: number, color: string, dy = 0) {
        g.fillStyle = color;
        g.beginPath();
        rows.forEach((row, y) =>
            [...row].forEach((letter, x) => {
                if (letter !== '#') return;
                g.moveTo(x + 0.5 + size, y + 0.5 + dy);
                g.arc(x + 0.5, y + 0.5 + dy, size, 0, TURN);
                const right = rock(x + 1, y);
                const down = rock(x, y + 1);
                if (right) g.rect(x + 0.5, y + 0.5 + dy - size, 1, size * 2);
                if (down) g.rect(x + 0.5 - size, y + 0.5 + dy, size * 2, 1);
                if (right && down && rock(x + 1, y + 1))
                    g.rect(x + 0.5, y + 0.5 + dy, 1, 1);
            }),
        );
        g.fill();
    }
    reef(0.56, 'rgba(0, 0, 20, 0.28)', 0.16);
    reef(0.55, look.edge);
    reef(0.46, look.rock);
    // Barnacles on the rock.
    g.globalAlpha = 0.3;
    rows.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            if (letter !== '#' || random.next() > 0.5) return;
            const size = 0.04 + random.next() * 0.07;
            disc(
                g,
                x + 0.3 + random.next() * 0.4,
                y + 0.3 + random.next() * 0.4,
                size,
                look.edge,
            );
        }),
    );
    g.globalAlpha = 1;
    rows.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            if (letter !== '~') return;
            g.lineCap = 'round';
            for (let i = 0; i < 7; i++) {
                const left = x + 0.08 + random.next() * 0.84;
                const foot = y + 0.45 + random.next() * 0.55;
                g.strokeStyle = random.pick(['#2f8f4e', '#46b25f', '#1f6e46']);
                g.lineWidth = 0.09;
                g.beginPath();
                g.moveTo(left, foot);
                g.quadraticCurveTo(
                    left + random.next() * 0.4 - 0.2,
                    foot - 0.25,
                    left + random.next() * 0.3 - 0.15,
                    foot - 0.45 - random.next() * 0.2,
                );
                g.stroke();
            }
        }),
    );
    g.restore();
}

/** A ghost's color, its number among the things that turn, and its bits. */
const GHOSTS = {
    AI: { id: -1, color: '#a8ff8a' },
    You: { id: -2, color: '#ffffff' },
} as const;

/** Pictures of what doesn't turn or bend, drawn once per size. */
function pictures(unit: number) {
    const box = 1.6;
    const picture = (paint: (g: Context) => void) => {
        const { canvas, g } = sheet(box * unit, box * unit);
        g.scale(unit, unit);
        g.translate(box / 2, box / 2);
        paint(g);
        return canvas;
    };
    const glow = (g: Context, r: number, color: string) => {
        const light = g.createRadialGradient(0, 0, 0, 0, 0, r);
        light.addColorStop(0, color);
        light.addColorStop(1, 'transparent');
        disc(g, 0, 0, r, light as unknown as string);
    };
    const ghost = (color: string) =>
        picture((g) => {
            g.fillStyle = color;
            g.strokeStyle = color;
            g.lineWidth = 0.06;
            g.beginPath();
            g.ellipse(0, 0, 0.4, 0.29, 0, 0, TURN);
            g.stroke();
            g.globalAlpha = 0.4;
            g.fill();
            g.globalAlpha = 1;
            g.beginPath();
            g.ellipse(-0.45, 0, 0.05, 0.2, 0, 0, TURN);
            g.fill();
            disc(g, 0.14, 0, 0.12, color);
        });
    /** A name tag, which doesn't turn with its ghost. */
    const tag = (name: RivalName) =>
        picture((g) => {
            g.font = '800 0.42px system-ui, sans-serif';
            g.textAlign = 'center';
            g.lineJoin = 'round';
            g.lineWidth = 0.12;
            g.strokeStyle = '#06101f';
            g.strokeText(name, 0, -0.42);
            g.fillStyle = GHOSTS[name].color;
            g.fillText(name, 0, -0.42);
        });
    return {
        box,
        ghostAI: ghost(GHOSTS.AI.color),
        ghostYou: ghost(GHOSTS.You.color),
        tagAI: tag('AI'),
        tagYou: tag('You'),
        pearl: picture((g) => {
            glow(g, 0.8, 'rgba(255, 236, 200, 0.75)');
            disc(g, 0, 0, 0.29, '#e8b9c8');
            disc(g, -0.02, -0.03, 0.25, '#fff4ec');
            disc(g, -0.1, -0.11, 0.08, '#fff');
        }),
        jet: picture((g) => {
            glow(g, 0.75, 'rgba(120, 240, 255, 0.6)');
            disc(g, 0, 0, 0.33, '#c9fbff');
            disc(g, 0, 0, 0.27, '#1fb6d6');
            g.fillStyle = '#fff';
            for (const x of [-0.17, 0.03]) {
                g.beginPath();
                g.moveTo(x, -0.15);
                g.lineTo(x + 0.16, 0);
                g.lineTo(x, 0.15);
                g.fill();
            }
        }),
        urchin: picture((g) => {
            g.strokeStyle = '#8d3aa6';
            g.lineWidth = 0.07;
            g.lineCap = 'round';
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * TURN;
                const r = i % 2 ? 0.4 : 0.47;
                g.beginPath();
                g.moveTo(0, 0);
                g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
                g.stroke();
            }
            disc(g, 0, 0, 0.27, '#4b1a56');
            disc(g, 0, 0, 0.18, '#e0457b');
            disc(g, -0.05, -0.06, 0.06, '#ffb0c8');
        }),
        coral: picture((g) => {
            disc(g, 0, 0.05, 0.5, '#a63a3a');
            for (const [x, y, r] of [
                [-0.2, -0.15, 0.26],
                [0.2, -0.18, 0.25],
                [0, 0.2, 0.29],
                [-0.26, 0.17, 0.2],
                [0.28, 0.15, 0.2],
            ]) {
                disc(g, x, y, r, '#ff7d5c');
                disc(g, x - 0.04, y - 0.05, r * 0.55, '#ffa98a');
            }
            g.strokeStyle = '#7c2430';
            g.lineWidth = 0.05;
            g.beginPath();
            g.moveTo(-0.3, -0.32);
            g.lineTo(-0.05, -0.05);
            g.lineTo(-0.12, 0.12);
            g.lineTo(0.22, 0.34);
            g.moveTo(-0.05, -0.05);
            g.lineTo(0.28, -0.2);
            g.stroke();
        }),
        closed: picture((g) => {
            disc(g, 0, 0, 0.5, '#26303f');
            disc(g, 0, 0, 0.42, '#6b7a8f');
            g.strokeStyle = '#26303f';
            g.lineWidth = 0.08;
            g.beginPath();
            g.moveTo(-0.28, -0.28);
            g.lineTo(0.28, 0.28);
            g.moveTo(0.28, -0.28);
            g.lineTo(-0.28, 0.28);
            g.stroke();
            disc(g, 0, 0, 0.13, '#d94b4b');
        }),
        open: picture((g) => {
            glow(g, 0.8, 'rgba(140, 255, 170, 0.9)');
            disc(g, 0, 0, 0.48, '#d8ffe0');
            disc(g, 0, 0, 0.4, '#04121c');
        }),
    };
}

/** How dark the water gets away from the light, from 0 to 1. */
const gloom = (depth: number) => 0.12 + (depth - 1) * 0.045;

/** Dark water with a pool of light around the diver, larger than the floor. */
function paintDark(unit: number, depth: number) {
    // Soft, so a quarter of the size looks the same.
    const scale = unit / 4;
    const { canvas, g } = sheet(WIDTH * 2 * scale, HEIGHT * 2 * scale);
    const [x, y] = [WIDTH * scale, HEIGHT * scale];
    const strength = gloom(depth);
    const light = g.createRadialGradient(x, y, 2 * scale, x, y, 11 * scale);
    light.addColorStop(0, 'rgba(2, 4, 24, 0)');
    light.addColorStop(1, `rgba(2, 4, 24, ${strength})`);
    g.fillStyle = light;
    g.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
}

const BITS: Readonly<Record<string, readonly string[]>> = {
    coral: ['#ff7d5c', '#ffa98a', '#a63a3a'],
    urchin: ['#e0457b', '#4b1a56'],
    jelly: ['#ff9be8', '#c77dff'],
    eel: ['#e6d13c', '#5c7a1f'],
    pearl: ['#fff4ec', '#ffe2a8'],
    jet: ['#c9fbff', '#5fe3ff'],
};

/**
 * A painter for one canvas. `load` a floor, then `draw` each frame. Give it a
 * second canvas `under` the first to paint the floor there only once. The
 * light then stays still, because moving it costs a phone ten frames a second.
 */
export function createArt(under?: HTMLCanvasElement) {
    let floor: Floor | undefined;
    let unit = 0;
    const ground = under ?? sheet(1, 1).canvas;
    let dark = sheet(1, 1).canvas;
    let pics: ReturnType<typeof pictures> | undefined;
    let specks: Speck[] = [];
    let trail: Point[] = [];
    const facing = new Map<number, number>();
    const before = new Map<number, Point>();
    let swimming = new Set<RivalName>();
    let random = randomFrom(0, 'bubbles');
    let wake = 0;

    function paint() {
        if (!floor || !unit) return;
        const g = ground.getContext('2d');
        if (!g) return;
        ground.width = Math.round(WIDTH * unit);
        ground.height = Math.round(HEIGHT * unit);
        paintFloor(g, floor, unit);
        if (under) {
            g.fillStyle = `rgba(2, 4, 24, ${gloom(floor.depth) / 2})`;
            g.fillRect(0, 0, ground.width, ground.height);
        } else dark = paintDark(unit, floor.depth);
    }

    function burst(at: Point, bits: readonly string[], count: number) {
        for (let i = 0; i < count; i++) {
            const angle = random.next() * TURN;
            const speed = 1 + random.next() * 5;
            specks.push({
                at,
                going: {
                    x: Math.cos(angle) * speed,
                    y: Math.sin(angle) * speed,
                },
                age: 0,
                life: 0.3 + random.next() * 0.4,
                size: 0.06 + random.next() * 0.12,
                color: random.pick(bits),
            });
        }
    }

    function drawJelly(g: Context, { at, id }: Entity, tick: number) {
        const squeeze = Math.sin(tick * 0.5 + id) * 0.05;
        g.strokeStyle = '#ff9be8';
        g.lineWidth = 0.05;
        g.beginPath();
        for (const x of [-0.18, -0.06, 0.06, 0.18]) {
            g.moveTo(at.x + x, at.y);
            g.quadraticCurveTo(
                at.x + x + Math.sin(tick * 0.4 + x * 20) * 0.12,
                at.y + 0.25,
                at.x + x * 0.8,
                at.y + 0.46 - squeeze,
            );
        }
        g.stroke();
        g.fillStyle = '#c77dff';
        g.beginPath();
        g.ellipse(
            at.x,
            at.y + 0.04,
            0.34 + squeeze,
            0.34 - squeeze,
            0,
            Math.PI,
            0,
        );
        g.fill();
        g.fillStyle = '#f3c6ff';
        g.beginPath();
        g.ellipse(at.x - 0.08, at.y - 0.12, 0.1, 0.07, -0.4, 0, TURN);
        g.fill();
    }

    function drawEel(g: Context, { at, id, statuses }: Entity, tick: number) {
        const angle = facing.get(id) ?? 0;
        g.save();
        g.translate(at.x, at.y);
        g.rotate(angle);
        g.lineCap = 'round';
        for (const [width, color] of [
            [0.34, '#3f5716'],
            [0.24, statuses?.includes('jetting') ? '#8ff3ff' : '#c9d13c'],
        ] as const) {
            g.strokeStyle = color;
            g.lineWidth = width;
            g.beginPath();
            g.moveTo(0.18, 0);
            for (let i = 1; i <= 6; i++)
                g.lineTo(0.18 - i * 0.15, Math.sin(tick * 0.9 + i) * 0.022 * i);
            g.stroke();
        }
        disc(g, 0.2, -0.09, 0.06, '#fff');
        disc(g, 0.2, 0.09, 0.06, '#fff');
        disc(g, 0.23, -0.09, 0.03, '#200');
        disc(g, 0.23, 0.09, 0.03, '#200');
        g.restore();
    }

    function drawDiver(g: Context, { at, id, statuses }: Entity, tick: number) {
        const has = (status: string) => statuses?.includes(status) ?? false;
        const angle = facing.get(id) ?? Math.PI / 2;
        g.save();
        g.translate(at.x, at.y);
        if (has('jetting')) {
            g.globalAlpha = 0.35;
            disc(g, 0, 0, 0.58 + Math.sin(tick * 3) * 0.05, '#9ff4ff');
            g.globalAlpha = 1;
        }
        g.rotate(angle + (has('dazed') ? Math.sin(tick * 2) * 0.5 : 0));
        // Propeller, hull, then porthole.
        const spin = Math.cos(tick * 2.4) * 0.2;
        g.fillStyle = '#7a4a12';
        g.beginPath();
        g.ellipse(-0.42, 0, 0.06, 0.08 + Math.abs(spin), 0, 0, TURN);
        g.fill();
        for (const [grow, color] of [
            [0.05, '#5a3208'],
            [0, has('dazed') ? '#ff6b5e' : '#ffc933'],
        ] as const) {
            g.fillStyle = color;
            g.beginPath();
            g.ellipse(0, 0, 0.4 + grow, 0.29 + grow, 0, 0, TURN);
            g.fill();
        }
        g.fillStyle = '#ffe58a';
        g.beginPath();
        g.ellipse(-0.05, -0.14, 0.2, 0.06, 0, 0, TURN);
        g.fill();
        disc(g, 0.14, 0, 0.17, '#5a3208');
        disc(g, 0.14, 0, 0.125, '#bdf3ff');
        disc(g, 0.17, -0.04, 0.045, '#fff');
        g.restore();
    }

    /** Turns something toward its heading, the short way round. */
    function turn(id: number, at: Point, seconds: number) {
        const old = before.get(id);
        before.set(id, at);
        if (!old) return;
        const [dx, dy] = [at.x - old.x, at.y - old.y];
        if (Math.abs(dx) + Math.abs(dy) < 0.004) return;
        const now = facing.get(id) ?? Math.atan2(dy, dx);
        const off = Math.atan2(dy, dx) - now;
        const short = Math.atan2(Math.sin(off), Math.cos(off));
        facing.set(id, now + short * Math.min(1, seconds * 18));
    }

    /** A ghost under everything alive. It leaves in a burst at the hatch. */
    function drawGhost(g: Context, { name, at }: GhostView, seconds: number) {
        if (!pics) return;
        const { id, color } = GHOSTS[name];
        if (!at) {
            const last = before.get(id);
            if (swimming.delete(name) && last) burst(last, [color], 14);
            return;
        }
        swimming.add(name);
        turn(id, at, seconds);
        const { box } = pics;
        g.save();
        g.translate(at.x, at.y);
        g.globalAlpha = 0.8;
        g.drawImage(pics[`tag${name}`], -box / 2, -box / 2, box, box);
        g.rotate(facing.get(id) ?? Math.PI / 2);
        g.drawImage(pics[`ghost${name}`], -box / 2, -box / 2, box, box);
        g.restore();
    }

    return {
        /** Shows a new floor and forgets the old one's bubbles. */
        load(next: Floor) {
            floor = next;
            specks = [];
            trail = [];
            facing.clear();
            before.clear();
            swimming = new Set();
            random = randomFrom(next.depth, 'bubbles');
            paint();
        },
        resize(next: number) {
            unit = next;
            pics = pictures(unit);
            paint();
        },
        /** Starts the effects that one tick sets off. */
        ticked(old: GameSnapshot, now: GameSnapshot) {
            for (const { kind, at } of now.left ?? [])
                burst(at, BITS[kind] ?? ['#fff'], kind === 'coral' ? 26 : 16);
            if (now.counters.hearts < old.counters.hearts) {
                const diver = now.entities.find(({ kind }) => kind === 'diver');
                if (diver) burst(diver.at, ['#ff6b5e', '#fff'], 24);
            }
        },
        draw(
            g: Context,
            frame: Readonly<{
                entities: readonly Entity[];
                tick: number;
                seconds: number;
                open: boolean;
                ghosts?: readonly GhostView[];
            }>,
        ) {
            if (!floor || !pics) return;
            const { entities, tick, seconds, open, ghosts = [] } = frame;
            if (under) g.clearRect(0, 0, g.canvas.width, g.canvas.height);
            else g.drawImage(ground, 0, 0);
            const { box } = pics;
            const place = (picture: HTMLCanvasElement, at: Point, size = 1) =>
                g.drawImage(
                    picture,
                    at.x - (box / 2) * size,
                    at.y - (box / 2) * size,
                    box * size,
                    box * size,
                );
            g.save();
            g.scale(unit, unit);
            const diver = entities.find(({ kind }) => kind === 'diver');
            // Under everything that matters, so the deep stays readable.
            if (diver && !under)
                g.drawImage(
                    dark,
                    diver.at.x - WIDTH,
                    diver.at.y - HEIGHT,
                    WIDTH * 2,
                    HEIGHT * 2,
                );
            for (const { id, at, kind } of entities)
                if (kind === 'diver' || kind === 'eel') turn(id, at, seconds);
            if (diver) {
                const last = trail[trail.length - 1];
                if (
                    !last ||
                    Math.hypot(last.x - diver.at.x, last.y - diver.at.y) > 0.4
                )
                    trail.push(diver.at);
                g.globalAlpha = 0.5;
                g.fillStyle = '#ffe58a';
                g.beginPath();
                for (const { x, y } of trail) {
                    g.moveTo(x + 0.06, y);
                    g.arc(x, y, 0.06, 0, TURN);
                }
                g.fill();
                g.globalAlpha = 1;
                const jetting = diver.statuses?.includes('jetting');
                wake += seconds * (jetting ? 60 : 10);
                for (; wake >= 1; wake--)
                    specks.push({
                        at: diver.at,
                        going: {
                            x: random.next() * 1.6 - 0.8,
                            y: random.next() * 1.6 - 1.2,
                        },
                        age: 0,
                        life: 0.35 + random.next() * 0.4,
                        size: 0.05 + random.next() * (jetting ? 0.16 : 0.07),
                        color: jetting ? '#c9fbff' : '#8fd8e6',
                    });
            }
            for (const entity of entities) {
                const { kind, at, id } = entity;
                const bob = Math.sin(tick * 0.3 + id) * 0.05;
                if (kind === 'hatch')
                    place(
                        open ? pics.open : pics.closed,
                        at,
                        open ? 1.1 + Math.sin(tick * 0.6) * 0.1 : 1,
                    );
                else if (kind === 'coral') place(pics.coral, at);
                else if (kind === 'urchin') place(pics.urchin, at);
                else if (kind === 'pearl' || kind === 'jet')
                    place(pics[kind], { x: at.x, y: at.y + bob });
            }
            specks = specks.filter((speck) => speck.age < speck.life);
            for (const speck of specks) {
                speck.age += seconds;
                const slow = 1 - Math.min(1, seconds * 3);
                speck.at = {
                    x: speck.at.x + speck.going.x * seconds,
                    y: speck.at.y + speck.going.y * seconds,
                };
                speck.going = {
                    x: speck.going.x * slow,
                    y: speck.going.y * slow - seconds,
                };
                const left = Math.max(0, 1 - speck.age / speck.life);
                g.globalAlpha = Math.min(1, left * 1.5);
                disc(g, speck.at.x, speck.at.y, speck.size * left, speck.color);
            }
            g.globalAlpha = 1;
            for (const ghost of ghosts) drawGhost(g, ghost, seconds);
            for (const entity of entities) {
                if (entity.kind === 'jelly') drawJelly(g, entity, tick);
                if (entity.kind === 'eel') drawEel(g, entity, tick);
            }
            if (diver) drawDiver(g, diver, tick);
            g.restore();
        },
        /** Draws one picture by itself, such as for a key. */
        icon(
            g: Context,
            name: Exclude<keyof ReturnType<typeof pictures>, 'box'>,
            x: number,
            y: number,
            size: number,
        ) {
            if (!pics) return;
            const width = pics.box * size;
            g.drawImage(pics[name], x - width / 2, y - width / 2, width, width);
        },
        /** Whether bubbles or bits are still moving. */
        busy: () => specks.length > 0,
    };
}
