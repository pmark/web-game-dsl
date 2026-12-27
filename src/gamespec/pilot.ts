/** Flying with one thumb: a stick that appears where a finger lands, and a pilot that keeps its speed. */
import type { GameSnapshot, Order } from './simulation.js';
import type { Point } from './spec.js';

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
 * Shares the screen and the keys between two sticks. The first finger down moves
 * and the next one aims, and each keeps its part until it lifts. WASD moves and
 * the arrow keys aim.
 *
 * @plain
 */
export type StickOptions = Readonly<{
    /** Which of the two sticks this is: `moves` takes the first finger and WASD, and `aims` the next finger and the arrow keys. Leave it out for a stick of its own. */
    part?: 'moves' | 'aims';
    /** For the one that `aims`: the one that `moves`. Make that one first. */
    beside?: Readonly<{
        /** Whether a finger is on it, by its `pointerId`. */
        holds: (finger: number) => boolean;
    }>;
}>;

/**
 * A stick for a thumb. It appears wherever a finger lands on `area`, and
 * follows a finger that slides too far, so that turning back is quick. The
 * arrow keys and WASD work too. Two of them share the screen with `part`.
 *
 * @ideas floating joystick; one-thumb flying; twin of arrow keys; twin-stick shooter; walk with one thumb and aim with the other
 */
export function createStick(
    area: HTMLElement,
    { part, beside }: StickOptions = {},
) {
    let finger: { id: number; from: Point; to: Point } | undefined;
    const keys = new Set<string>();
    const mine = (key: string) =>
        Object.hasOwn(KEYS, key) &&
        (!part || key.startsWith('arrow') === (part === 'aims'));
    const place = (event: PointerEvent): Point => {
        const box = area.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    area.addEventListener('pointerdown', (event) => {
        if (event.button || beside?.holds(event.pointerId)) return;
        // One that shares the screen leaves the next finger, or the mouse of
        // someone who moves with the keys, to the other.
        if (part && (finger || (part === 'moves' && keys.size > 0))) return;
        // The newest thumb steers, so swapping hands leaves no gap.
        const from = place(event);
        finger = { id: event.pointerId, from, to: from };
    });
    area.addEventListener('pointermove', (event) => {
        if (event.pointerId !== finger?.id) return;
        const to = place(event);
        const x = to.x - finger.from.x;
        const y = to.y - finger.from.y;
        const extra = 1 - Math.min(1, SLIDE / Math.max(1, Math.hypot(x, y)));
        finger.from = {
            x: finger.from.x + x * extra,
            y: finger.from.y + y * extra,
        };
        finger.to = to;
    });
    for (const end of [
        'pointerup',
        'pointercancel',
        'lostpointercapture',
    ] as const)
        area.addEventListener(end, (event) => {
            if (event.pointerId === finger?.id) finger = undefined;
        });
    addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const key = event.key.toLowerCase();
        if (!mine(key)) return;
        if (key.startsWith('arrow')) event.preventDefault();
        keys.add(key);
    });
    addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
    const release = () => {
        keys.clear();
        finger = undefined;
    };
    addEventListener('blur', release);
    return {
        /** Where it points, at most 1 long, or nothing while nobody holds it. */
        read(): Point | undefined {
            // Someone who holds the mouse and then walks with the keys means the keys.
            if (finger && !(part === 'moves' && keys.size > 0)) {
                const { from, to } = finger;
                return {
                    x: (to.x - from.x) / SLIDE,
                    y: (to.y - from.y) / SLIDE,
                };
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
        /** Whether this finger is on it, by its `pointerId`. */
        holds: (id: number) => finger?.id === id,
        /** Lets go, such as when the game pauses. */
        release: () => release(),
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
            g.arc(from.x, from.y, SLIDE, 0, Math.PI * 2);
            g.stroke();
            g.beginPath();
            g.arc(to.x, to.y, 20, 0, Math.PI * 2);
            g.fill();
            g.restore();
        },
    };
}
