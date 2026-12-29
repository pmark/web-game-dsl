import type { Point } from './spec.js';
/** A map to tap: the places of a journey, drawn as text and shown as pictures. */
import type { ImagePicture } from './sprites.js';
import type { WorldMap, createWorldMap } from './worldMap.js';

/**
 * What a letter on an area map shows.
 *
 * @plain
 */
export type MapMark = Readonly<{
    /** The `id` of the place that a tap here plays. Without it, this is only scenery. */
    place?: string;
    /** What it looks like. `svgPicture` makes one. */
    picture: ImagePicture;
    /** How many cells wide it is. Defaults to 1. A place should be a thumb wide, a quarter of the map or so. */
    size?: number;
}>;

/**
 * A map of an area as a drawing: one string per row, one letter per cell. Each place
 * is a letter, and the roads between them draw themselves from the places' `next`.
 *
 * @ideas world map; level select; overworld; trail of levels; stars on each level
 * @example { rows: ['...B', '.~..', 'A...'], legend: { '.': null, A: { place: 'gate', picture: { file: 'gate.png' } }, B: { place: 'keep', picture: { file: 'keep.png' } }, '~': { picture: { file: 'wave.png' } } }, floor: '#246b7b', road: '#ffe0a3' }
 */
export type AreaMap = Readonly<{
    /** Top row first. Every row has the same length. About the shape of the screen looks best. */
    rows: readonly string[];
    /** What each letter shows, or null for nothing. Every place needs one letter, used once. */
    legend: Readonly<Record<string, MapMark | null>>;
    /** The color under everything. */
    floor: string;
    /** The color of the roads. */
    road: string;
}>;

/**
 * How well a place was won, as a few dots under it.
 *
 * @plain
 */
export type MapMarks = Readonly<{
    /** The most there can be. */
    most: number;
    /** The color of one that was won. */
    color: string;
}>;

type Spot = Point & Readonly<{ mark: MapMark }>;

/** Everything on the map, by where its middle is, in cells. */
function spotsOf({ rows, legend }: AreaMap): Spot[] {
    return rows.flatMap((row, y) =>
        [...row].flatMap((letter, x) => {
            const mark = legend[letter];
            return mark ? [{ x: x + 0.5, y: y + 0.5, mark }] : [];
        }),
    );
}

/** Throws an error that lists everything wrong with a drawing. */
export function checkAreaMap(map: AreaMap, { nodes }: WorldMap) {
    const { rows, legend } = map;
    const found: string[] = [];
    rows.forEach((row, y) => {
        if (row.length !== rows[0].length)
            found.push(
                `row ${y} has ${row.length} letters, but row 0 has ${rows[0].length}`,
            );
        for (const letter of new Set(row))
            if (!Object.hasOwn(legend, letter))
                found.push(
                    `row ${y} has "${letter}", which isn't in the legend`,
                );
    });
    const drawn = spotsOf(map).flatMap(({ mark }) => mark.place ?? []);
    for (const { id } of nodes) {
        const times = drawn.filter((place) => place === id).length;
        if (times !== 1)
            found.push(`the place "${id}" is drawn ${times} times, not once`);
    }
    for (const place of new Set(drawn))
        if (!nodes.some(({ id }) => id === place))
            found.push(`the legend has "${place}", which isn't a place`);
    if (found.length > 0)
        throw new TypeError(`Invalid area map:\n- ${found.join('\n- ')}`);
}

const STYLE = `
[data-area] { position: absolute; inset: 0; display: grid; grid-template-rows: minmax(0, 1fr) auto; overflow: hidden; border-radius: inherit; }
[data-area] > div { container-type: size; display: grid; place-items: center; }
[data-area] > div > div { position: relative; z-index: 0; }
[data-area] svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
[data-area] path { fill: none; stroke-width: .17; stroke-linecap: round; stroke-dasharray: .02 .42; opacity: .3; }
[data-area] path[data-open] { opacity: 1; }
[data-area] :is(img, button) { position: absolute; transform: translate(-50%, -50%); }
[data-area] img { height: auto; pointer-events: none; }
[data-area] button { display: grid; justify-items: center; margin: 0; padding: 0; border: 0; background: none; color: #fff; font: 800 clamp(11px, 3.6cqw, 20px)/1.1 ui-rounded, system-ui, sans-serif; text-shadow: 0 1px 3px #000, 0 0 6px #000; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
[data-area] button img { position: static; transform: none; width: 100%; }
[data-area] button:disabled { cursor: default; }
[data-area] button:disabled img { filter: brightness(.35) saturate(.3); }
[data-area] button:active img { transform: scale(.94); }
[data-area] button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; border-radius: 12px; }
[data-area] button::before { content: ""; position: absolute; z-index: -1; left: 50%; top: 0; width: 100%; aspect-ratio: 1; transform: translateX(-50%); border-radius: 50%; }
[data-area] button[data-next]::before { box-shadow: 0 0 0 3px #fff, 0 0 26px 8px #ffffffa6; animation: beckon 1.1s ease-in-out infinite alternate; }
@keyframes beckon { from { transform: translateX(-50%) scale(.9); opacity: .55; } }
[data-dots] { display: flex; justify-content: center; gap: .3em; margin-top: .25em; }
[data-dots] i { width: .8em; height: .8em; border-radius: 50%; border: 2px solid #0009; background: #0007; }
[data-area] p[data-says][data-says] { margin: 0; padding: .5em .8em; background: #06080fb8; color: #fff; font: 600 clamp(13px, calc(var(--screen-w, 360px) * .04), 22px)/1.25 system-ui, sans-serif; text-align: center; text-wrap: balance; white-space: pre-line; }
@media (prefers-reduced-motion: reduce) { [data-area] button::before { animation: none !important; } }`;

/** A row of dots, as many of them lit as there are marks. */
export function markDots(marks: number, { most, color }: MapMarks): Element {
    const row = document.createElement('span');
    row.dataset.dots = '';
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', `${marks} of ${most}`);
    for (let i = 0; i < most; i++) {
        const dot = document.createElement('i');
        if (i < marks) dot.style.background = color;
        row.append(dot);
    }
    return row;
}

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Makes the picture of an area map, for the `cover` of a menu. Places that are open
 * can be tapped, the suggested one glows, and closed ones are dark. The scaffold
 * shows it for a game with `places`.
 *
 * @ideas world map; level select; choose where to go
 */
export function createAreaMap(
    map: AreaMap,
    world: Readonly<{
        start: string;
        nodes: readonly (WorldMap['nodes'][number] &
            Readonly<{ name: string }>)[];
    }>,
    /** Plays the place that was tapped. */
    pick: (place: string) => void,
    marks?: MapMarks,
) {
    checkAreaMap(map, world);
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    const width = map.rows[0].length;
    const height = map.rows.length;
    const spots = spotsOf(map);
    const root = document.createElement('div');
    root.dataset.area = '';
    root.style.background = map.floor;

    /** Bends each road a little, the next one to the other side. */
    function roads(open: readonly string[]) {
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
        svg.setAttribute('aria-hidden', 'true');
        const at = (id: string) => spots.find(({ mark }) => mark.place === id);
        const ways = world.nodes.flatMap(({ id, next }) =>
            next.map((to) => ({ id, to })),
        );
        ways.forEach(({ id, to }, i) => {
            const [a, b] = [at(id), at(to)];
            if (!a || !b) return;
            const bend = i % 2 ? 0.18 : -0.18;
            const x = (a.x + b.x) / 2 + (b.y - a.y) * bend;
            const y = (a.y + b.y) / 2 - (b.x - a.x) * bend;
            const road = document.createElementNS(SVG, 'path');
            road.setAttribute('d', `M${a.x} ${a.y}Q${x} ${y} ${b.x} ${b.y}`);
            road.setAttribute('stroke', map.road);
            if (open.includes(id) && open.includes(to))
                road.setAttribute('data-open', '');
            svg.append(road);
        });
        return svg;
    }

    return {
        /** The map as the journey stands now, with a few words under it if there are any. */
        show(
            now: ReturnType<ReturnType<typeof createWorldMap>['snapshot']>,
            says?: string,
        ): Element {
            const board = document.createElement('div');
            board.style.aspectRatio = `${width} / ${height}`;
            board.style.width = `min(100cqw, ${(100 * width) / height}cqh)`;
            board.append(roads(now.open));
            for (const { x, y, mark } of spots) {
                const { place, picture, size = 1 } = mark;
                const image = document.createElement('img');
                image.src = picture.file;
                image.alt = '';
                image.draggable = false;
                let part: HTMLElement = image;
                if (place !== undefined) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.place = place;
                    button.disabled = !now.open.includes(place);
                    button.toggleAttribute(
                        'data-next',
                        place === now.suggested,
                    );
                    button.append(
                        image,
                        world.nodes.find(({ id }) => id === place)?.name ?? '',
                    );
                    if (marks && now.won.includes(place))
                        button.append(markDots(now.marks[place], marks));
                    button.addEventListener('click', () => pick(place));
                    part = button;
                }
                part.style.left = `${(100 * x) / width}%`;
                part.style.top = `${(100 * y) / height}%`;
                part.style.width = `${(100 * size) / width}%`;
                board.append(part);
            }
            const frame = document.createElement('div');
            frame.append(board);
            root.replaceChildren(frame);
            if (says) {
                const words = document.createElement('p');
                words.dataset.says = '';
                words.textContent = says;
                root.append(words);
            }
            return root;
        },
    };
}
