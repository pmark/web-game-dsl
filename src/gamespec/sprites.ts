import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec } from './spec.js';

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
 * A plain disc, for blasts and auras.
 *
 * @ideas placeholder art; explosion; aura
 * @example { circle: '#ff9f43aa' }
 */
export type CirclePicture = Readonly<{
    /** Any CSS color. */
    circle: string;
}>;

/** Where a picture comes from. */
export type Picture =
    /** Written as text. */
    | PixelPicture
    /** From a file. */
    | ImagePicture
    /** A plain disc. */
    | CirclePicture;

/**
 * How a kind or status looks. A picture's name alone does for most.
 *
 * @ideas walk cycle; blinking pickup; creature that faces where it goes; flames on a burning enemy
 * @example { pictures: ['slime', 'slimeSquashed'], every: 4, faces: 'right' }
 */
export type Look = Readonly<{
    /** Names of pictures. Several play in turn as an animation. */
    pictures: readonly string[];
    /** Ticks each picture of an animation stays. Defaults to 3. */
    every?: number;
    /** Its longer side, compared with the entity's width. Defaults to 1. */
    size?: number;
    /** The way the picture itself looks, `left` or `right`. It turns around when the entity moves the other way. Omit it to never turn. */
    faces?: 'left' | 'right';
    /** Leans into the way it moves, this many radians for each arena unit per tick, and at most 0.7. */
    leans?: number;
    /** Points along its path as it climbs and falls: 1 all the way, 0.5 halfway. Draw the picture level. */
    tilts?: number;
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
            'tilts',
        ]);
        const {
            pictures: names,
            every = EVERY,
            size = 1,
            faces = 'left',
        } = look;
        if (!Array.isArray(names) || names.length === 0)
            invalid(`${path}.pictures`, 'a list of picture names');
        if (!(every > 0)) invalid(`${path}.every`, 'a positive number');
        if (!(size > 0)) invalid(`${path}.size`, 'a positive number');
        if (faces !== 'left' && faces !== 'right')
            invalid(`${path}.faces`, 'left or right');
        for (const name of names)
            if (!Object.hasOwn(pictures, name))
                invalid(path, `a name in pictures, not "${name}"`);
    };
    for (const { id } of spec.kinds)
        if (kinds[id] === undefined)
            invalid(`kinds.${id}`, 'a look, or null to hide this kind');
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
    let hurt = new Map<number, number>();
    let leftward = new Map<number, boolean>();
    /** How far each one goes sideways in a tick, before and now, a little smoothed. */
    let steps = new Map<number, readonly [number, number]>();
    /** How far each one's path points down to the right, a tick ago and now. */
    let slopes = new Map<number, readonly [number, number]>();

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
    function finished(name: string, length: number, flip: boolean) {
        const key = `${name}:${length}:${flip}`;
        const kept = ready.get(key);
        if (kept) return kept;
        const picture = pictures[name];
        if ('circle' in picture) {
            const { canvas, g } = blank(length, length);
            g.fillStyle = picture.circle;
            g.beginPath();
            g.arc(length / 2, length / 2, length / 2, 0, Math.PI * 2);
            g.fill();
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

    function stamp(
        g: CanvasRenderingContext2D,
        { pictures: names, every = EVERY, size = 1, faces, leans, tilts }: Look,
        { id, at, radius }: Frame['entities'][number],
        tick: number,
    ) {
        const name = names[Math.floor(tick / every) % names.length];
        const flip =
            faces !== undefined &&
            (leftward.get(id) ?? faces === 'left') !== (faces === 'left');
        const length = Math.max(1, Math.round(radius * 2 * size * unit));
        const image = finished(name, length, flip);
        if (!image) return;
        // Wide and low for a moment after a hit.
        const flinch =
            tick - (hurt.get(id) ?? Number.NEGATIVE_INFINITY) < FLINCH;
        const width = Math.round(image.width * (flinch ? 1.2 : 1));
        const height = Math.round(image.height * (flinch ? 0.8 : 1));
        // Pixel art stays on whole pixels. Smooth art moves between them, or it
        // would creep in steps when slow.
        const picture = pictures[name];
        g.imageSmoothingEnabled =
            'smooth' in picture && picture.smooth === true;
        const place =
            'smooth' in picture && picture.smooth
                ? (value: number) => value
                : Math.round;
        if (leans || tilts) {
            const now = (
                values: ReadonlyMap<number, readonly [number, number]>,
            ) => {
                const [from, to] = values.get(id) ?? [0, 0];
                return from + (to - from) * (tick % 1);
            };
            const lean = now(steps) * (leans ?? 0) + now(slopes) * (tilts ?? 0);
            g.save();
            g.translate(at.x * unit, at.y * unit);
            const most = tilts ? Math.PI / 2 : 0.7;
            g.rotate(Math.max(-most, Math.min(most, lean)));
            g.drawImage(image, -width / 2, -height / 2, width, height);
            g.restore();
            return;
        }
        g.drawImage(
            image,
            place(at.x * unit - width / 2),
            place(at.y * unit - height / 2),
            width,
            height,
        );
    }

    return {
        /** Takes the pixels per arena unit. */
        resize(pixelsPerUnit: number) {
            unit = pixelsPerUnit;
            ready.clear();
        },
        /** Notes who was hurt and which way each entity moves. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            const wasHurt = before.tick === 0 ? new Map() : hurt;
            const wasLeftward = before.tick === 0 ? new Map() : leftward;
            const old = new Map(before.entities.map((e) => [e.id, e]));
            hurt = new Map();
            leftward = new Map();
            const wasSteps = before.tick === 0 ? new Map() : steps;
            steps = new Map();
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
                const step = at.x - (last?.at.x ?? at.x);
                const [, slow] = wasSteps.get(id) ?? [0, 0];
                steps.set(id, [slow, slow + (step - slow) * 0.25]);
                const drop = at.y - (last?.at.y ?? at.y);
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
        /** Draws every entity. Clear the canvas first. */
        draw(g: CanvasRenderingContext2D, { entities, tick }: Frame) {
            if (tick === 0) {
                // A new run uses the same numbers for its entities.
                hurt.clear();
                leftward.clear();
                steps.clear();
                slopes.clear();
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
