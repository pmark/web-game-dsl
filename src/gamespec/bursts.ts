/** Sparks, rings, rising words and shakes, set off by what happens in a game. */
import { checkMoments, readMoments } from './moments.js';
import type { Moment } from './moments.js';
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point, Selector } from './spec.js';

/**
 * A short effect that is only drawn, so it can't change the rules or a replay.
 * It can have any mix of flying `count` pieces, a `ring`, a word it `says` and a
 * `shake`. Sizes are in arena units and times in seconds.
 *
 * @ideas explosion of sparks; splash; confetti; dust; shockwave ring; points that float up; screen shake; juice
 * @example { "colors": ["#ffd9a0", "#ff8a5c"], "count": 16, "speed": 9, "falls": 14, "says": "+{score}" }
 */
export type Burst = Readonly<{
    /** Pieces take these in turn. The ring and the word use the first. */
    colors: readonly string[];
    /** How many pieces fly out, up to 200. Defaults to 12, or to none with only a `ring`, `says` or `shake`. */
    count?: number;
    /** How fast the fastest fly at first. Defaults to 8. */
    speed?: number;
    /** How long it lasts, up to 5. Defaults to 0.6. */
    seconds?: number;
    /** How wide a piece is at first. It shrinks to nothing. Defaults to 0.3. */
    size?: number;
    /** Round puffs of smoke that grow as they thin out, instead of sparks. Only a 3D scene draws them so. */
    puffs?: boolean;
    /** How much faster pieces fall each second. Negative makes them rise, as smoke does. */
    falls?: number;
    /** How wide a ring grows, as its radius. */
    ring?: number;
    /** A word that floats up. `{score}` becomes how much the counter `score` changed in that tick, so a cue without `at` says it once a tick, where the first one is. */
    says?: string;
    /** How far the picture shakes at first. Nothing shakes for someone who asked for less motion. */
    shake?: number;
}>;

/**
 * When a burst goes off, and where: at every entity the moment comes to, unless
 * `at` names others. A moment that comes to nobody, such as `won`, needs `at`.
 *
 * @ideas splash where a shot lands; sparks when hit; points float up from the hero
 * @example { "on": "defeat", "who": "enemy", "burst": "pop" }
 */
export type BurstCue = Readonly<{
    /** What sets it off, as in a sound's `Cue`. */
    on: Moment['on'];
    /** To whom, as a kind or tag. Needed for what happens to an entity. */
    who?: Selector;
    /** Which status begins, when `on` is `status`. */
    status?: string;
    /** Which counter goes up, when `on` is `counter`. */
    counter?: string;
    /** Which state is entered, when `on` is `state`. */
    state?: string;
    /** Its name in `bursts`. */
    burst: string;
    /** Goes off at everything alive that matches this kind or tag instead. */
    at?: Selector;
}>;

/**
 * A burst that a tick set off.
 *
 * @plain
 */
export type SetOff = Readonly<{
    /** Its name in `bursts`. */
    burst: string;
    /** Where. */
    at: Point;
    /** The word it says, with its numbers filled in. */
    says?: string;
}>;

/**
 * Every burst a game has and what sets each one off.
 *
 * @plain
 */
export type BurstTable = Readonly<{
    /** Bursts by name. */
    bursts: Readonly<Record<string, Burst>>;
    /** What sets them off. */
    cues: readonly BurstCue[];
}>;

/** More than this is only a blur, and slow on a phone. */
const MOST_PIECES = 500;
const MOST_WORDS = 12;
const MOST_RINGS = 24;
/** The part of its speed that a piece keeps after a second. */
const DRAG = 0.12;
/** Entities that one cue can act on in a tick. */
const MOST_PLACES = 24;

const LIMITS = {
    count: [0, 200],
    speed: [0, 100],
    seconds: [0.05, 5],
    size: [0.01, 10],
    falls: [-200, 200],
    ring: [0.1, 100],
    shake: [0, 5],
} as const;

function invalid(path: string, expected: string): never {
    throw new TypeError(`Invalid bursts at ${path}: expected ${expected}`);
}

/** Throws if a burst is malformed, or a cue names something the spec or the bursts don't have. */
export function checkBursts(spec: GameSpec, { bursts, cues }: BurstTable) {
    for (const [name, burst] of Object.entries(bursts)) {
        const path = `bursts.${name}`;
        if (!Array.isArray(burst.colors) || burst.colors.length === 0)
            invalid(`${path}.colors`, 'a list of colors');
        for (const [key, value] of Object.entries(burst)) {
            if (key === 'colors') continue;
            if (key === 'says') {
                if (typeof value !== 'string') invalid(`${path}.says`, 'text');
                for (const [, counter] of String(value).matchAll(/{(\w+)}/g))
                    if (!Object.hasOwn(spec.counters, counter))
                        invalid(
                            `${path}.says`,
                            `a counter in the spec, not "${counter}"`,
                        );
                continue;
            }
            if (key === 'puffs') {
                if (typeof value !== 'boolean')
                    invalid(`${path}.puffs`, 'true or false');
                continue;
            }
            if (!Object.hasOwn(LIMITS, key))
                invalid(
                    `${path}.${key}`,
                    `one of these fields: colors,says,puffs,${Object.keys(
                        LIMITS,
                    )}`,
                );
            const [low, high] = LIMITS[key as keyof typeof LIMITS];
            if (!(typeof value === 'number' && value >= low && value <= high))
                invalid(`${path}.${key}`, `a number from ${low} to ${high}`);
        }
    }
    const check = checkMoments(spec, invalid);
    const known = new Set(
        [...spec.kinds, ...(spec.statuses ?? [])].flatMap(
            ({ tags }) => tags ?? [],
        ),
    );
    for (const { id } of spec.kinds) known.add(id);
    cues.forEach((cue, i) => {
        const path = `cues[${i}]`;
        check(cue, path, ['burst', 'at']);
        if (!Object.hasOwn(bursts, cue.burst))
            invalid(`${path}.burst`, `a name in bursts, not "${cue.burst}"`);
        const placed = cue.who !== undefined || cue.on === 'status';
        if (cue.at === undefined ? !placed : !known.has(cue.at))
            invalid(`${path}.at`, `a kind or tag in the spec, not "${cue.at}"`);
    });
}

/**
 * Lists what one tick sets off and where, without drawing. A test can check with
 * it what a game would show.
 */
export function burstsFor(
    spec: GameSpec,
    { bursts, cues }: BurstTable,
    before: GameSnapshot,
    after: GameSnapshot,
): SetOff[] {
    const { happened, whose, matching } = readMoments(spec, before, after);
    return cues.filter(happened).flatMap((cue) => {
        const word = bursts[cue.burst].says;
        const says = word?.replace(/{(\w+)}/g, (_, name) =>
            String(after.counters[name] - before.counters[name]),
        );
        // The change is for the whole tick, so saying it at each place would count it twice.
        const once = cue.at === undefined && says !== word;
        const places = cue.at === undefined ? whose(cue) : matching(cue.at);
        return places.slice(0, MOST_PLACES).map(({ at }, i) => ({
            burst: cue.burst,
            at,
            ...(says !== undefined && !(once && i > 0) && { says }),
        }));
    });
}

/**
 * Draws a game's bursts. Pass `ticked` on from `play`. In its `draw`, call
 * `shake` first and draw everything else inside it, then call `draw` and return
 * what it returns, so that the last sparks fade after a game ends.
 */
export function createBursts(spec: GameSpec, table: BurstTable) {
    checkBursts(spec, table);
    type Piece = {
        x: number;
        y: number;
        vx: number;
        vy: number;
        color: string;
        size: number;
        falls: number;
        left: number;
        life: number;
    };
    type Mark = Point & {
        text?: string;
        color: string;
        wide: number;
        left: number;
        life: number;
    };
    let pieces: Piece[] = [];
    let words: Mark[] = [];
    let rings: Mark[] = [];
    let shaking = { far: 0, left: 0, life: 1 };
    const calm =
        typeof matchMedia === 'function'
            ? matchMedia('(prefers-reduced-motion: reduce)')
            : { matches: false };

    /** Sets one off by its name, such as for something the rules don't know. */
    function set(name: string, { x, y }: Point, text?: string) {
        const burst = table.bursts[name];
        const { colors, seconds = 0.6, speed = 8, size = 0.3 } = burst;
        const { ring, shake, says, falls = 0 } = burst;
        const word = text ?? says;
        const other = ring || says !== undefined || word || shake;
        const { count = other ? 0 : 12 } = burst;
        for (let i = 0; i < count; i++) {
            const way = Math.random() * Math.PI * 2;
            const fast = speed * (0.25 + 0.75 * Math.random());
            const life = seconds * (0.5 + 0.5 * Math.random());
            pieces.push({
                x,
                y,
                vx: Math.cos(way) * fast,
                vy: Math.sin(way) * fast,
                color: colors[i % colors.length],
                size: size * (0.6 + 0.4 * Math.random()),
                falls,
                left: life,
                life,
            });
        }
        const mark = { x, y, color: colors[0], left: seconds, life: seconds };
        if (ring) rings.push({ ...mark, wide: ring });
        if (word) words.push({ ...mark, wide: 0, text: word });
        if (shake && !calm.matches)
            shaking = { far: shake, left: seconds, life: seconds };
        pieces = pieces.slice(-MOST_PIECES);
        words = words.slice(-MOST_WORDS);
        rings = rings.slice(-MOST_RINGS);
    }

    return {
        set,
        /** Sets off what this tick calls for. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            // Without a word here, another place has said it.
            for (const { burst, at, says } of burstsFor(
                spec,
                table,
                before,
                after,
            ))
                set(burst, at, says ?? '');
        },
        /** Ends them all, for a new game. */
        clear() {
            pieces = [];
            words = [];
            rings = [];
            shaking.left = 0;
        },
        /** Runs `inside` with the whole picture shifted, if something shakes it now. */
        shake(
            g: CanvasRenderingContext2D,
            { unit, seconds }: Frame,
            inside: () => void,
        ) {
            shaking.left = Math.max(0, shaking.left - seconds);
            const far = shaking.far * (shaking.left / shaking.life) ** 2 * unit;
            if (far < 0.5) return inside();
            g.save();
            g.translate(
                Math.round((Math.random() * 2 - 1) * far),
                Math.round((Math.random() * 2 - 1) * far),
            );
            inside();
            g.restore();
        },
        /** Moves them on and draws them. Returns whether any are left. */
        draw(g: CanvasRenderingContext2D, { unit, seconds }: Frame): boolean {
            const keep = DRAG ** seconds;
            for (const piece of pieces) {
                piece.left -= seconds;
                piece.vx *= keep;
                piece.vy = piece.vy * keep + piece.falls * seconds;
                piece.x += piece.vx * seconds;
                piece.y += piece.vy * seconds;
            }
            for (const mark of [...words, ...rings]) mark.left -= seconds;
            const living = ({ left }: { left: number }) => left > 0;
            pieces = pieces.filter(living);
            words = words.filter(living);
            rings = rings.filter(living);
            for (const { x, y, color, size, left, life } of pieces) {
                const wide = size * (left / life) * unit;
                g.fillStyle = color;
                g.fillRect(
                    x * unit - wide / 2,
                    y * unit - wide / 2,
                    wide,
                    wide,
                );
            }
            g.save();
            for (const { x, y, color, wide, left, life } of rings) {
                const part = 1 - left / life;
                g.globalAlpha = 1 - part;
                g.strokeStyle = color;
                g.lineWidth = Math.max(1, 0.3 * (1 - part) * unit);
                g.beginPath();
                g.arc(
                    x * unit,
                    y * unit,
                    wide * (1 - (1 - part) ** 3) * unit,
                    0,
                    Math.PI * 2,
                );
                g.stroke();
            }
            g.textAlign = 'center';
            g.font = `800 ${Math.round(
                1.1 * unit,
            )}px ui-rounded, system-ui, sans-serif`;
            for (const { x, y, color, text = '', left, life } of words) {
                const part = 1 - left / life;
                g.globalAlpha = Math.min(1, 3 * (1 - part));
                g.fillStyle = color;
                // All of it stays on the canvas, however the view is moved.
                const { a, e } = g.getTransform();
                const half = g.measureText(text).width / 2 + 0.3 * unit;
                const [low, high] = [
                    half - e / a,
                    (g.canvas.width - e) / a - half,
                ];
                const middle = Math.max(low, Math.min(high, x * unit));
                g.fillText(text, middle, (y - 0.6 - 1.6 * part) * unit);
            }
            g.restore();
            return (
                pieces.length + words.length + rings.length > 0 ||
                shaking.left > 0
            );
        },
    };
}
