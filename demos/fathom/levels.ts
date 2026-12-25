/**
 * Digs the floors of a dive. A seed decides everything, so the same number
 * always gives the same ten floors. Each floor starts where the hatch of the
 * one above it was, and every floor can be finished without breaking coral.
 */
import type { MapSpec } from '../../src/gamespec/map.js';
import { randomFrom } from '../../src/gamespec/random.js';

export const FLOORS = 10;
/** Odd, so a maze has rock on every side. */
export const WIDTH = 15;
export const HEIGHT = 23;

export const legend = {
    '.': null,
    '#': 'rock',
    '%': 'coral',
    '~': 'weed',
    P: 'diver',
    H: 'hatch',
    o: 'pearl',
    j: 'jet',
    '*': 'urchin',
    '>': { kind: 'jelly', velocity: { x: 0.2, y: 0 } },
    v: { kind: 'jelly', velocity: { x: 0, y: 0.2 } },
    e: 'eel',
} as const satisfies MapSpec['legend'];

export type Style = 'maze' | 'caves' | 'chambers';
export type Floor = Readonly<{
    depth: number;
    style: Style;
    rows: readonly string[];
}>;

type Cell = Readonly<{ x: number; y: number }>;
type Random = ReturnType<typeof randomFrom>;
type Grid = string[][];

const SIDES: readonly Cell[] = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
];
const inside = ({ x, y }: Cell) =>
    x > 0 && y > 0 && x < WIDTH - 1 && y < HEIGHT - 1;
const step = (cell: Cell, side: Cell, by = 1): Cell => ({
    x: cell.x + side.x * by,
    y: cell.y + side.y * by,
});
const key = ({ x, y }: Cell) => y * WIDTH + x;
const chance = (random: Random, odds: number) => random.next() < odds;

function cells(grid: Grid, wanted: (letter: string) => boolean): Cell[] {
    return grid.flatMap((row, y) =>
        row.flatMap((letter, x) => (wanted(letter) ? [{ x, y }] : [])),
    );
}
const open = (grid: Grid) => cells(grid, (letter) => letter === '.');

/** How many steps each cell is from the nearest of `from`, by its key. */
function distances(grid: Grid, from: readonly Cell[], solid = '#%*') {
    const steps = new Map(from.map((cell) => [key(cell), 0]));
    const queue = [...from];
    for (const cell of queue)
        for (const side of SIDES) {
            const next = step(cell, side);
            const letter = grid[next.y]?.[next.x];
            if (!letter || solid.includes(letter) || steps.has(key(next)))
                continue;
            steps.set(key(next), (steps.get(key(cell)) ?? 0) + 1);
            queue.push(next);
        }
    return steps;
}

/** Winding passages, with most dead ends opened so there is a choice of ways. */
function maze(grid: Grid, random: Random) {
    const start = { x: 1, y: 1 };
    grid[1][1] = '.';
    const trail: Cell[] = [start];
    while (trail.length > 0) {
        const at = trail[trail.length - 1];
        const ways = SIDES.filter((side) => {
            const next = step(at, side, 2);
            return inside(next) && grid[next.y][next.x] === '#';
        });
        if (ways.length === 0) {
            trail.pop();
            continue;
        }
        const way = random.pick(ways);
        for (const by of [1, 2]) {
            const next = step(at, way, by);
            grid[next.y][next.x] = '.';
        }
        trail.push(step(at, way, 2));
    }
    for (const cell of open(grid)) {
        const walls = SIDES.map((side) => step(cell, side)).filter(
            ({ x, y }) => grid[y][x] === '#',
        );
        const ways = walls.filter(inside);
        if (walls.length !== 3 || ways.length === 0) continue;
        if (!chance(random, 0.75)) continue;
        const { x, y } = random.pick(ways);
        grid[y][x] = '.';
    }
}

/** Random rock, smoothed until it looks worn by water. */
function caves(grid: Grid, random: Random) {
    for (let y = 1; y < HEIGHT - 1; y++)
        for (let x = 1; x < WIDTH - 1; x++)
            grid[y][x] = chance(random, 0.42) ? '#' : '.';
    for (let pass = 0; pass < 3; pass++) {
        const old = grid.map((row) => [...row]);
        for (let y = 1; y < HEIGHT - 1; y++)
            for (let x = 1; x < WIDTH - 1; x++) {
                let rock = 0;
                for (const dy of [-1, 0, 1])
                    for (const dx of [-1, 0, 1])
                        if (old[y + dy][x + dx] === '#') rock++;
                grid[y][x] = rock >= 5 ? '#' : '.';
            }
    }
}

/** Rooms made by splitting the floor in two again and again, joined by doors. */
function chambers(grid: Grid, random: Random) {
    for (let y = 1; y < HEIGHT - 1; y++) grid[y].fill('.', 1, WIDTH - 1);
    function split(left: number, top: number, right: number, bottom: number) {
        const wide = right - left + 1;
        const high = bottom - top + 1;
        const upright = wide > high || (wide === high && chance(random, 0.5));
        const size = upright ? wide : high;
        if (size < 7) return;
        // Walls take even places and doors odd ones, so no wall blocks a door.
        const from = upright ? left : top;
        const places = Array.from({ length: size }, (_, i) => from + i);
        const wall = random.pick(
            places.filter((p) => p % 2 === 0 && p - from > 2).slice(0, -1),
        );
        const along = upright ? [top, bottom] : [left, right];
        const doors = random.some(
            Array.from(
                { length: along[1] - along[0] + 1 },
                (_, i) => along[0] + i,
            ).filter((p) => p % 2 === 1),
            along[1] - along[0] > 5 ? 2 : 1,
        );
        for (let p = along[0]; p <= along[1]; p++)
            if (!doors.includes(p)) {
                if (upright) grid[p][wall] = '#';
                else grid[wall][p] = '#';
            }
        if (upright) {
            split(left, top, wall - 1, bottom);
            split(wall + 1, top, right, bottom);
        } else {
            split(left, top, right, wall - 1);
            split(left, wall + 1, right, bottom);
        }
    }
    split(1, 1, WIDTH - 2, HEIGHT - 2);
}

const dig = { maze, caves, chambers };
const STYLES = Object.keys(dig) as Style[];

/** Tunnels from the start to the largest open space and fills in the rest. */
function connect(grid: Grid, start: Cell) {
    grid[start.y][start.x] = '.';
    let largest: Map<number, number> = new Map();
    const seen = new Set<number>();
    for (const cell of open(grid)) {
        if (seen.has(key(cell))) continue;
        const region = distances(grid, [cell]);
        for (const id of region.keys()) seen.add(id);
        if (region.size > largest.size) largest = region;
    }
    if (!largest.has(key(start))) {
        const gap = ({ x, y }: Cell) =>
            Math.abs(x - start.x) + Math.abs(y - start.y);
        const [goal] = open(grid)
            .filter((cell) => largest.has(key(cell)))
            .sort((a, b) => gap(a) - gap(b));
        let { x, y } = start;
        while (x !== goal.x || y !== goal.y) {
            if (x !== goal.x) x += Math.sign(goal.x - x);
            else y += Math.sign(goal.y - y);
            grid[y][x] = '.';
        }
    }
    const reached = distances(grid, [start]);
    for (const { x, y } of open(grid))
        if (!reached.has(key({ x, y }))) grid[y][x] = '#';
}

function furnish(grid: Grid, start: Cell, depth: number, random: Random) {
    const put = ({ x, y }: Cell, letter: string) => {
        grid[y][x] = letter;
    };
    put(start, 'P');
    // Pearls and the hatch go far from the start and from each other.
    const goals = [start];
    const pearls = 1 + Math.ceil(depth / 4);
    for (let i = 0; i <= pearls; i++) {
        const steps = distances(grid, goals);
        const far = open(grid).sort(
            (a, b) => (steps.get(key(b)) ?? 0) - (steps.get(key(a)) ?? 0),
        );
        const goal = random.pick(far.slice(0, 6));
        put(goal, i < pearls ? 'o' : 'H');
        goals.push(goal);
    }
    const away = (from: number) => {
        const steps = distances(grid, [start]);
        return open(grid).filter((cell) => (steps.get(key(cell)) ?? 0) >= from);
    };

    // Coral blocks only shortcuts, worst detour first.
    const shortcuts = cells(grid, (letter) => letter === '#')
        .filter(inside)
        .flatMap((cell) =>
            SIDES.slice(0, 2).flatMap((side) => {
                const a = step(cell, side);
                const b = step(cell, side, -1);
                if (grid[a.y][a.x] === '#' || grid[b.y][b.x] === '#') return [];
                const detour = distances(grid, [a]).get(key(b)) ?? 0;
                return detour >= 10 ? [{ cell, detour }] : [];
            }),
        )
        .sort((a, b) => b.detour - a.detour);
    const corals: Cell[] = [];
    for (const { cell } of shortcuts) {
        const near = corals.some(
            ({ x, y }) => Math.abs(x - cell.x) + Math.abs(y - cell.y) < 5,
        );
        if (near || corals.length >= 5) continue;
        put(cell, '%');
        corals.push(cell);
    }

    for (const cell of random.some(away(3), 2 + Math.floor(depth / 4)))
        put(cell, 'j');

    for (let i = 0; i < 1 + depth / 4; i++) {
        const middle = random.pick(away(4));
        for (const cell of [middle, ...SIDES.map((s) => step(middle, s))])
            if (grid[cell.y][cell.x] === '.') put(cell, '~');
    }

    // An urchin may narrow a way but never close one off.
    let urchins = 1 + Math.floor(depth / 2);
    for (const cell of random.some(away(4), 60)) {
        if (urchins === 0) break;
        const before = distances(grid, [start]).size;
        put(cell, '*');
        if (distances(grid, [start]).size === before - 1) urchins--;
        else put(cell, '.');
    }

    // Jellies drift along lanes that leave room to pass.
    let jellies = Math.floor((depth + 2) / 3);
    const free = ({ x, y }: Cell) => '.~oj'.includes(grid[y]?.[x] ?? '#');
    for (const cell of random.some(away(5), 80)) {
        if (jellies === 0) break;
        const way = random.pick(SIDES.slice(0, 2));
        const across = { x: way.y, y: way.x };
        const roomy = [-1, 0, 1].every((by) => {
            const at = step(cell, way, by);
            return (
                free(at) &&
                (free(step(at, across)) || free(step(at, across, -1)))
            );
        });
        if (!roomy) continue;
        put(cell, way.x ? '>' : 'v');
        jellies--;
    }
    // Eels start clear of the pearls and the hatch.
    const guarded = distances(
        grid,
        cells(grid, (l) => 'oH'.includes(l)),
    );
    for (const cell of random.some(
        away(8).filter((cell) => (guarded.get(key(cell)) ?? 0) > 2),
        Math.floor(depth / 3),
    ))
        put(cell, 'e');
}

/** Every floor of a dive, top first. */
export function dive(seed: number): Floor[] {
    const floors: Floor[] = [];
    let start: Cell = { x: 7, y: 3 };
    let styles: Style[] = [];
    for (let depth = 1; depth <= FLOORS; depth++) {
        const random = randomFrom(seed, 'floor', depth);
        // Every style comes up once before any comes up again.
        if (styles.length === 0) styles = random.some(STYLES, STYLES.length);
        const [style] = styles.splice(0, 1);
        const grid: Grid = Array.from({ length: HEIGHT }, () =>
            Array<string>(WIDTH).fill('#'),
        );
        dig[style](grid, random);
        connect(grid, start);
        furnish(grid, start, depth, random);
        floors.push({ depth, style, rows: grid.map((row) => row.join('')) });
        [start] = cells(grid, (letter) => letter === 'H');
    }
    return floors;
}
