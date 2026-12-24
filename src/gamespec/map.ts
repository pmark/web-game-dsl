import type { Point, Spawn } from './spec.js';

/**
 * What a letter spawns, when its kind's name alone isn't enough.
 *
 * @plain
 */
export type MapSpawn = Readonly<{
    /** The kind to spawn. */
    kind: string;
    /** When it appears, counted from the start of `state` if it has one. Defaults to 0. */
    tick?: number;
    /** Launches it, in arena units per tick. */
    velocity?: Point;
    /** The wave it belongs to: it appears each time this state begins. */
    state?: string;
    /** Starts with less than the kind's full health. */
    health?: number;
}>;

/**
 * A route drawn on the map, one letter wide, from one letter to another. It
 * may turn, but not split or run beside itself. `readMap` returns its points
 * for the page or your own code. No rule in a GameSpec follows a path yet.
 *
 * @ideas roads; rivers; routes to draw
 * @example { id: 'road', from: 'S', to: 'K', along: '=' }
 */
export type MapPath = Readonly<{
    /** What the result calls it. */
    id: string;
    /** The letter it starts at. The map must have exactly one. */
    from: string;
    /** The letter it ends at. The map must have exactly one. */
    to: string;
    /** The letter that draws the way between them. */
    along: string;
}>;

/**
 * A map as a drawing: one string per row, one letter per cell. It says where
 * things are. What they do stays in the kinds and rules the letters name.
 *
 * @ideas levels; rooms; mazes; dungeons; walls and terrain; tower defense maps; generated levels
 * @example { rows: ['###', '#P#', '###'], legend: { '#': 'wall', P: 'hero' } }
 */
export type MapSpec = Readonly<{
    /** Top row first. Every row has the same length. */
    rows: readonly string[];
    /**
     * What each letter spawns: a kind, a spawn with more to say, or null for
     * empty floor. A list spawns everything in it from the same cell, such as
     * a gate that every wave comes through. Every letter in `rows` must be here.
     */
    legend: Readonly<
        Record<string, string | null | MapSpawn | readonly MapSpawn[]>
    >;
    /** Arena units per cell. Defaults to 1. */
    cell?: number;
    /** Roads drawn on the map, to turn into points. */
    paths?: readonly MapPath[];
}>;

type Cell = Readonly<{ x: number; y: number }>;

const SIDES: readonly Cell[] = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
];

/** What a letter spawns, however the legend writes it. */
function spawnsOf(meaning: MapSpec['legend'][string]): readonly MapSpawn[] {
    if (meaning === null) return [];
    if (typeof meaning === 'string') return [{ kind: meaning }];
    return Array.isArray(meaning) ? meaning : [meaning as MapSpawn];
}

const show = ({ x, y }: Cell) => `(${x},${y})`;

function cellsOf(rows: readonly string[], letter: string): Cell[] {
    return rows.flatMap((row, y) =>
        [...row].flatMap((found, x) => (found === letter ? [{ x, y }] : [])),
    );
}

/** Every mistake at once, so one fix round is enough. */
function mistakes({ rows, legend, cell = 1, paths = [] }: MapSpec): string[] {
    const found: string[] = [];
    if (!(cell > 0 && Number.isFinite(cell)))
        found.push('cell must be a positive number');
    if (rows.every((row) => row.length === 0))
        return [...found, 'the map needs at least one row with one letter'];
    // The commonest length is probably right, whichever row is wrong.
    const lengths = rows.map((row) => [...row].length);
    const count = (size: number) => lengths.filter((l) => l === size).length;
    const width = lengths
        .filter(Boolean)
        .reduce((a, b) => (count(b) > count(a) ? b : a));
    for (const [letter, meaning] of Object.entries(legend)) {
        if (letter.length !== 1)
            found.push(`legend "${letter}" must be a single plain character`);
        // Types can't catch this in a legend that was read from JSON.
        for (const spawn of spawnsOf(meaning))
            if (typeof spawn?.kind !== 'string')
                found.push(
                    `legend "${letter}" needs a kind: a name, null, { kind: 'name' } or a list of those objects, not ${JSON.stringify(
                        spawn,
                    )}`,
                );
    }
    rows.forEach((row, y) => {
        if (lengths[y] !== width)
            found.push(
                `row ${y} has ${lengths[y]} letters, but most have ${width}: "${row}"`,
            );
        [...row].forEach((letter, x) => {
            if (!Object.hasOwn(legend, letter))
                found.push(
                    `"${letter}" at ${show({ x, y })} is not in the legend`,
                );
        });
    });
    for (const { id, from, to } of paths) {
        if (from === to)
            found.push(`path "${id}" starts and ends at the same letter`);
        for (const end of [from, to]) {
            const { length } = cellsOf(rows, end);
            if (length !== 1)
                found.push(
                    `path "${id}" needs exactly one "${end}", but the map has ${length}`,
                );
        }
    }
    return found;
}

/** Follows a drawn path from its start, cell by cell. */
function trace(rows: readonly string[], path: MapPath): Cell[] {
    const [start] = cellsOf(rows, path.from);
    const [end] = cellsOf(rows, path.to);
    const walked = [start];
    const seen = new Set([show(start)]);
    let at = start;
    while (at.x !== end.x || at.y !== end.y) {
        const next = SIDES.map(({ x, y }) => ({ x: at.x + x, y: at.y + y }))
            .filter(({ x, y }) =>
                [path.along, path.to].includes(rows[y]?.[x] ?? ''),
            )
            .filter((cell) => !seen.has(show(cell)));
        if (next.length !== 1)
            throw new TypeError(
                next.length === 0
                    ? `Invalid map: path "${path.id}" stops at ${show(
                          at,
                      )} before it reaches "${path.to}"`
                    : `Invalid map: path "${path.id}" splits at ${show(
                          at,
                      )} toward ${next.map(show).join(' and ')}`,
            );
        [at] = next;
        seen.add(show(at));
        walked.push(at);
    }
    return walked;
}

/** Every road letter must belong to a path, or the drawing has a loose piece. */
function traceAll({ rows, paths = [] }: MapSpec): Cell[][] {
    const routes = paths.map((path) => trace(rows, path));
    const used = new Set(routes.flat().map(show));
    for (const along of new Set(paths.map((path) => path.along))) {
        const loose = cellsOf(rows, along).filter((c) => !used.has(show(c)));
        if (loose.length > 0)
            throw new TypeError(
                `Invalid map: "${along}" at ${loose
                    .map(show)
                    .join(' ')} is not part of any path`,
            );
    }
    return routes;
}

function corners(walked: readonly Cell[]): Cell[] {
    return walked.filter((cell, index) => {
        const before = walked[index - 1];
        const after = walked[index + 1];
        if (!before || !after) return true;
        return cell.x - before.x !== after.x - cell.x;
    });
}

/**
 * What `readMap` makes from a drawing, in arena units.
 *
 * @plain
 */
export type MapParts = Readonly<{
    /** Goes into the GameSpec as it is. */
    arena: Readonly<{
        /** Cells across, times the size of a cell. */
        width: number;
        /** Rows, times the size of a cell. */
        height: number;
    }>;
    /** Goes into the GameSpec as it is, or with spawns of your own added. */
    spawns: readonly Spawn[];
    /** The center of every cell with each letter, for counts and pictures. */
    at: Readonly<Record<string, readonly Point[]>>;
    /** The start, corners and end of each drawn path. */
    paths: readonly Readonly<{
        /** The path's own `id`. */
        id: string;
        /** Where it starts, turns and ends, in order. */
        points: readonly Point[];
    }>[];
}>;

/**
 * Turns a drawing into parts of a GameSpec: spread `arena` and `spawns` into
 * one. A bad drawing throws an error that lists what to fix, by row and cell.
 */
export function readMap(map: MapSpec): MapParts {
    const found = mistakes(map);
    if (found.length > 0)
        throw new TypeError(`Invalid map:\n- ${found.join('\n- ')}`);
    const { rows, legend, cell = 1, paths = [] } = map;
    const center = ({ x, y }: Cell): Point => ({
        x: (x + 0.5) * cell,
        y: (y + 0.5) * cell,
    });
    const routes = traceAll(map);
    const spawns: Spawn[] = [];
    const at: Record<string, Point[]> = Object.fromEntries(
        Object.keys(legend).map((letter) => [letter, []]),
    );
    rows.forEach((row, y) =>
        [...row].forEach((letter, x) => {
            const point = center({ x, y });
            at[letter].push(point);
            for (const { tick = 0, ...spawn } of spawnsOf(legend[letter]))
                spawns.push({ ...spawn, tick, at: point });
        }),
    );
    return {
        arena: { width: rows[0].length * cell, height: rows.length * cell },
        spawns,
        at,
        paths: paths.map(({ id }, index) => ({
            id,
            points: corners(routes[index]).map(center),
        })),
    };
}

/**
 * Describes a map in words, for whoever can't see it: how many of each letter
 * there are, and what can't be walked to from `from` when `blocks` are solid.
 */
export function describeMap(
    map: MapSpec,
    { from, blocks }: Readonly<{ from: string; blocks: readonly string[] }>,
): string {
    const { paths } = readMap(map);
    const { rows, legend } = map;
    for (const letter of blocks)
        if (!Object.hasOwn(legend, letter))
            throw new TypeError(
                `blocks lists "${letter}", which is not a letter in the legend`,
            );
    const steps = new Map(cellsOf(rows, from).map((cell) => [show(cell), 0]));
    const queue = cellsOf(rows, from);
    if (queue.length === 0)
        throw new TypeError(`The map has no "${from}" to walk from`);
    for (const { x, y } of queue) {
        const so = steps.get(show({ x, y })) ?? 0;
        for (const side of SIDES) {
            const next = { x: x + side.x, y: y + side.y };
            const letter = rows[next.y]?.[next.x];
            if (!letter || blocks.includes(letter) || steps.has(show(next)))
                continue;
            steps.set(show(next), so + 1);
            queue.push(next);
        }
    }
    const lines = [`${rows[0].length} wide, ${rows.length} high`];
    for (const [letter, meaning] of Object.entries(legend)) {
        const cells = cellsOf(rows, letter);
        const names = spawnsOf(meaning).map(({ kind, state }) =>
            state === undefined ? kind : `${kind} in ${state}`,
        );
        const name = [...new Set(names)].join(' and ') || 'floor';
        let line = `${letter} ${name}: ${cells.length}`;
        if (!blocks.includes(letter) && letter !== from) {
            for (const cell of cells) {
                const gap = steps.get(show(cell));
                if (gap === undefined)
                    line += `, ${show(cell)} CAN'T BE REACHED`;
                else if (cells.length <= 8)
                    line += `, ${show(cell)} ${gap} steps`;
            }
        }
        lines.push(line);
    }
    for (const { id, points } of paths)
        lines.push(`path ${id}: ${points.length - 2} turns`);
    return lines.join('\n');
}
