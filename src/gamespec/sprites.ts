import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point } from './spec.js';
import type { Terrain } from './terrain.js';

/**
 * A small picture written as text, one character for each pixel, so it needs
 * no file and no license. Pixels stay square and sharp at any size.
 *
 * @ideas pixel art; sprite without a file; recolored enemy
 * @example { pixels: ['.rr.', 'rwwr', 'rrrr'], colors: { r: '#d9483b', w: '#fff' } }
 */
export type PixelPicture = Readonly<{
    /** Rows of equal length, from the top. A dot or a space is see-through. */
    pixels: readonly string[];
    /** A CSS color for each character. */
    colors: Readonly<Record<string, string>>;
}>;

/**
 * An image, or one tile of a sheet. Check that its license allows your use.
 *
 * @ideas sprite sheet; tile set; downloaded art pack
 * @example { file: 'https://example.com/creatures.png', tile: { x: 16, y: 0, width: 16, height: 16 } }
 */
export type ImagePicture = Readonly<{
    /** A URL. For a file beside the game, write `import sheet from './sheet.png'` and pass `sheet`. */
    file: string;
    /** The part of the image to use. Defaults to all of it. */
    tile?: Readonly<{
        /** Pixels from the image's left edge. */
        x: number;
        /** Pixels from its top edge. */
        y: number;
        /** In the image's own pixels. */
        width: number;
        /** In the image's own pixels. */
        height: number;
    }>;
    /** Blends pixels when resizing. Leave it out for pixel art. */
    smooth?: boolean;
}>;

/**
 * A plain disc, for blasts and auras. A kind with a `box` gets its plain box.
 *
 * @ideas placeholder art; explosion; aura
 * @example { circle: '#ff9f43aa' }
 */
export type CirclePicture = Readonly<{
    /** Any CSS color. */
    circle: string;
}>;

/**
 * Thin circles, broken into arcs that can turn. They cost little to draw at any
 * size, where a large see-through picture is slow on a phone.
 *
 * @ideas whirlpool; gravity well; shield; range of a tower; force field; sonar; portal
 * @example { ring: '#8fd6d680', width: 0.12, rings: 3, arcs: 3, turns: 2 }
 */
export type RingPicture = Readonly<{
    /** Any CSS color. */
    ring: string;
    /** How thick the lines are, in arena units. Defaults to 0.1. */
    width?: number;
    /** How many circles, one inside the other. Defaults to 1. */
    rings?: number;
    /** Breaks each circle into this many arcs. Defaults to 1, a whole circle. */
    arcs?: number;
    /** Degrees that the outer one turns in each tick, clockwise. Inner ones turn faster. */
    turns?: number;
}>;

/** Where a picture comes from. */
export type Picture =
    /** Written as text. */
    | PixelPicture
    /** From a file. */
    | ImagePicture
    /** A plain disc. */
    | CirclePicture
    /** Thin circles or arcs. */
    | RingPicture;

/**
 * How a kind or status looks. A picture's name alone does for most.
 *
 * @ideas walk cycle; blinking pickup; creature that faces where it goes; flames on a burning enemy; leader that stands out from its swarm; glowing hero; crowd that feels alive but stays in the background
 * @example { pictures: ['slime', 'slimeSquashed'], every: 4, faces: 'right' }
 */
export type Look = Readonly<{
    /** Names of pictures. Several play in turn as an animation. */
    pictures: readonly string[];
    /** Ticks each picture of an animation stays. Defaults to 3. */
    every?: number;
    /** Its longer side, compared with the entity's width, or with the longer side of a `box`. Defaults to 1. */
    size?: number;
    /** The way the picture itself looks, `left` or `right`. It turns around when the entity moves the other way. Omit it to never turn. */
    faces?: 'left' | 'right';
    /** Leans into the way it moves, this many radians for each arena unit per tick, and at most 0.7. */
    leans?: number;
    /** Turns to where it is going, all the way round, or to the way it faces if its kind has `turns`. Draw the picture from above, pointing right. Not with `faces`. */
    heads?: true;
    /** Points along its path as it climbs and falls: 1 all the way, 0.5 halfway. Draw the picture level. */
    tilts?: number;
    /** Lies along the land under it, such as a crater or a house on a hill. For a page that calls `land`. Draw the picture level. */
    lies?: true;
    /** A soft light of this color behind it, which slowly brightens and dims. It reaches about twice as far as the picture. */
    glow?: string;
    /** Steps back from the eye, from 0 to 1: paler and a little blurred. For a crowd around what matters. */
    recedes?: number;
    /** Wanders smoothly round its place by up to this many arena units, each one in its own way and at its own pace, so that a crowd looks alive. Only the picture moves. */
    sways?: number;
}>;

/**
 * Every picture a game has and what uses each one.
 *
 * @plain
 */
export type SpriteTable = Readonly<{
    /** Pictures by name. */
    pictures: Readonly<Record<string, Picture>>;
    /** A look or a picture's name for every kind, later ones on top. `null` hides a kind. */
    kinds: Readonly<Record<string, Look | string | null>>;
    /** Drawn over an entity while it has the status. */
    statuses?: Readonly<Record<string, Look | string>>;
}>;

/** Ticks each picture of an animation stays, unless its look says. */
const EVERY = 3;
/** How long a hurt entity stays squashed, in ticks. */
const FLINCH = 2;
/** Characters that stand for a see-through pixel. */
const CLEAR = ['.', ' '];

const lookOf = (look: Look | string): Look =>
    typeof look === 'string' ? { pictures: [look] } : look;

function invalid(path: string, expected: string): never {
    throw new TypeError(`Invalid sprites at ${path}: expected ${expected}`);
}

function onlyFields(value: object, path: string, fields: readonly string[]) {
    for (const key of Object.keys(value))
        if (!fields.includes(key))
            invalid(`${path}.${key}`, `one of these fields: ${fields.join()}`);
}

function checkPicture(picture: Picture, path: string) {
    if (!picture || typeof picture !== 'object') invalid(path, 'a picture');
    if ('pixels' in picture) {
        onlyFields(picture, path, ['pixels', 'colors']);
        const { pixels, colors } = picture;
        if (!Array.isArray(pixels) || !pixels[0])
            invalid(`${path}.pixels`, 'a list of rows');
        if (!colors) invalid(`${path}.colors`, 'a color for each character');
        const width = [...pixels[0]].length;
        pixels.forEach((row, y) => {
            if (typeof row !== 'string')
                invalid(`${path}.pixels[${y}]`, 'a row of text');
            const keys = [...row];
            if (keys.length !== width)
                invalid(
                    `${path}.pixels[${y}]`,
                    `${width} characters, like row 0, not ${keys.length}`,
                );
            for (const key of keys)
                if (!CLEAR.includes(key) && typeof colors[key] !== 'string')
                    invalid(`${path}.pixels[${y}]`, `a color for "${key}"`);
        });
    } else if ('file' in picture) {
        onlyFields(picture, path, ['file', 'tile', 'smooth']);
        const { file, tile } = picture;
        if (!file || typeof file !== 'string') invalid(`${path}.file`, 'a URL');
        if (!tile) return;
        onlyFields(tile, `${path}.tile`, ['x', 'y', 'width', 'height']);
        if (!(tile.x >= 0 && tile.y >= 0 && tile.width > 0 && tile.height > 0))
            invalid(`${path}.tile`, 'x, y, and a width and height above 0');
    } else if ('ring' in picture) {
        const { ring, ...numbers } = picture;
        onlyFields(numbers, path, ['width', 'rings', 'arcs', 'turns']);
        if (typeof ring !== 'string') invalid(`${path}.ring`, 'a color');
        for (const [key, value] of Object.entries(numbers))
            if (!Number.isFinite(value) || (key !== 'turns' && value <= 0))
                invalid(`${path}.${key}`, 'a number above 0');
    } else if ('circle' in picture) {
        onlyFields(picture, path, ['circle']);
        if (typeof picture.circle !== 'string')
            invalid(`${path}.circle`, 'a color');
    } else invalid(path, 'pixels, a file or a circle');
}

/**
 * A smooth picture written as SVG shapes, so it needs no file and no license.
 * `body` is what goes inside the `svg` element, on a page of `width` by `height`.
 * Give it no text, because it can't use the page's fonts.
 *
 * @ideas smooth art without a file; vector art; round creatures; recolored art
 */
export function svgPicture(
    width: number,
    height: number,
    body: string,
): ImagePicture {
    // Large enough to stay sharp at any size a game shows it.
    const scale = Math.max(1, 256 / Math.max(width, height));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${
        width * scale
    }" height="${
        height * scale
    }" viewBox="0 0 ${width} ${height}">${body}</svg>`;
    return {
        file: `data:image/svg+xml,${encodeURIComponent(svg)}`,
        smooth: true,
    };
}

/**
 * Throws if a kind has no look, a picture is malformed, or a look names
 * something that is missing.
 */
export function checkSprites(spec: GameSpec, table: SpriteTable) {
    onlyFields(table, 'table', ['pictures', 'kinds', 'statuses']);
    const { pictures, kinds, statuses = {} } = table;
    if (!pictures) invalid('pictures', 'pictures by name');
    if (!kinds) invalid('kinds', 'a look for each kind');
    for (const [name, picture] of Object.entries(pictures))
        checkPicture(picture, `pictures.${name}`);
    const check = (path: string, value: Look | string | null) => {
        if (value === null) return;
        const look = lookOf(value);
        onlyFields(look, path, [
            'pictures',
            'every',
            'size',
            'faces',
            'leans',
            'heads',
            'tilts',
            'lies',
            'glow',
            'recedes',
            'sways',
        ]);
        const {
            pictures: names,
            every = EVERY,
            size = 1,
            faces = 'left',
            glow = '',
            recedes = 0,
            sways = 0,
        } = look;
        if (!Array.isArray(names) || names.length === 0)
            invalid(`${path}.pictures`, 'a list of picture names');
        if (!(every > 0)) invalid(`${path}.every`, 'a positive number');
        if (!(size > 0)) invalid(`${path}.size`, 'a positive number');
        if (faces !== 'left' && faces !== 'right')
            invalid(`${path}.faces`, 'left or right');
        if (typeof glow !== 'string') invalid(`${path}.glow`, 'a color');
        if (!(recedes >= 0 && recedes <= 1))
            invalid(`${path}.recedes`, 'a number from 0 to 1');
        if (!(sways >= 0)) invalid(`${path}.sways`, '0 or more');
        for (const name of names)
            if (!Object.hasOwn(pictures, name))
                invalid(path, `a name in pictures, not "${name}"`);
    };
    for (const { id } of spec.kinds)
        if (kinds[id] === undefined)
            invalid(
                `kinds.${id}`,
                `a look for the kind "${id}", or null to hide it, but it is missing`,
            );
    for (const [id, look] of Object.entries(kinds)) {
        if (!spec.kinds.some((kind) => kind.id === id))
            invalid(`kinds.${id}`, 'a kind in the spec');
        check(`kinds.${id}`, look);
    }
    for (const [id, look] of Object.entries(statuses)) {
        if (!spec.statuses?.some((status) => status.id === id))
            invalid(`statuses.${id}`, 'a status in the spec');
        check(`statuses.${id}`, look);
    }
}

function blank(width: number, height: number) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const g = canvas.getContext('2d');
    if (!g) throw new Error('No 2D canvas context');
    return { canvas, g };
}

/**
 * Draws the flick being pulled back, if any: dots that run from the entity
 * along the way it will go, longer for a harder pull. They change to `full` at
 * full strength. For the `flick` of `play`.
 */
export function drawAim(
    g: CanvasRenderingContext2D,
    { entities, flick, tick, unit }: Frame,
    { color = '#ffffff', full = '#ff9a6a' } = {},
) {
    const from = entities.find(({ id }) => id === flick?.target);
    if (!flick || !from) return;
    const { x, y } = flick.aim;
    const strength = Math.sqrt(x * x + y * y);
    if (strength < 0.02) return;
    const long = strength * 9;
    g.save();
    g.fillStyle = strength > 0.98 ? full : color;
    for (let gap = (tick * 0.25) % 1; gap < long; gap += 1) {
        const far = (from.radius + 0.3 + gap) / strength;
        g.globalAlpha = 1 - (gap / long) * 0.8;
        g.beginPath();
        g.arc(
            (from.at.x + x * far) * unit,
            (from.at.y + y * far) * unit,
            0.16 * unit,
            0,
            Math.PI * 2,
        );
        g.fill();
    }
    g.restore();
}

/** Turns part of the way to where a step goes, the short way round. */
function headed(
    old: readonly [number, number] | undefined,
    x: number,
    y: number,
): readonly [number, number] {
    const [, was] = old ?? [0, 0];
    // Standing still, or put on the other side of a world that goes round.
    const far = Math.hypot(x, y);
    if (far < 0.004 || far > 9) return [was, was];
    const wanted = Math.atan2(y, x);
    if (!old) return [wanted, wanted];
    const turn = Math.atan2(Math.sin(wanted - was), Math.cos(wanted - was));
    return [was, was + turn * 0.35];
}

/**
 * Draws a game's entities from its table of pictures. Pass `resize` and
 * `ticked` on from `play`, and call `draw` from its `draw`. An entity that is
 * hurt flinches by itself.
 */
export function createSprites(
    spec: GameSpec,
    table: SpriteTable,
    /** Runs when an image file arrives, to draw a waiting page again. */
    loaded?: () => void,
) {
    checkSprites(spec, table);
    const { pictures } = table;
    const { width, height, loops, loopsY } = spec.arena;
    /** How far something went, without the jump to the other end of a world that goes round. */
    const went = (by: number, round: number | false) =>
        round ? by - round * Math.round(by / round) : by;
    const layers = Object.entries(table.kinds).flatMap(([kind, look]) =>
        look === null ? [] : [{ kind, look: lookOf(look) }],
    );
    const overlays = Object.entries(table.statuses ?? {}).map(
        ([status, look]) => ({ status, look: lookOf(look) }),
    );
    /** Finished pictures at the size they are shown, so a frame only copies them. */
    const ready = new Map<string, HTMLCanvasElement>();
    const files = new Map<string, HTMLImageElement>();
    let unit = 1;
    let ground: Pick<Terrain, 'slope'> | undefined;
    let hurt = new Map<number, number>();
    let leftward = new Map<number, boolean>();
    /** Those that went somewhere in the last tick. */
    let moving = new Set<number>();
    /** How far each one goes sideways in a tick, before and now, a little smoothed. */
    let steps = new Map<number, readonly [number, number]>();
    /** How far each one's path points down to the right, a tick ago and now. */
    let slopes = new Map<number, readonly [number, number]>();
    /** Which way each one is going, as an angle, a tick ago and now. */
    let ways = new Map<number, readonly [number, number]>();

    for (const picture of Object.values(pictures)) {
        if (!('file' in picture) || files.has(picture.file)) continue;
        const image = new Image();
        image.onload = () => loaded?.();
        image.onerror = () =>
            console.error(
                `Could not load the picture ${picture.file.slice(0, 80)}`,
            );
        image.src = picture.file;
        files.set(picture.file, image);
    }

    /** What to copy a picture from, once it is there. */
    function source(picture: PixelPicture | ImagePicture) {
        if ('file' in picture) {
            const image = files.get(picture.file);
            if (!image?.complete || !image.naturalWidth) return undefined;
            const tile = picture.tile ?? {
                x: 0,
                y: 0,
                width: image.naturalWidth,
                height: image.naturalHeight,
            };
            return { image, tile, smooth: picture.smooth ?? false };
        }
        const { pixels, colors } = picture;
        const width = [...pixels[0]].length;
        const { canvas, g } = blank(width, pixels.length);
        pixels.forEach((row, y) => {
            [...row].forEach((key, x) => {
                if (CLEAR.includes(key)) return;
                g.fillStyle = colors[key];
                g.fillRect(x, y, 1, 1);
            });
        });
        const tile = { x: 0, y: 0, width, height: pixels.length };
        return { image: canvas, tile, smooth: false };
    }

    /** `length` is its longer side in canvas pixels. */
    function finished(name: string, length: number, flip: boolean, blur = 0) {
        const key = `${name}:${length}:${flip}:${blur}`;
        const kept = ready.get(key);
        if (kept) return kept;
        const picture = pictures[name];
        if ('ring' in picture) return undefined;
        if ('circle' in picture) {
            const { canvas, g } = blank(length, length);
            g.fillStyle = picture.circle;
            g.beginPath();
            g.arc(length / 2, length / 2, length / 2, 0, Math.PI * 2);
            g.fill();
            ready.set(key, canvas);
            return canvas;
        }
        if (blur > 0) {
            // Made small and then large again, as Safari has no canvas filters.
            const small = finished(name, Math.ceil(length / (1 + blur)), flip);
            if (!small) return undefined;
            const { canvas, g } = blank(length, length);
            const scale = length / Math.max(small.width, small.height);
            canvas.width = Math.max(1, Math.round(small.width * scale));
            canvas.height = Math.max(1, Math.round(small.height * scale));
            g.imageSmoothingEnabled = true;
            g.drawImage(small, 0, 0, canvas.width, canvas.height);
            ready.set(key, canvas);
            return canvas;
        }
        const from = source(picture);
        if (!from) return undefined;
        const { image, tile, smooth } = from;
        const scale = length / Math.max(tile.width, tile.height);
        const { canvas, g } = blank(tile.width * scale, tile.height * scale);
        g.imageSmoothingEnabled = smooth;
        if (flip) {
            g.translate(canvas.width, 0);
            g.scale(-1, 1);
        }
        g.drawImage(
            image,
            tile.x,
            tile.y,
            tile.width,
            tile.height,
            0,
            0,
            canvas.width,
            canvas.height,
        );
        ready.set(key, canvas);
        return canvas;
    }

    /** A soft light, brightest in the middle, `length` canvas pixels across. */
    function light(color: string, length: number) {
        const key = `glow:${color}:${length}`;
        const kept = ready.get(key);
        if (kept) return kept;
        const { canvas, g } = blank(length, length);
        const middle = length / 2;
        const fade = g.createRadialGradient(
            middle,
            middle,
            0,
            middle,
            middle,
            middle,
        );
        // Fading by itself lets `color` be any CSS color.
        for (let i = 0; i <= 8; i++)
            fade.addColorStop(i / 8, `rgba(0, 0, 0, ${(1 - i / 8) ** 1.2})`);
        g.fillStyle = fade;
        g.fillRect(0, 0, length, length);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color;
        g.fillRect(0, 0, length, length);
        ready.set(key, canvas);
        return canvas;
    }

    function circles(
        g: CanvasRenderingContext2D,
        { ring, width = 0.1, rings = 1, arcs = 1, turns = 0 }: RingPicture,
        at: Point,
        radius: number,
        tick: number,
    ) {
        const whole = Math.PI * 2;
        g.save();
        g.strokeStyle = ring;
        g.lineWidth = Math.max(1, width * unit);
        g.lineCap = 'round';
        for (let i = 0; i < rings; i++) {
            const part = (rings - i) / rings;
            const wide = radius * part * unit;
            // Water runs faster near the middle.
            const from = i * 1.3 + ((tick * turns) / 360 / part) * whole;
            for (let j = 0; j < arcs; j++) {
                const start = from + (j / arcs) * whole;
                const long = arcs === 1 ? whole : (whole / arcs) * 0.72;
                // One at a time. A path that covers a lot of canvas is slow.
                g.beginPath();
                g.arc(at.x * unit, at.y * unit, wide, start, start + long);
                g.stroke();
            }
        }
        g.restore();
    }

    function stamp(
        g: CanvasRenderingContext2D,
        {
            pictures: names,
            every = EVERY,
            size = 1,
            faces,
            leans,
            heads,
            tilts,
            lies,
            glow,
            recedes = 0,
            sways = 0,
        }: Look,
        { id, at: place, radius, box, heading }: Frame['entities'][number],
        tick: number,
    ) {
        // Two waves that never line up, at a pace of its own, so that no two move alike.
        const pace = tick * (0.11 + 0.07 * ((id * 0.618) % 1));
        const at = sways
            ? {
                  x:
                      place.x +
                      sways *
                          (0.65 * Math.sin(pace + id * 2.4) +
                              0.35 * Math.sin(pace * 1.7 + id * 4.1)),
                  y:
                      place.y +
                      sways *
                          (0.65 * Math.cos(pace * 0.9 + id * 2.4) +
                              0.35 * Math.sin(pace * 2.1 + id * 1.3)),
              }
            : place;
        const name = names[Math.floor(tick / every) % names.length];
        const flip =
            faces !== undefined &&
            (leftward.get(id) ?? faces === 'left') !== (faces === 'left');
        const shape = pictures[name];
        if ('ring' in shape) {
            circles(g, shape, at, radius * size, tick);
            return;
        }
        if (box && 'circle' in shape) {
            const wide = box.width * size * unit;
            const tall = box.height * size * unit;
            g.fillStyle = shape.circle;
            g.beginPath();
            g.roundRect(
                at.x * unit - wide / 2,
                at.y * unit - tall / 2,
                wide,
                tall,
                radius * size * unit,
            );
            g.fill();
            return;
        }
        const wide = box ? Math.max(box.width, box.height) : radius * 2;
        const length = Math.max(1, Math.round(wide * size * unit));
        const clear = g.globalAlpha;
        if (glow) {
            const halo = light(glow, Math.max(2, Math.round(length * 2)));
            g.globalAlpha = clear * (0.8 + 0.2 * Math.sin(tick * 0.16));
            g.drawImage(
                halo,
                at.x * unit - halo.width / 2,
                at.y * unit - halo.height / 2,
                halo.width,
                halo.height,
            );
            g.globalAlpha = clear;
        }
        const image = finished(name, length, flip, recedes);
        if (!image) return;
        if (recedes) g.globalAlpha = clear * (1 - recedes * 0.5);
        // Wide and low for a moment after a hit.
        const flinch =
            tick - (hurt.get(id) ?? Number.NEGATIVE_INFINITY) < FLINCH;
        const width = Math.round(image.width * (flinch ? 1.2 : 1));
        const height = Math.round(image.height * (flinch ? 0.8 : 1));
        // Pixel art stays on whole pixels. Smooth art moves between them, or it
        // would creep in steps when slow.
        const picture = pictures[name];
        const smooth = 'smooth' in picture && picture.smooth === true;
        // What rests is on whole pixels too, where a copy is exact and fast.
        const rests = !moving.has(id) && !sways;
        g.imageSmoothingEnabled = smooth && (!rests || flinch || lies === true);
        const exact = smooth && !rests ? (value: number) => value : Math.round;
        if (leans || tilts || heads || lies) {
            const now = (
                values: ReadonlyMap<number, readonly [number, number]>,
            ) => {
                const [from, to] = values.get(id) ?? [0, 0];
                return from + (to - from) * (tick % 1);
            };
            const lean =
                now(steps) * (leans ?? 0) +
                now(slopes) * (tilts ?? 0) +
                (heads ? heading ?? now(ways) : 0) +
                (lies && ground ? Math.atan(ground.slope(at.x)) : 0);
            g.save();
            g.translate(at.x * unit, at.y * unit);
            const most = heads ? 999 : tilts || lies ? Math.PI / 2 : 0.7;
            g.rotate(Math.max(-most, Math.min(most, lean)));
            g.drawImage(image, -width / 2, -height / 2, width, height);
            g.restore();
            g.globalAlpha = clear;
            return;
        }
        g.drawImage(
            image,
            exact(at.x * unit - width / 2),
            exact(at.y * unit - height / 2),
            width,
            height,
        );
        g.globalAlpha = clear;
    }

    return {
        /** Takes the pixels per arena unit. */
        resize(pixelsPerUnit: number) {
            unit = pixelsPerUnit;
            ready.clear();
        },
        /** Takes the land that what `lies` leans with. Give it again when the level changes. */
        land(terrain: Pick<Terrain, 'slope'> | undefined) {
            ground = terrain;
        },
        /** Notes who was hurt and which way each entity moves. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            const wasHurt = before.tick === 0 ? new Map() : hurt;
            const wasLeftward = before.tick === 0 ? new Map() : leftward;
            const old = new Map(before.entities.map((e) => [e.id, e]));
            hurt = new Map();
            leftward = new Map();
            moving = new Set();
            const wasSteps = before.tick === 0 ? new Map() : steps;
            steps = new Map();
            const wasWays = before.tick === 0 ? new Map() : ways;
            ways = new Map();
            const wasSlopes = before.tick === 0 ? new Map() : slopes;
            slopes = new Map();
            // One that just left is still drawn until the next tick.
            for (const { id, health = 0, at } of [
                ...after.entities,
                ...(after.left ?? []),
            ]) {
                const last = old.get(id);
                const since =
                    health < (last?.health ?? 0) ? after.tick : wasHurt.get(id);
                if (since !== undefined) hurt.set(id, since);
                const step = went(
                    at.x - (last?.at.x ?? at.x),
                    loops !== undefined && width,
                );
                if (last && (last.at.x !== at.x || last.at.y !== at.y))
                    moving.add(id);
                const [, slow] = wasSteps.get(id) ?? [0, 0];
                steps.set(id, [slow, slow + (step - slow) * 0.25]);
                const drop = went(
                    at.y - (last?.at.y ?? at.y),
                    loopsY === true && height,
                );
                ways.set(id, headed(wasWays.get(id), step, drop));
                const slope =
                    step === 0
                        ? 0
                        : Math.atan(drop / Math.abs(step)) * Math.sign(step);
                const [, tilted] = wasSlopes.get(id) ?? [slope, slope];
                slopes.set(id, [tilted, tilted + (slope - tilted) * 0.3]);
                const left = step === 0 ? wasLeftward.get(id) : step < 0;
                if (left !== undefined) leftward.set(id, left);
            }
        },
        /** Which way something looks at a `tick` with a fraction, in radians, turning smoothly. 0 is right. */
        heading(id: number, tick: number): number {
            const [from, to] = ways.get(id) ?? [0, 0];
            return from + (to - from) * (tick % 1);
        },
        /** Draws every entity. Clear the canvas first. */
        draw(g: CanvasRenderingContext2D, { entities, tick }: Frame) {
            if (tick === 0) {
                // A new run uses the same numbers for its entities.
                hurt.clear();
                leftward.clear();
                moving.clear();
                steps.clear();
                slopes.clear();
                ways.clear();
            }
            g.imageSmoothingEnabled = false;
            for (const { kind, look } of layers)
                for (const entity of entities) {
                    if (entity.kind !== kind) continue;
                    stamp(g, look, entity, tick);
                    for (const { status, look } of overlays)
                        if (entity.statuses?.includes(status))
                            stamp(g, look, entity, tick);
                }
        },
    };
}
