/** Flying with one thumb: a stick that appears where a finger lands, and a pilot that keeps its speed. */
import type { GameSnapshot, Order } from './simulation.js';
import type { Point } from './spec.js';
import { isTyping } from './touch.js';

/**
 * How something flies. The rules need a command with a `launch` that `adds`, or
 * that doesn't when it `turns` or keeps to `lanes`.
 *
 * @ideas maze runner; swipe to turn; grid movement; snake; dragon; car that never stops; helicopter; spaceship with inertia; drone; hovercraft
 * @example { kind: 'ship', command: 'fly', top: 0.4, thrust: 0.02, gravity: 0.006 }
 */
export type PilotOptions = Readonly<{
    /** The kind to fly. */
    kind: string;
    /** The command that pushes it. */
    command: string;
    /** The fastest it goes, in arena units per tick. */
    top: number;
    /** The `speed` of the command's `launch`. A small one feels heavy. */
    thrust: number;
    /** How much its `gravity` pulls down, so that it can hover. */
    gravity?: number;
    /**
     * Makes it never stop, as a snake does. It turns to where the stick last
     * pointed, by at most this many radians each tick, and goes on that way when
     * the thumb lifts. Set `top` and `thrust` to the same speed, and leave `adds`
     * out of the `launch`.
     */
    turns?: number;
    /**
     * Keeps it in the lanes of a maze. It never stops before a wall, and a
     * swipe waits for the next opening that way. Set `top` and `thrust` to the
     * same speed, leave `adds` out of the `launch`, and give the kind a
     * `friction` of at least that speed, so it stands still at a wall. Not with
     * `turns`.
     */
    lanes?: Readonly<{
        /** Arena units from one lane to the next, as `cell` in a map. */
        cell: number;
        /** The kind that walls are made of, one in a cell. They stand still. */
        walls: string;
    }>;
}>;

/** A stick held closer to its middle than this doesn't turn anything. */
const SLACK = 0.25;

/**
 * Turns a stick into orders. The stick says how fast to go, and the pilot
 * pushes as hard as it can to get there, so the thing still drifts and swings.
 * A stick held in the middle hovers. With no stick the engine is off, and it falls.
 */
export function createPilot({
    kind,
    command,
    top,
    thrust,
    gravity = 0,
    turns,
    lanes,
}: PilotOptions) {
    const still = { x: 0, y: 0 };
    const up = { x: 0, y: -1 };
    let was: Point | undefined;
    let push: Point = still;
    /** What it was ordered the time before, which is how it moved since. */
    let before: Point = still;
    /** Where one that `turns` should go, as an angle. */
    let wanted: number | undefined;

    /** Whether an edge or a wall is in the way of where it still goes. */
    const stopped = (went: number, meant: number, next: number) =>
        Math.abs(meant) > 0.3 && went / meant < top / 2 && next * meant > 0;

    /** Which way one that `turns` goes next. It turns by at most `most`. */
    function turned(speed: Point, stick: Point | undefined, most: number) {
        let { x, y } = push === still ? up : push;
        const back = {
            x: stopped(speed.x, before.x, x),
            y: stopped(speed.y, before.y, y),
        };
        if (back.x) x = -x;
        if (back.y) y = -y;
        const heading = Math.atan2(y, x);
        if (stick && Math.hypot(stick.x, stick.y) > SLACK)
            wanted = Math.atan2(stick.y, stick.x);
        else if (back.x || back.y) wanted = heading;
        const left = (wanted ?? heading) - heading;
        // The short way round.
        const turn = Math.atan2(Math.sin(left), Math.cos(left));
        const way = heading + Math.max(-most, Math.min(most, turn));
        return { x: Math.cos(way), y: Math.sin(way) };
    }

    /** The cells with a wall, as `column,row`. */
    let walls: Set<string> | undefined;
    /** The way it was last told to go, and the way it goes, one long along one axis. */
    let asked: Point | undefined;
    let going: Point = still;

    /** The next push of one that keeps to lanes, or nothing to stand still. */
    function along(
        { cell, walls: wall }: NonNullable<PilotOptions['lanes']>,
        entities: GameSnapshot['entities'],
        at: Point,
        stick: Point | undefined,
    ): Point {
        const place = (value: number) => Math.floor(value / cell);
        walls ??= new Set(
            entities
                .filter((entity) => entity.kind === wall)
                .map((entity) => `${place(entity.at.x)},${place(entity.at.y)}`),
        );
        if (stick && Math.hypot(stick.x, stick.y) > SLACK)
            asked =
                Math.abs(stick.x) > Math.abs(stick.y)
                    ? { x: Math.sign(stick.x), y: 0 }
                    : { x: 0, y: Math.sign(stick.y) };
        // The last push only moves it in the coming tick, so this one starts there.
        const x = at.x + push.x * top;
        const y = at.y + push.y * top;
        const column = place(x);
        const row = place(y);
        const open = (way: Point) =>
            !walls?.has(`${column + way.x},${row + way.y}`);
        if (asked && asked.x === -going.x && asked.y === -going.y)
            going = asked;
        // How far it still is to the middle of its cell, along its way and beside it.
        const gap = {
            x: (column + 0.5) * cell - x,
            y: (row + 0.5) * cell - y,
        };
        const ahead = gap.x * going.x + gap.y * going.y;
        if (Math.hypot(gap.x, gap.y) < 0.001) {
            if (asked && open(asked)) going = asked;
            else if (!open(going)) going = still;
        } else if (
            ahead > 0 ||
            Math.abs(gap.x * going.y + gap.y * going.x) > 0.001 ||
            going === still
        ) {
            // To the middle, where it can turn. Also back to it after a knock.
            const far = Math.max(top, Math.hypot(gap.x, gap.y));
            return { x: gap.x / far, y: gap.y / far };
        }
        return going;
    }

    function reset() {
        walls = asked = undefined;
        going = still;
        was = undefined;
        push = before = still;
        wanted = undefined;
    }

    return {
        /** Call once before every tick. */
        steer(
            { entities }: Pick<GameSnapshot, 'entities'>,
            stick: Point | undefined,
            order: (order: Order) => void,
        ) {
            const flown = entities.find((entity) => entity.kind === kind);
            if (!flown) return reset();
            const { at } = flown;
            const speed = was
                ? { x: at.x - was.x, y: at.y - was.y }
                : { x: 0, y: 0 };
            was = at;
            if (turns !== undefined) {
                const next = turned(speed, stick, turns);
                before = push;
                push = next;
                return order({ command, target: flown.id, aim: push });
            }
            if (lanes) {
                push = along(lanes, entities, at, stick);
                if (push.x || push.y)
                    order({ command, target: flown.id, aim: push });
                return;
            }
            push = still;
            if (!stick) return;
            const x = (stick.x * top - speed.x) / thrust;
            const y = (stick.y * top - speed.y - gravity) / thrust;
            const long = Math.max(1, Math.sqrt(x * x + y * y));
            push = { x: x / long, y: y / long };
            order({ command, target: flown.id, aim: push });
        },
        /** Which way it pushes now and how hard, at most 1 long. */
        push: () => push,
        /** Forgets the last run. */
        reset: () => reset(),
    };
}

/** How far a finger slides for full speed, in CSS pixels. */
const SLIDE = 52;
/**
 * How every stick that sets a speed turns a push into one: the push, from 0 to 1, to
 * this power. Half a push is a third of full speed, so a small one is slow and careful.
 */
export const CURVE = 1.6 satisfies number;
/** How far a second finger slides before it has the stick. A tap slides less. */
const TAKES_OVER = 10;
const KEYS: Readonly<Record<string, Point>> = {
    arrowleft: { x: -1, y: 0 },
    a: { x: -1, y: 0 },
    arrowright: { x: 1, y: 0 },
    d: { x: 1, y: 0 },
    arrowup: { x: 0, y: -1 },
    w: { x: 0, y: -1 },
    arrowdown: { x: 0, y: 1 },
    s: { x: 0, y: 1 },
};

/**
 * What a stick listens to, for a page that shares its screen between several.
 *
 * @plain
 */
export type StickOptions = Readonly<{
    /** How far a finger slides for full speed, in CSS pixels. A longer slide is steadier for big thumbs. Defaults to 52. */
    slide?: number;
    /** Which keys it reads: `wasd` for W, A, S and D, or `arrows` for the arrow keys. Defaults to both. */
    keys?: 'wasd' | 'arrows';
    /** The part of a full slide, from 0 to 1, that a thumb can move before it counts. Defaults to 0. */
    slack?: number;
    /**
     * How a slide becomes strength: its part of a full one, to this power. With 1, half a
     * slide is half the strength. With `CURVE`, as the joystick has, a small slide is slow and the speed
     * then rises faster and faster. Defaults to 1, for a stick that only points.
     */
    curve?: number;
    /** Always points at full strength, however far the finger slides. */
    steady?: boolean;
    /** Whether to take a finger that lands. Without it, the stick takes every one. */
    takes?: (event: PointerEvent) => boolean;
    /** Whether the game is on, so that the arrow keys are its own and scroll no menu. Without it, they always are. */
    playing?: () => boolean;
}>;

/**
 * A stick for a thumb. It appears wherever a finger lands on `area`, and
 * follows a finger that slides too far, so that turning back is quick. The
 * arrow keys and WASD work too.
 *
 * @ideas floating joystick; one-thumb flying; twin of arrow keys
 */
export function createStick(
    area: HTMLElement,
    {
        slide = SLIDE,
        keys: reads,
        slack = 0,
        curve = 1,
        steady,
        takes,
        playing,
    }: StickOptions = {},
) {
    type Finger = { id: number; from: Point; to: Point };
    /** The one that steers. */
    let finger: Finger | undefined;
    /** Every one that is down, the newest last. */
    let down: Finger[] = [];
    const keys = new Set<string>();
    /** Keys that have to come up before they count again. */
    const stale = new Set<string>();
    const mine = (key: string) =>
        Object.hasOwn(KEYS, key) &&
        (!reads || key.startsWith('arrow') === (reads === 'arrows'));
    const place = (event: PointerEvent): Point => {
        const box = area.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    area.addEventListener('pointerdown', (event) => {
        if (event.button || (takes && !takes(event))) return;
        if (event.pointerType === 'touch' && event.isPrimary) {
            // It is the first finger down, so forget any whose end was missed.
            finger = undefined;
            down = [];
        }
        const from = place(event);
        const landed = { id: event.pointerId, from, to: from };
        down = [...down.filter(({ id }) => id !== landed.id), landed];
        // One that only taps something leaves the first thumb steering.
        if (!finger || finger.id === landed.id) finger = landed;
    });
    area.addEventListener('pointermove', (event) => {
        const moved = down.find(({ id }) => id === event.pointerId);
        if (!moved) return;
        const { from } = moved;
        const to = place(event);
        const x = to.x - from.x;
        const y = to.y - from.y;
        const long = Math.hypot(x, y);
        const extra = 1 - Math.min(1, slide / Math.max(1, long));
        moved.from = { x: from.x + x * extra, y: from.y + y * extra };
        moved.to = to;
        // The newest thumb that slides steers, so swapping hands leaves no gap.
        if (long > TAKES_OVER && down[down.length - 1] === moved)
            finger = moved;
    });
    for (const end of [
        'pointerup',
        'pointercancel',
        'lostpointercapture',
    ] as const)
        area.addEventListener(end, (event) => {
            down = down.filter(({ id }) => id !== event.pointerId);
            if (event.pointerId === finger?.id) finger = down[down.length - 1];
        });
    addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        // Letters that are typed into a field don't steer.
        if (isTyping(event.target)) return;
        const key = event.key.toLowerCase();
        if (!mine(key)) return;
        if (key.startsWith('arrow') && (playing?.() ?? true))
            event.preventDefault();
        // A key that is held repeats itself.
        if (event.repeat && stale.has(key)) return;
        stale.delete(key);
        keys.add(key);
    });
    addEventListener('keyup', (event) => {
        const key = event.key.toLowerCase();
        keys.delete(key);
        stale.delete(key);
    });
    const release = () => {
        keys.clear();
        finger = undefined;
        down = [];
    };
    addEventListener('blur', release);
    return {
        /** Where it points, at most 1 long, or nothing while nobody holds it. */
        read(): Point | undefined {
            // With a hand on WASD, a mouse pressed earlier doesn't hold it back.
            if (finger && !(reads === 'wasd' && keys.size > 0)) {
                const { from, to } = finger;
                const x = (to.x - from.x) / slide;
                const y = (to.y - from.y) / slide;
                const long = Math.hypot(x, y);
                if (long < slack || long === 0) return { x: 0, y: 0 };
                // From nothing where it starts to count, so that it never jumps.
                const part = Math.min(1, (long - slack) / (1 - slack));
                const hard = steady ? 1 : part ** curve;
                return { x: (x / long) * hard, y: (y / long) * hard };
            }
            if (keys.size === 0) return undefined;
            let x = 0;
            let y = 0;
            for (const key of keys) {
                x += KEYS[key].x;
                y += KEYS[key].y;
            }
            const long = Math.max(1, Math.hypot(x, y));
            return { x: x / long, y: y / long };
        },
        /** The finger on it, from where it slides and where it is, in CSS pixels on `area`. */
        finger: () => finger,
        /** Whether one of its keys is down. */
        typing: () => keys.size > 0,
        /** Lets go, such as when the game pauses. */
        release: () => release(),
        /** Lets go, and ignores whoever still holds it until they press again. */
        regrip() {
            for (const key of keys) stale.add(key);
            release();
        },
        /** Draws it under the finger. `ratio` is canvas pixels for a CSS pixel. */
        draw(g: CanvasRenderingContext2D, ratio: number) {
            if (!finger) return;
            const { from, to } = finger;
            g.save();
            g.setTransform(ratio, 0, 0, ratio, 0, 0);
            g.lineWidth = 2;
            g.strokeStyle = '#ffffff40';
            g.fillStyle = '#ffffff30';
            g.beginPath();
            g.arc(from.x, from.y, slide, 0, Math.PI * 2);
            g.stroke();
            g.beginPath();
            g.arc(to.x, to.y, 20, 0, Math.PI * 2);
            g.fill();
            g.restore();
        },
    };
}

/**
 * Two sticks on one screen: one thumb moves and the other aims. The first
 * finger down moves, on whichever side, and the next one aims. Once both have
 * been down on different sides, each side keeps its part, so lifting both never
 * swaps them. WASD moves and the arrow keys aim. With a hand on WASD, the mouse aims.
 *
 * @ideas twin-stick shooter; walk with one thumb and aim with the other; big thumbs
 */
export function createSticks(
    area: HTMLElement,
    /** How far a thumb slides for full speed, in CSS pixels. Defaults to 52. */
    slide = SLIDE,
) {
    /** The side of the screen that moves, once both thumbs have shown it. */
    let side: 'left' | 'right' | undefined;
    const sideOf = (event: PointerEvent) => {
        const { left, width } = area.getBoundingClientRect();
        return event.clientX < left + width / 2 ? 'left' : 'right';
    };
    /** Whether a finger that lands should move, if it can. */
    const moving = (event: PointerEvent) =>
        !moves.typing() && (side === undefined || sideOf(event) === side);
    // Buttons beside the game stay buttons.
    const presses = ({ target }: PointerEvent) =>
        target instanceof Element && target.closest('button, a') !== null;
    let landed: 'left' | 'right' | undefined;
    /** The stick that moves. */
    const moves = createStick(area, {
        slide,
        curve: CURVE,
        keys: 'wasd',
        takes(event) {
            if (presses(event) || moves.finger()) return false;
            if (!moving(event) && !(aims.finger() && !moves.typing()))
                return false;
            landed = sideOf(event);
            return true;
        },
    });
    /** The stick that aims. */
    const aims = createStick(area, {
        slide,
        keys: 'arrows',
        takes(event) {
            if (presses(event) || aims.finger()) return false;
            // The other one has just taken it.
            if (moves.finger()?.id === event.pointerId) return false;
            if (moves.finger() && landed !== sideOf(event)) side ??= landed;
            return true;
        },
    });
    return {
        moves,
        aims,
        /** Lets go of both, such as when the game pauses. */
        release() {
            moves.release();
            aims.release();
        },
        /** Forgets which side moves, as for a new game. */
        forget() {
            side = undefined;
        },
    };
}
