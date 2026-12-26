import { randomFrom } from '../../src/gamespec/random.js';
import type { GameSnapshot } from '../../src/gamespec/simulation.js';
import { createSparks, forcesOn } from '../../src/gamespec/sparks.js';
import type { Point } from '../../src/gamespec/spec.js';
import {
    FEATHER,
    LANDER,
    SAFE,
    TICKS_PER_SECOND,
    VENT,
    WELL,
    game,
} from './game.js';
import { HEIGHT, STEP, type Site, WIDTH, groundAt } from './land.js';
import { CALM, type Look, lookOf } from './looks.js';
import { createMotes } from './motes.js';

const TURN = Math.PI * 2;
/** How far the view moves in when the lander is near the ground. */
const CLOSE = 0.75;

type Scene = Readonly<{
    entities: GameSnapshot['entities'];
    tick: number;
    seconds: number;
    tilt: number;
    burning: boolean;
    /** How fast the lander moves, per tick. */
    speed: number;
    /** Where a finger steers from, and how far it leans, in canvas pixels. */
    stick?: Readonly<{ from: Point; lean: number }>;
}>;

function hill(
    seed: number,
    name: string,
    width: number,
    base: number,
    high: number,
) {
    const random = randomFrom(seed, name);
    const waves = [1, 2.3, 4.1, 8.7].map((often, i) => ({
        often,
        high: high / (1 + i * 1.3),
        at: random.next() * TURN,
    }));
    return (x: number) =>
        waves.reduce(
            (y, wave) =>
                y -
                Math.sin((x / width) * TURN * wave.often + wave.at) * wave.high,
            base,
        );
}

const lights = new Map<string, HTMLCanvasElement>();
/** A round light, painted once for each color. */
function lightOf(color: string): HTMLCanvasElement {
    const known = lights.get(color);
    if (known) return known;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const g = canvas.getContext('2d');
    if (g) {
        const light = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        light.addColorStop(0, color);
        light.addColorStop(1, `${color}00`);
        g.fillStyle = light;
        g.fillRect(0, 0, 64, 64);
    }
    lights.set(color, canvas);
    return canvas;
}

/** Everything in the air above one site. */
function airOf(site: Site, { fire, dust }: Look) {
    return {
        sparks: createSparks(
            {
                dust: { colors: [`${dust}99`], size: 0.18, weight: 0.5 },
                fire: {
                    colors: fire,
                    size: 0.21,
                    weight: 0.6,
                    becomes: 'dust',
                },
            },
            1100,
        ),
        motes: createMotes(site),
        // Two and a half times what the lander feels, so the exhaust shows it.
        feel: forcesOn(game(site, 0), 'lander', TICKS_PER_SECOND, 2.5),
    };
}

export function createArt(sky: HTMLCanvasElement) {
    let site: Site;
    let air: ReturnType<typeof airOf>;
    let look: Look = lookOf(1);
    let unit = 0;
    let zoom = 1;
    let line = new Path2D();
    let focus = { x: WIDTH / 2, y: HEIGHT / 2 };
    let shake = 0;
    let last: Point | undefined;
    let burnt = 0;
    let steam = 0;

    /** The sky and the land go on a canvas of their own, once for each site. */
    function paintSky() {
        const g = sky.getContext('2d');
        if (!g || !unit) return;
        sky.width = Math.round(WIDTH * unit);
        sky.height = Math.round(HEIGHT * unit);
        g.setTransform(unit, 0, 0, unit, 0, 0);
        const random = randomFrom(site.depth, 'sky', site.ground[3]);
        const air = g.createLinearGradient(0, 0, 0, 36);
        look.sky.forEach((color, i) =>
            air.addColorStop([0, 0.3, 0.58, 0.84, 1][i], color),
        );
        g.fillStyle = air;
        g.fillRect(0, 0, WIDTH, HEIGHT);
        g.fillStyle = look.hull;
        for (let i = 0; i < 110; i++) {
            const y = random.next() ** 1.6 * 26;
            g.globalAlpha = (0.25 + random.next() * 0.75) * (1 - y / 27);
            const size = 0.03 + random.next() ** 4 * 0.09;
            g.beginPath();
            g.arc(random.next() * WIDTH, y, size, 0, TURN);
            g.fill();
        }
        g.globalAlpha = 1;

        // A planet low in the sky, lit from the horizon, with a thin ring.
        const side = random.pick([0.24, 0.76]);
        const at = { x: WIDTH * side, y: 22 };
        const size = 3.4 + random.next() * 2.4;
        const halo = g.createRadialGradient(
            at.x,
            at.y,
            size * 0.9,
            at.x,
            at.y,
            size * 2.4,
        );
        halo.addColorStop(0, `${look.planet[0]}55`);
        halo.addColorStop(1, `${look.planet[0]}00`);
        g.fillStyle = halo;
        g.fillRect(0, 0, WIDTH, HEIGHT);
        const ring = (from: number, to: number) => {
            g.lineWidth = 0.14;
            g.strokeStyle = look.planet[0];
            for (const wide of [1.55, 1.75, 1.82]) {
                g.globalAlpha = wide === 1.75 ? 0.35 : 0.7;
                g.beginPath();
                g.ellipse(
                    at.x,
                    at.y,
                    size * wide,
                    size * wide * 0.2,
                    -0.32,
                    from,
                    to,
                );
                g.stroke();
            }
            g.globalAlpha = 1;
        };
        ring(Math.PI, TURN);
        const ball = g.createLinearGradient(
            at.x - size * 0.5,
            at.y + size,
            at.x + size * 0.4,
            at.y - size,
        );
        ball.addColorStop(0, look.planet[0]);
        ball.addColorStop(0.75, look.planet[1]);
        ball.addColorStop(1, look.sky[1]);
        g.fillStyle = ball;
        g.beginPath();
        g.arc(at.x, at.y, size, 0, TURN);
        g.fill();
        ring(0, Math.PI);

        // Mist between the hills, so that each row stands apart.
        for (const [i, base, high] of [
            [0, 30, 1.7],
            [1, 33.5, 1.3],
        ] as const) {
            const top = hill(
                random.next(),
                `hill${i}`,
                WIDTH * 1.3,
                base,
                high,
            );
            g.beginPath();
            g.moveTo(0, HEIGHT);
            for (let x = 0; x <= WIDTH; x += 0.25) g.lineTo(x, top(x));
            g.lineTo(WIDTH, HEIGHT);
            const mist = g.createLinearGradient(0, base - high, 0, base + 8);
            mist.addColorStop(0, look.hills[i]);
            mist.addColorStop(1, look.sky[3]);
            g.fillStyle = mist;
            g.fill();
        }
        for (const at of site.moonlets) paintMoonlet(g, at);
        paintLand(g);
    }

    function paintLand(g: CanvasRenderingContext2D) {
        line = new Path2D();
        site.ground.forEach((y, i) => line.lineTo(i * STEP, y));
        const land = new Path2D(line);
        land.lineTo(WIDTH, HEIGHT);
        land.lineTo(0, HEIGHT);
        land.closePath();
        const soil = g.createLinearGradient(0, 28, 0, HEIGHT);
        soil.addColorStop(0, look.ground[0]);
        soil.addColorStop(1, look.ground[1]);
        g.fillStyle = soil;
        g.fill(land);
        g.lineJoin = 'round';
        g.strokeStyle = look.rim;
        g.lineWidth = 0.06;
        for (const [down, alpha] of [
            [0.8, 0.22],
            [1.8, 0.13],
            [3.2, 0.07],
        ]) {
            g.save();
            g.translate(0, down);
            g.globalAlpha = alpha;
            g.stroke(line);
            g.restore();
        }
        for (const { at, half } of site.pads) {
            const light = g.createLinearGradient(0, at.y - 2.4, 0, at.y);
            light.addColorStop(0, `${look.pad}00`);
            light.addColorStop(1, `${look.pad}55`);
            g.fillStyle = light;
            g.fillRect(at.x - half, at.y - 2.4, half * 2, 2.4);
        }
        paintRim(g);
    }

    /** The line of the ground, and the pads on it. */
    function paintRim(g: CanvasRenderingContext2D) {
        g.lineJoin = 'round';
        g.strokeStyle = look.rim;
        g.lineWidth = 0.13;
        g.stroke(line);
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineCap = 'round';
        g.strokeStyle = look.pad;
        g.fillStyle = look.pad;
        g.lineWidth = 0.22;
        g.font = '800 1.05px ui-rounded, system-ui, sans-serif';
        for (const { at, half, worth } of site.pads) {
            g.fillStyle = look.pad;
            g.beginPath();
            g.moveTo(at.x - half, at.y);
            g.lineTo(at.x + half, at.y);
            g.stroke();
            g.fillText(`×${worth}`, at.x, at.y + 1.15);
        }
    }

    function load(next: Site) {
        site = next;
        look = lookOf(site.depth);
        air = airOf(site, look);
        last = undefined;
        shake = 0;
        zoom = 1;
        paintSky();
    }

    /** Moves the view in as the lander comes down, and never shows past the arena. */
    function aim(at: Point | undefined, seconds: number) {
        const height = at ? groundAt(site.ground, at.x) - at.y : 20;
        const near = Math.min(1, Math.max(0, (11 - height) / 7));
        const wanted = at ? 1 + CLOSE * near * near * (3 - 2 * near) : zoom;
        const ease = 1 - Math.exp(-seconds * 2.6);
        zoom += (wanted - zoom) * ease;
        const half = { x: WIDTH / 2 / zoom, y: HEIGHT / 2 / zoom };
        const to = at ? { x: at.x, y: at.y + half.y * 0.35 } : focus;
        const catchUp = 1 - Math.exp(-seconds * 6);
        focus = {
            x: focus.x + (to.x - focus.x) * catchUp,
            y: focus.y + (to.y - focus.y) * catchUp,
        };
        return {
            x: Math.min(WIDTH - half.x, Math.max(half.x, focus.x)),
            y: Math.min(HEIGHT - half.y, Math.max(half.y, focus.y)),
        };
    }

    function glow(
        g: CanvasRenderingContext2D,
        at: Point,
        size: number,
        color: string,
        strength: number,
    ) {
        g.globalAlpha = strength;
        g.drawImage(
            lightOf(color),
            at.x - size,
            at.y - size,
            size * 2,
            size * 2,
        );
        g.globalAlpha = 1;
    }

    /** Rings that sink into a moonlet show how far it pulls. */
    function drawPull(g: CanvasRenderingContext2D, at: Point, tick: number) {
        g.strokeStyle = look.rim;
        g.lineWidth = 0.05;
        for (let i = 0; i < 4; i++) {
            const part = 1 - ((tick / 150 + i / 4) % 1);
            g.globalAlpha = 0.3 * Math.sin(part * Math.PI);
            g.beginPath();
            g.arc(
                at.x,
                at.y,
                WELL.body + (WELL.radius - WELL.body) * part,
                0,
                TURN,
            );
            g.stroke();
        }
        g.globalAlpha = 1;
    }

    function paintMoonlet(g: CanvasRenderingContext2D, at: Point) {
        glow(g, at, WELL.body * 2.3, look.planet[0], 0.25);
        const ball = g.createLinearGradient(
            at.x,
            at.y + WELL.body,
            at.x + 0.5,
            at.y - WELL.body,
        );
        ball.addColorStop(0, look.planet[0]);
        ball.addColorStop(0.6, look.planet[1]);
        ball.addColorStop(1, look.ground[0]);
        g.fillStyle = ball;
        g.beginPath();
        g.arc(at.x, at.y, WELL.body, 0, TURN);
        g.fill();
        g.fillStyle = `${look.ground[0]}55`;
        for (const [x, y, size] of [
            [-0.4, 0.3, 0.26],
            [0.45, -0.1, 0.18],
            [-0.05, -0.55, 0.2],
            [0.3, 0.65, 0.13],
        ]) {
            g.beginPath();
            g.arc(at.x + x, at.y + y, size, 0, TURN);
            g.fill();
        }
    }

    function drawPads(g: CanvasRenderingContext2D, tick: number) {
        for (const { at, half } of site.pads) {
            g.fillStyle = look.pad;
            for (const side of [-1, 1]) {
                g.globalAlpha = 0.55 + 0.45 * Math.sin(tick / 7 + side);
                g.beginPath();
                g.arc(at.x + side * half, at.y - 0.1, 0.17, 0, TURN);
                g.fill();
            }
            g.globalAlpha = 1;
        }
    }

    function drawVents(
        g: CanvasRenderingContext2D,
        entities: GameSnapshot['entities'],
        tick: number,
        seconds: number,
    ) {
        const vents = entities.filter(({ kind }) => kind === 'vent');
        const open = vents.filter(({ statuses }) =>
            statuses?.includes('blowing'),
        );
        steam += seconds * 130;
        const count = Math.floor(steam);
        steam -= count;
        for (const { at } of open)
            air.sparks.spray({
                style: 'dust',
                at,
                way: -Math.PI / 2,
                spread: 0.35,
                speed: 6,
                count,
                seconds: 1.1,
            });
        for (const { at, statuses } of vents) {
            const blows = statuses?.includes('blowing');
            // It glows brighter for a second and a half before it blows.
            const soon = Math.max(0, ((tick % VENT.every) - 105) / 45);
            const heat = blows ? 1 : 0.15 + soon * 0.85;
            glow(g, at, 1 + heat * 1.6, look.warn, heat * 0.67);
            g.fillStyle = look.warn;
            g.beginPath();
            g.ellipse(at.x, at.y, 0.5, 0.16, 0, 0, TURN);
            g.fill();
        }
    }

    function drawLander(
        g: CanvasRenderingContext2D,
        at: Point,
        { tilt, burning, speed }: Scene,
    ) {
        g.save();
        g.translate(at.x, at.y);
        g.rotate(tilt);
        g.lineJoin = 'round';
        g.lineCap = 'round';
        // Legs, with a foot at the edge of the circle that the rules know.
        g.strokeStyle = look.hull;
        g.lineWidth = 0.11;
        g.beginPath();
        for (const side of [-1, 1]) {
            g.moveTo(side * 0.38, 0.12);
            g.lineTo(side * 0.72, LANDER - 0.06);
            g.moveTo(side * 0.3, 0.4);
            g.lineTo(side * 0.6, 0.46);
            g.moveTo(side * 0.56, LANDER - 0.05);
            g.lineTo(side * 0.88, LANDER - 0.05);
        }
        g.stroke();
        // The bell of the engine.
        g.fillStyle = look.planet[1];
        g.beginPath();
        g.moveTo(-0.14, 0.38);
        g.lineTo(0.14, 0.38);
        g.lineTo(0.27, 0.64);
        g.lineTo(-0.27, 0.64);
        g.fill();
        // The skirt, then a round cabin with one window.
        g.fillStyle = look.fire[2];
        g.beginPath();
        g.roundRect(-0.56, -0.02, 1.12, 0.44, 0.12);
        g.fill();
        g.fillStyle = `${look.ink}40`;
        g.fillRect(-0.18, -0.02, 0.07, 0.44);
        g.fillRect(0.14, -0.02, 0.07, 0.44);
        g.fillStyle = look.hull;
        g.beginPath();
        g.arc(0, -0.24, 0.52, 0, TURN);
        g.fill();
        g.fillStyle = look.ink;
        g.beginPath();
        g.arc(0.06, -0.28, 0.27, 0, TURN);
        g.fill();
        g.fillStyle = `${look.hull}cc`;
        g.beginPath();
        g.arc(0.15, -0.37, 0.07, 0, TURN);
        g.fill();
        // The lamp says whether a touch now would be soft enough.
        const calm = speed <= SAFE;
        g.strokeStyle = look.hull;
        g.lineWidth = 0.05;
        g.beginPath();
        g.moveTo(0, -0.74);
        g.lineTo(0, -1);
        g.stroke();
        g.fillStyle = calm ? CALM : look.warn;
        g.beginPath();
        g.arc(0, -1.06, speed <= FEATHER ? 0.17 : 0.12, 0, TURN);
        g.fill();
        g.restore();
        if (burning) {
            const down = { x: -Math.sin(tilt), y: Math.cos(tilt) };
            g.globalCompositeOperation = 'lighter';
            glow(
                g,
                { x: at.x + down.x * 0.9, y: at.y + down.y * 0.9 },
                2.4 + Math.random() * 0.3,
                look.fire[2],
                0.53,
            );
            g.globalCompositeOperation = 'source-over';
        }
    }

    function drawStick(
        g: CanvasRenderingContext2D,
        { from, lean }: NonNullable<Scene['stick']>,
    ) {
        const size = unit * 1.9;
        g.setTransform(1, 0, 0, 1, from.x, from.y);
        g.lineCap = 'round';
        g.strokeStyle = look.hull;
        g.lineWidth = unit * 0.12;
        g.globalAlpha = 0.35;
        g.beginPath();
        g.arc(0, 0, size, -Math.PI / 2 - 1, -Math.PI / 2 + 1);
        g.stroke();
        g.globalAlpha = 0.9;
        g.fillStyle = look.pad;
        g.beginPath();
        g.arc(
            Math.sin(lean) * size,
            -Math.cos(lean) * size,
            unit * 0.32,
            0,
            TURN,
        );
        g.fill();
        g.globalAlpha = 1;
    }

    return {
        load,
        look: () => look,
        resize(next: number) {
            unit = next;
            if (site) paintSky();
        },
        /** A puff where it landed, or an explosion where it didn't. */
        ended(at: Point, landed: boolean) {
            if (landed) {
                const from = { x: at.x, y: at.y + LANDER - 0.1 };
                for (const way of [Math.PI + 0.15, -0.15])
                    air.sparks.spray({
                        style: 'dust',
                        at: from,
                        way,
                        spread: 0.25,
                        speed: 5,
                        count: 45,
                        seconds: 1.6,
                    });
                return;
            }
            shake = 1;
            for (const [speed, count, seconds] of [
                [11, 220, 1.6],
                [5, 160, 2.6],
            ])
                air.sparks.spray({
                    style: 'fire',
                    at,
                    way: -Math.PI / 2,
                    spread: 2.4,
                    speed,
                    count,
                    seconds,
                    size: 1.5,
                });
        },
        /** Draws one frame. Returns whether something still glows. */
        draw(g: CanvasRenderingContext2D, scene: Scene) {
            const { entities, seconds, tick, tilt, burning } = scene;
            const lander = entities.find(({ kind }) => kind === 'lander');
            const at = lander?.at;
            const view = aim(at, seconds);
            shake = Math.max(0, shake - seconds * 1.6);
            const jolt = shake * shake * 0.5;
            const { width, height } = g.canvas;
            const scale = unit * zoom;
            g.setTransform(1, 0, 0, 1, 0, 0);
            g.clearRect(0, 0, width, height);
            const from = {
                x: width / 2 - (view.x + (Math.random() - 0.5) * jolt) * scale,
                y: height / 2 - (view.y + (Math.random() - 0.5) * jolt) * scale,
            };
            g.setTransform(scale, 0, 0, scale, from.x, from.y);
            // The browser moves the finished picture, so nothing paints it again.
            const css = sky.clientWidth / width;
            sky.style.transform = `translate(${from.x * css}px, ${
                from.y * css
            }px) scale(${zoom})`;

            if (burning && at && last && seconds > 0) {
                burnt += seconds * 330;
                const count = Math.floor(burnt);
                burnt -= count;
                const down = Math.PI / 2 + tilt;
                air.sparks.spray({
                    style: 'fire',
                    at: {
                        x: at.x + Math.cos(down) * 0.66,
                        y: at.y + Math.sin(down) * 0.66,
                    },
                    way: down,
                    spread: 0.17,
                    speed: 10,
                    count,
                    seconds: 2,
                });
            }
            last = at;
            const forces = air.feel({ entities });
            const alive = air.sparks.move(seconds, forces, (x) =>
                groundAt(site.ground, x),
            );
            air.motes.move(seconds, forces);

            for (const { kind, at } of entities)
                if (kind === 'moonlet') drawPull(g, at, tick);
            air.motes.draw(g, look.rim, from, scale);
            air.sparks.draw(g, from, scale);
            g.setTransform(scale, 0, 0, scale, from.x, from.y);

            // Again up close, where the finished picture gets soft.
            if (zoom > 1.02) paintRim(g);
            drawVents(g, entities, tick, seconds);
            drawPads(g, tick);
            g.fillStyle = look.hull;
            for (const { id, kind, at } of entities) {
                if (kind !== 'shard') continue;
                g.save();
                g.translate(at.x, at.y);
                g.rotate(id + tick * 0.15);
                g.fillRect(-0.25, -0.12, 0.5, 0.24);
                g.restore();
            }
            if (at) drawLander(g, at, scene);
            if (scene.stick) drawStick(g, scene.stick);
            return alive || shake > 0;
        },
    };
}
