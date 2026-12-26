import { type Field, applyFields } from '../../src/gamespec/fields.js';
import { randomFrom } from '../../src/gamespec/random.js';

/** The short side of the screen is always this many units. */
export const SHORT_SIDE = 390;
export const MOST_STONES = 12;
const MOST_GUSTS = 90;
const CELL = 26;
const GUST_REACH = 48;
const GUST_SECONDS = 16;
/** How long a grain lives, on average, before it starts again somewhere else. */
const GRAIN_SECONDS = 5.5;
/** The same for one that has fallen into a stone, so that stones never clog. */
const FALLEN_SECONDS = 1.1;
const FASTEST = 900;
/** Stones are heavy, so fields move them less than grains. */
const STONE_LIGHTNESS = 0.3;
/** Two stones never sit closer than this. */
const STONE_GAP = 46;

export type Tool = 'well' | 'spring' | 'whirl' | 'magnet' | 'wind';
export type StoneTool = Exclude<Tool, 'wind'>;

/** What each stone does. This table is the whole difference between them. */
export const stones: Record<StoneTool, Omit<Field, 'x' | 'y'>> = {
    well: { pull: 26000, core: 16 },
    spring: { pull: -52000, core: 26, reach: 250 },
    whirl: { pull: 23000, swirl: 5200, core: 22 },
    magnet: { pull: 30000, core: 15, charged: true },
};

export type Stone = Field & {
    tool: StoneTool;
    vx: number;
    vy: number;
    /** 1 or -1: which end of a magnet this is. */
    pole: number;
    /** A finger has hold of it. */
    held?: boolean;
};

export type Gust = {
    x: number;
    y: number;
    dx: number;
    dy: number;
    left: number;
};

export type Scene = {
    name: string;
    palette: number;
    /** Whether the stones move each other. */
    loose: boolean;
    set: (sea: Sea) => void;
};

export type Sea = ReturnType<typeof createSea>;

/**
 * Tens of thousands of grains and a few stones. It knows nothing of the page, so
 * a test can run it.
 */
export function createSea(most: number, seed = 1) {
    const { next } = randomFrom(seed, 'undertow');
    const grains = {
        count: most,
        x: new Float32Array(most),
        y: new Float32Array(most),
        vx: new Float32Array(most),
        vy: new Float32Array(most),
        charge: Float32Array.from({ length: most }, (_, i) => (i % 2 ? -1 : 1)),
    };
    let columns = 0;
    let rows = 0;
    let flowX = new Float32Array(0);
    let flowY = new Float32Array(0);
    let grip = new Float32Array(0);
    let refresh = 0;
    let clock = 0;

    const sea = {
        width: SHORT_SIDE,
        height: SHORT_SIDE,
        /** Room for the buttons, where stones don't go. */
        margin: { top: 70, bottom: 120, side: 26 },
        grains,
        stones: [] as Stone[],
        gusts: [] as Gust[],
        /** Bursts from a finger that let go. */
        bursts: [] as (Field & { left: number })[],
        /** Fields under fingers. */
        fingers: new Map<number, Field>(),
        loose: false,
        resize,
        add,
        blow,
        clear,
        step,
        /** Which end the next magnet is, so that they come in pairs. */
        nextPole: () =>
            sea.stones.reduce(
                (sum, s) => sum + (s.tool === 'magnet' ? s.pole : 0),
                0,
            ) > 0
                ? -1
                : 1,
    };

    function place(i: number) {
        grains.x[i] = next() * sea.width;
        grains.y[i] = next() * sea.height;
        grains.vx[i] = 0;
        grains.vy[i] = 0;
    }

    function fallen(i: number) {
        return sea.stones.some(({ x, y, core }) => {
            const dx = grains.x[i] - x;
            const dy = grains.y[i] - y;
            return dx * dx + dy * dy < core * core * 2;
        });
    }

    function resize(width: number, height: number) {
        const across = width / sea.width;
        const down = height / sea.height;
        for (const thing of [
            ...sea.stones,
            ...sea.gusts,
            ...sea.bursts,
            ...sea.fingers.values(),
        ]) {
            thing.x *= across;
            thing.y *= down;
        }
        for (let i = 0; i < most; i++) {
            grains.x[i] *= across;
            grains.y[i] *= down;
        }
        sea.width = width;
        sea.height = height;
        columns = Math.ceil(width / CELL) + 2;
        rows = Math.ceil(height / CELL) + 2;
        flowX = new Float32Array(columns * rows);
        flowY = new Float32Array(columns * rows);
        grip = new Float32Array(columns * rows);
    }

    function add(
        tool: StoneTool,
        x: number,
        y: number,
        { vx = 0, vy = 0, pole = 1 } = {},
    ) {
        const field = stones[tool];
        const stone: Stone = {
            ...field,
            pull: (field.pull ?? 0) * (tool === 'magnet' ? pole : 1),
            tool,
            pole,
            x,
            y,
            vx,
            vy,
        };
        sea.stones.push(stone);
        // The new stone isn't held, so there is always one to take away.
        if (sea.stones.length > MOST_STONES)
            sea.stones.splice(
                sea.stones.findIndex(({ held }) => !held),
                1,
            );
        return stone;
    }

    function blow(x: number, y: number, dx: number, dy: number, left?: number) {
        sea.gusts.push({ x, y, dx, dy, left: left ?? GUST_SECONDS });
        if (sea.gusts.length > MOST_GUSTS) sea.gusts.shift();
    }

    function clear() {
        sea.stones.length = 0;
        sea.gusts.length = 0;
        sea.bursts.length = 0;
    }

    /** A slow drift that is everywhere, and the wind that fingers have drawn. */
    function updateFlow() {
        const t = clock;
        for (let row = 0, i = 0; row < rows; row++)
            for (let column = 0; column < columns; column++, i++) {
                const x = column * CELL;
                const y = row * CELL;
                // The turn of one smooth height map, so grains never pile up.
                const long = Math.cos(y * 0.017 + x * 0.006 + t * 0.21);
                const short = Math.cos(y * 0.031 - x * 0.019 - t * 0.33);
                flowX[i] = 15 * long + 11 * short;
                flowY[i] =
                    7 * short - 5 * long + 13 * Math.sin(x * 0.023 + t * 0.17);
                grip[i] = 0;
            }
        for (const { x, y, dx, dy, left } of sea.gusts) {
            const fresh = Math.min(1, left / 4);
            const first = Math.max(0, Math.ceil((x - GUST_REACH) / CELL));
            const last = Math.min(
                columns - 1,
                Math.floor((x + GUST_REACH) / CELL),
            );
            const bottom = Math.min(
                rows - 1,
                Math.floor((y + GUST_REACH) / CELL),
            );
            for (
                let row = Math.max(0, Math.ceil((y - GUST_REACH) / CELL));
                row <= bottom;
                row++
            )
                for (let column = first; column <= last; column++) {
                    const ax = column * CELL - x;
                    const ay = row * CELL - y;
                    const near =
                        1 - (ax * ax + ay * ay) / (GUST_REACH * GUST_REACH);
                    if (near <= 0) continue;
                    const weight = near * near * fresh * 2;
                    const i = row * columns + column;
                    flowX[i] += dx * weight;
                    flowY[i] += dy * weight;
                    grip[i] += weight;
                }
        }
        for (let i = 0; i < grip.length; i++) {
            flowX[i] /= 1 + grip[i];
            flowY[i] /= 1 + grip[i];
            grip[i] = 0.75 + 4 * Math.min(1, grip[i]);
        }
    }

    /** Two stones that meet knock each other away. */
    function part(a: Stone, b: Stone) {
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y;
        const far = Math.sqrt(dx * dx + dy * dy);
        if (far >= STONE_GAP) return;
        const nx = dx / far;
        const ny = dy / far;
        const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        const knock = Math.max(0, closing) * 0.9;
        const space = (STONE_GAP - far) * 0.2;
        for (const [stone, way] of [
            [a, -1],
            [b, 1],
        ] as const) {
            if (stone.held) continue;
            stone.x += nx * space * way;
            stone.y += ny * space * way;
            stone.vx += nx * knock * way;
            stone.vy += ny * knock * way;
        }
    }

    function moveStones(seconds: number) {
        const { stones: all, margin } = sea;
        if (sea.loose) {
            const bodies = {
                count: all.length,
                x: all.map((s) => s.x),
                y: all.map((s) => s.y),
                vx: all.map((s) => s.vx),
                vy: all.map((s) => s.vy),
                // Unlike poles attract. Other stones ignore magnets.
                charge: all.map((s) => (s.tool === 'magnet' ? -s.pole : 0)),
            };
            applyFields(all, bodies, seconds * STONE_LIGHTNESS, 'own');
            all.forEach((stone, i) => {
                stone.vx = bodies.vx[i];
                stone.vy = bodies.vy[i];
            });
        }
        for (const [i, a] of all.entries())
            for (const b of all.slice(i + 1)) part(a, b);
        const slow = Math.exp(-seconds * (sea.loose ? 0.02 : 2));
        const right = sea.width - margin.side;
        const bottom = sea.height - margin.bottom;
        for (const stone of all) {
            if (stone.held) {
                stone.vx = 0;
                stone.vy = 0;
                continue;
            }
            stone.vx *= slow;
            stone.vy *= slow;
            const speed = Math.sqrt(stone.vx ** 2 + stone.vy ** 2);
            if (speed > 420) {
                stone.vx *= 420 / speed;
                stone.vy *= 420 / speed;
            }
            stone.x += stone.vx * seconds;
            stone.y += stone.vy * seconds;
            if (stone.x < margin.side) stone.vx = Math.abs(stone.vx) * 0.8;
            if (stone.x > right) stone.vx = -Math.abs(stone.vx) * 0.8;
            if (stone.y < margin.top) stone.vy = Math.abs(stone.vy) * 0.8;
            if (stone.y > bottom) stone.vy = -Math.abs(stone.vy) * 0.8;
            stone.x = Math.min(right, Math.max(margin.side, stone.x));
            stone.y = Math.min(bottom, Math.max(margin.top, stone.y));
        }
    }

    function moveGrains(seconds: number) {
        const { count, x, y, vx, vy, charge } = grains;
        applyFields(sea.stones, grains, seconds);
        applyFields([...sea.fingers.values()], grains, seconds);
        applyFields(sea.bursts, grains, seconds);
        const right = sea.width + 12;
        const bottom = sea.height + 12;
        const farRight = (columns - 1.001) * CELL;
        const farBottom = (rows - 1.001) * CELL;
        for (let i = 0; i < count; i++) {
            const gx = Math.min(farRight, Math.max(0, x[i])) / CELL;
            const gy = Math.min(farBottom, Math.max(0, y[i])) / CELL;
            const column = gx | 0;
            const row = gy | 0;
            const fx = gx - column;
            const fy = gy - row;
            const a = row * columns + column;
            const c = a + columns;
            const w1 = (1 - fx) * (1 - fy);
            const w2 = fx * (1 - fy);
            const w3 = (1 - fx) * fy;
            const w4 = fx * fy;
            const hold =
                (grip[a] * w1 +
                    grip[a + 1] * w2 +
                    grip[c] * w3 +
                    grip[c + 1] * w4) *
                // One charge glides and the other settles, so the colors part.
                (charge[i] > 0 ? 1.5 : 0.45) *
                seconds;
            const share = hold / (1 + hold);
            let sx =
                vx[i] +
                (flowX[a] * w1 +
                    flowX[a + 1] * w2 +
                    flowX[c] * w3 +
                    flowX[c + 1] * w4 -
                    vx[i]) *
                    share;
            let sy =
                vy[i] +
                (flowY[a] * w1 +
                    flowY[a + 1] * w2 +
                    flowY[c] * w3 +
                    flowY[c + 1] * w4 -
                    vy[i]) *
                    share;
            const square = sx * sx + sy * sy;
            if (square > FASTEST * FASTEST) {
                const limit = FASTEST / Math.sqrt(square);
                sx *= limit;
                sy *= limit;
            }
            vx[i] = sx;
            vy[i] = sy;
            x[i] += sx * seconds;
            y[i] += sy * seconds;
            if (x[i] < -12 || y[i] < -12 || x[i] > right || y[i] > bottom)
                place(i);
        }
        // A finger gathers grains, so none start again while one is down.
        if (sea.fingers.size) return;
        refresh += (count * seconds) / FALLEN_SECONDS;
        for (; refresh >= 1; refresh--) {
            const i = Math.floor(next() * count);
            if (next() < FALLEN_SECONDS / GRAIN_SECONDS || fallen(i)) place(i);
        }
    }

    function step(seconds: number) {
        clock += seconds;
        for (const gust of sea.gusts) gust.left -= seconds;
        for (const burst of sea.bursts) burst.left -= seconds;
        sea.gusts = sea.gusts.filter(({ left }) => left > 0);
        updateFlow();
        moveStones(seconds);
        moveGrains(seconds);
        sea.bursts = sea.bursts.filter(({ left }) => left > 0);
    }

    resize(sea.width, sea.height);
    for (let i = 0; i < most; i++) place(i);
    return sea;
}

/** The middle of the open water, and how much of it there is. */
function middle({ width, height, margin }: Sea) {
    const tall = height - margin.top - margin.bottom;
    return {
        x: width / 2,
        y: margin.top + tall / 2,
        room: Math.min(width, tall) / 2,
        wide: width / 2,
        tall: tall / 2,
    };
}

export const scenes: Scene[] = [
    {
        name: 'Two suns',
        palette: 0,
        loose: true,
        set(sea) {
            const { x, y, room } = middle(sea);
            const apart = room * 0.46;
            const speed = 58;
            sea.add('well', x - apart, y, { vy: speed });
            sea.add('well', x + apart, y, { vy: -speed });
        },
    },
    {
        name: 'Poles',
        palette: 2,
        loose: false,
        set(sea) {
            const { x, y, wide, tall } = middle(sea);
            const across = wide * 0.45;
            const down = tall * 0.5;
            sea.add('magnet', x - across, y - down, { pole: 1 });
            sea.add('magnet', x + across, y - down * 0.4, { pole: -1 });
            sea.add('magnet', x - across, y + down * 0.4, { pole: -1 });
            sea.add('magnet', x + across, y + down, { pole: 1 });
        },
    },
    {
        name: 'Rosette',
        palette: 1,
        loose: false,
        set(sea) {
            const { x, y, room } = middle(sea);
            sea.add('well', x, y);
            for (let i = 0; i < 5; i++) {
                const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
                sea.add(
                    i % 2 ? 'spring' : 'whirl',
                    x + Math.cos(angle) * room * 0.72,
                    y + Math.sin(angle) * room * 0.72,
                );
            }
        },
    },
    {
        name: 'River',
        palette: 3,
        loose: false,
        set(sea) {
            const { x, y, wide, tall } = middle(sea);
            const steps = 44;
            const at = (i: number) => ({
                x: x + Math.sin((i / steps) * Math.PI * 2) * wide * 0.55,
                y: y - tall * 1.2 + (i / steps) * tall * 2.6,
            });
            for (let i = 0; i < steps; i++) {
                const from = at(i);
                const to = at(i + 1);
                const far = Math.hypot(to.x - from.x, to.y - from.y);
                const speed = 230 / far;
                sea.blow(
                    from.x,
                    from.y,
                    (to.x - from.x) * speed,
                    (to.y - from.y) * speed,
                    Number.POSITIVE_INFINITY,
                );
            }
            sea.add('spring', x + wide * 0.5, y - tall * 0.42);
            sea.add('whirl', x - wide * 0.5, y + tall * 0.45);
        },
    },
    {
        name: 'Carousel',
        palette: 4,
        loose: true,
        set(sea) {
            const { x, y, room } = middle(sea);
            sea.add('well', x, y);
            for (let i = 0; i < 4; i++) {
                const angle = (i / 4) * Math.PI * 2;
                sea.add(
                    'magnet',
                    x + Math.cos(angle) * room * 0.66,
                    y + Math.sin(angle) * room * 0.66,
                    {
                        pole: i % 2 ? -1 : 1,
                        vx: -Math.sin(angle) * 88,
                        vy: Math.cos(angle) * 88,
                    },
                );
            }
        },
    },
];
