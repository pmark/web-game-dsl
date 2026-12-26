/** Flying with one thumb: a stick that appears where a finger lands, and a pilot that keeps its speed. */
import type { GameSnapshot, Order } from './simulation.js';
import type { Point } from './spec.js';

/**
 * How something flies. The rules need a command with a `launch` that `adds`.
 *
 * @ideas helicopter; spaceship with inertia; drone; hovercraft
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
}>;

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
}: PilotOptions) {
    let was: Point | undefined;
    let push: Point = { x: 0, y: 0 };
    return {
        /** Call once before every tick. */
        steer(
            { entities }: Pick<GameSnapshot, 'entities'>,
            stick: Point | undefined,
            order: (order: Order) => void,
        ) {
            const flown = entities.find((entity) => entity.kind === kind);
            const at = flown?.at;
            const speed =
                at && was
                    ? { x: at.x - was.x, y: at.y - was.y }
                    : { x: 0, y: 0 };
            was = at;
            push = { x: 0, y: 0 };
            if (!flown || !stick) return;
            const x = (stick.x * top - speed.x) / thrust;
            const y = (stick.y * top - speed.y - gravity) / thrust;
            const long = Math.max(1, Math.sqrt(x * x + y * y));
            push = { x: x / long, y: y / long };
            order({ command, target: flown.id, aim: push });
        },
        /** Which way it pushes now and how hard, at most 1 long. */
        push: () => push,
        /** Forgets the last run. */
        reset() {
            was = undefined;
            push = { x: 0, y: 0 };
        },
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
 * A stick for a thumb. It appears wherever a finger lands on `area`, and
 * follows a finger that slides too far, so that turning back is quick. The
 * arrow keys and WASD work too.
 *
 * @ideas floating joystick; one-thumb flying; twin of arrow keys
 */
export function createStick(area: HTMLElement) {
    let finger: { id: number; from: Point; to: Point } | undefined;
    const keys = new Set<string>();
    const place = (event: PointerEvent): Point => {
        const box = area.getBoundingClientRect();
        return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    area.addEventListener('pointerdown', (event) => {
        if (event.button) return;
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
        if (!Object.hasOwn(KEYS, key)) return;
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
            if (finger) {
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
