/** Where a 3D camera goes to follow something from behind and above. No drawing. */
import type { Frame } from './play.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, Point } from './spec.js';

/**
 * How the camera of a 3D game follows. Every length is in arena units.
 *
 * @ideas third-person camera; behind the boat; racing camera; flight over a canyon; world that turns with the road
 * @example { follows: 'boat', distance: 20, pitch: 45, with: 'raft', ahead: 3 }
 */
export type ChaseOptions = Readonly<{
    /** The kind to follow. When there is none left, it stays where it was. */
    follows: string;
    /** How far away the camera is. */
    distance: number;
    /** How steeply it looks down, in degrees: 90 is straight down. Defaults to 45. */
    pitch?: number;
    /** Looks this far ahead of what it follows. Defaults to 0. */
    ahead?: number;
    /** A second kind to keep in the picture. The camera leans towards it and backs off, up to a point. */
    with?: string;
    /** How high the picture reaches from its middle, in degrees. Defaults to 25. */
    wide?: number;
}>;

/**
 * Where the camera is, in arena units, with `z` for the height.
 *
 * @plain
 */
export type ChaseView = Readonly<{
    /** The camera's own place. */
    eye: Readonly<{
        /** Across the arena. */
        x: number;
        /** Down the arena. */
        y: number;
        /** Above the ground. */
        z: number;
    }>;
    /** The place on the ground that it looks at. */
    to: Point;
    /** Which way is up the screen, as an angle in the arena. */
    way: number;
    /** Whether it is still on its way, so drawing should go on. */
    moving: boolean;
}>;

/**
 * What draws a game in 3D, as `createScene3D` makes it. It is described here, away from
 * ThreeJS, so that a flat game needs no types from there.
 *
 * @plain
 */
export type Scene3D = Readonly<{
    /** Goes to the start of a run. Only other rules need another world. */
    load: (spec: GameSpec) => void;
    /** Fits the picture to its place on the page, in CSS pixels. */
    resize: (width: number, height: number) => void;
    /** Sets off the bursts that a tick calls for. */
    ticked: (before: GameSnapshot, after: GameSnapshot) => void;
    /** Draws one frame, and the words and arrows that go over it on `g`. Returns whether something still moves by itself. */
    draw: (
        frame: Frame,
        g: CanvasRenderingContext2D,
        playing: boolean,
    ) => boolean;
    /** Turns a stick into a way in the arena, so that up is always up the screen. */
    steer: (stick: Point) => Point;
    /** The corners of the ground that the screen shows, for a map. Nothing farther than `most` arena units. */
    shows: (most: number) => Point[];
}>;

/** How fast it catches up with a place, a turn and a height, each second. */
const MOVES = 4;
const TURNS = 1.5;
const LIFTS = 2.5;
/** How far away the second kind can pull it. */
const LEANS = 12;
/** It never looks down more steeply than this, or nothing says which way is up. */
const STEEPEST = (78 * Math.PI) / 180;
/** Room between the line of sight and the land under it. */
const CLEAR = 0.5;

/** The short way round from one angle to another. */
const turnTo = (from: number, to: number) =>
    Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * A camera that follows from behind and above. `way` says which way the world goes at a
 * place, such as down a canyon, and the camera turns to look along it. `height` is how
 * high the land is, and the camera rises when land would hide what it follows.
 * It only looks, so it can't change the rules.
 */
export function createChase(
    { distance, pitch = 45, ahead = 0 }: ChaseOptions,
    way: (at: Point) => number = () => -Math.PI / 2,
    height: (at: Point) => number = () => 0,
) {
    const usual = (pitch * Math.PI) / 180;
    let last: { x: number; y: number; way: number; far: number; down: number } =
        { x: 0, y: 0, way: way({ x: 0, y: 0 }), far: distance, down: usual };
    let fresh = true;

    /** How steeply it has to look down to see `target` over the land behind it. */
    function needed(target: Point, heading: number, far: number) {
        let down = usual;
        const [x, y] = [Math.cos(heading), Math.sin(heading)];
        for (let back = 1; back < far * Math.cos(down); back += 0.75) {
            const land = height({
                x: target.x - x * back,
                y: target.y - y * back,
            });
            if (land > 0) down = Math.max(down, Math.atan2(land + CLEAR, back));
        }
        return Math.min(STEEPEST, down);
    }

    function view(moving: boolean): ChaseView {
        const { x, y, far, down } = last;
        const flat = far * Math.cos(down);
        const [dx, dy] = [Math.cos(last.way), Math.sin(last.way)];
        return {
            eye: {
                x: x - dx * flat,
                y: y - dy * flat,
                z: far * Math.sin(down),
            },
            to: { x: x + dx * ahead, y: y + dy * ahead },
            way: last.way,
            moving,
        };
    }

    return {
        /** Goes to a new place at once, for a new level. */
        reset() {
            fresh = true;
        },
        /** Follows `target` for this many seconds, with `other` in the picture if it can be. */
        move(seconds: number, target?: Point, other?: Point): ChaseView {
            if (!target) return view(false);
            const apart = other
                ? Math.hypot(other.x - target.x, other.y - target.y)
                : 0;
            const lean = other ? Math.min(1, LEANS / Math.max(apart, 0.01)) : 0;
            const goal = {
                x: target.x + ((other?.x ?? 0) - target.x) * lean * 0.35,
                y: target.y + ((other?.y ?? 0) - target.y) * lean * 0.35,
                far: distance + Math.min(apart, LEANS) * 0.45,
                way: way(target),
            };
            if (!other) [goal.x, goal.y] = [target.x, target.y];
            const part = (speed: number) =>
                fresh ? 1 : 1 - Math.exp(-speed * seconds);
            const turn = turnTo(last.way, goal.way);
            const next = {
                x: last.x + (goal.x - last.x) * part(MOVES),
                y: last.y + (goal.y - last.y) * part(MOVES),
                far: last.far + (goal.far - last.far) * part(LIFTS),
                way: last.way + turn * part(TURNS),
            };
            const down = needed(target, next.way, next.far);
            last = {
                ...next,
                down: last.down + (down - last.down) * part(LIFTS),
            };
            fresh = false;
            return view(
                Math.abs(goal.x - last.x) + Math.abs(goal.y - last.y) > 0.02 ||
                    Math.abs(turn) > 0.01,
            );
        },
        /**
         * Turns a stick, where up is `y` of -1, into a way in the arena, so that a
         * thumb that slides up always goes up the screen.
         */
        steer({ x, y }: Point): Point {
            const [dx, dy] = [Math.cos(last.way), Math.sin(last.way)];
            return { x: -dx * y - dy * x, y: -dy * y + dx * x };
        },
    };
}
