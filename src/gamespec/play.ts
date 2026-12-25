import { interpolate } from './interpolate.js';
import {
    type GameSnapshot,
    type Order,
    createSimulation,
} from './simulation.js';
import type { GameSpec, Point } from './spec.js';

/**
 * Where a run is: `ready` before it starts, `playing`, `paused`, or `over`
 * once it is won or lost.
 */
export type Phase = 'ready' | 'playing' | 'paused' | 'over';

/**
 * What to draw in one display frame.
 * @plain
 */
export type Frame = Readonly<{
    /** Entities part-way between the last two ticks, removed ones first. */
    entities: GameSnapshot['entities'];
    /** The time in ticks, with a fraction, for animations. */
    tick: number;
    /** Pixels per arena unit on the canvas. */
    unit: number;
    /** Real seconds since the frame before, for effects outside the rules. */
    seconds: number;
}>;

/**
 * Something drawn behind the game, such as what `createBackdrop` makes.
 * @plain
 */
export type Backdrop = Readonly<{
    /**
     * Runs when a run loads, with the canvas that the game is drawn on.
     * `wake` asks for a frame, for a change while nothing is playing.
     */
    load: (spec: GameSpec, game: HTMLCanvasElement, wake: () => void) => void;
    /** Runs after each tick with the snapshots before and after it. */
    ticked: (before: GameSnapshot, after: GameSnapshot) => void;
    /** Draws one frame. Returns true to be called again when nothing is playing. */
    draw: (frame: Frame, playing: boolean) => boolean;
    /** Hides it for good, after an error in it. */
    hide: () => void;
}>;

/**
 * What a page tells `play` about its game.
 * @plain
 */
export type PlayOptions = Readonly<{
    /** Its CSS sets the size on screen. `play` sets its pixels to match. */
    canvas: HTMLCanvasElement;
    /** How fast the rules run. Drawing runs at the display's own rate. */
    ticksPerSecond: number;
    /** The kind that arrow keys steer. Omit it for pointer input only. */
    player?: string;
    /**
     * Chooses where to go in place of the person, for demos and tests. When it
     * returns undefined, the person steers.
     */
    bot?: (snapshot: GameSnapshot) => Point | undefined;
    /** Prepares pictures for a new size. Runs before the first draw. */
    resize?: (unit: number) => void;
    /**
     * Draws one frame. Return true to be called again when no rule is
     * running, such as while particles fade.
     */
    draw: (frame: Frame) => unknown;
    /**
     * Drawn before the game in every frame. It can be a promise, so that the
     * game starts without waiting for it, and nothing if the device can't.
     */
    backdrop?: Backdrop | Promise<Backdrop | undefined>;
    /** Runs after each tick with the snapshots before and after it. */
    ticked?: (before: GameSnapshot, after: GameSnapshot) => void;
    /** Runs when a run loads, starts, pauses, resumes or ends. */
    changed?: (phase: Phase) => void;
}>;

/** Longest gap to catch up on, so a hidden tab resumes instead of racing ahead. */
const MAX_GAP_MS = 250;
/** How far ahead of the player the arrow keys point. */
const REACH = 1000;
const ARROWS: Readonly<Record<string, Point>> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
};

/**
 * Runs a game on a page: fixed ticks, a drawing in every display frame,
 * pointer and arrow-key steering, pausing, and a canvas that fits the screen.
 * The page keeps its own pictures, text and buttons. P pauses, and so does
 * hiding the tab.
 */
export function play(first: GameSpec, options: PlayOptions) {
    const { canvas, player, bot } = options;
    const tickMs = 1000 / options.ticksPerSecond;
    let loaded = first;
    let arena = first.arena;
    let sim = createSimulation(first);
    let current = sim.snapshot();
    let previous = current;
    let phase: Phase = 'ready';
    let target: Point | undefined;
    let sinceTick = 0;
    let lastFrame = 0;
    let request = 0;
    let unit = 0;
    let backdrop: Backdrop | undefined;
    let box = canvas.getBoundingClientRect();
    const held = new Set<string>();
    const listeners = new Set<() => void>();

    /** Tells whoever subscribed, after the page itself has caught up. */
    function announce() {
        for (const listener of [...listeners]) listener();
    }

    function enter(next: Phase) {
        phase = next;
        options.changed?.(next);
        announce();
        wake();
    }

    /** The backdrop is decoration, so the game goes on without a broken one. */
    function behind<Result>(use: (layer: Backdrop) => Result) {
        if (!backdrop) return undefined;
        const layer = backdrop;
        try {
            return use(layer);
        } catch (error) {
            console.warn('No backdrop:', error);
            backdrop = undefined;
            try {
                layer.hide();
            } catch {
                // It is already out of use.
            }
            return undefined;
        }
    }

    function tick() {
        previous = current;
        current = sim.step(bot?.(current) ?? target);
        target = undefined;
        options.ticked?.(previous, current);
        behind((layer) => layer.ticked(previous, current));
        if (current.status !== 'running') enter('over');
        else announce();
    }

    function draw(seconds: number) {
        const progress = phase === 'over' ? 1 : sinceTick / tickMs;
        const part = Math.min(1, progress);
        const shown: Frame = {
            entities: interpolate(previous, current, progress),
            tick: previous.tick + (current.tick - previous.tick) * part,
            unit,
            seconds,
        };
        const moving = behind((layer) =>
            layer.draw(shown, phase === 'playing'),
        );
        return options.draw(shown) === true || moving === true;
    }

    function frame(now: number) {
        request = 0;
        const gap = Math.max(0, Math.min(now - lastFrame, MAX_GAP_MS));
        lastFrame = now;
        if (phase === 'playing') sinceTick += gap;
        while (phase === 'playing' && sinceTick >= tickMs) {
            sinceTick -= tickMs;
            tick();
        }
        const busy = unit > 0 && draw(gap / 1000);
        // Stop once nothing can move. `wake` starts the loop again.
        if ((phase === 'playing' || busy) && !request)
            request = requestAnimationFrame(frame);
    }

    /** Draws again, for a page that changed something while no rule is running. */
    function wake() {
        if (request) return;
        lastFrame = performance.now();
        request = requestAnimationFrame(frame);
    }

    /** Puts a new run on the page without starting it. Omit `spec` to replay. */
    function load(spec?: GameSpec) {
        if (spec) {
            const { width, height } = arena;
            sim = createSimulation(spec);
            loaded = spec;
            arena = spec.arena;
            if (arena.width !== width || arena.height !== height) unit = 0;
        }
        current = sim.reset();
        previous = current;
        target = undefined;
        sinceTick = 0;
        behind((layer) => layer.load(loaded, canvas, wake));
        if (spec) fit(); // Draws, so the new run has to be in place.
        enter('ready');
    }

    /** Starts the run that is loaded, or a fresh one if that has been played. */
    function start(spec?: GameSpec) {
        if (spec || current.tick > 0) load(spec);
        enter('playing');
    }

    /** Pauses, or resumes a paused run. */
    function togglePause() {
        if (phase === 'playing') enter('paused');
        else if (phase === 'paused') enter('playing');
    }

    /** Runs a single tick of a paused run. */
    function stepOnce() {
        if (phase !== 'paused') return;
        tick();
        sinceTick = tickMs; // Show the whole step.
        wake();
    }

    /** Matches the canvas to its size on screen, when that or the arena changed. */
    function fit() {
        box = canvas.getBoundingClientRect();
        const ratio = Math.min(devicePixelRatio || 1, 2);
        const width = Math.round(canvas.clientWidth * ratio);
        if (!width || (unit > 0 && width === canvas.width)) return;
        unit = width / arena.width;
        canvas.width = width;
        canvas.height = Math.round(arena.height * unit);
        options.resize?.(unit);
        if (draw(0)) wake();
    }

    function aim(event: PointerEvent) {
        target = {
            x: ((event.clientX - box.left) / box.width) * arena.width,
            y: ((event.clientY - box.top) / box.height) * arena.height,
        };
    }

    /** Points well ahead of the player, or at the player to stop. */
    function steer() {
        const from = current.entities.find(({ kind }) => kind === player);
        if (!from) return;
        let { x, y } = from.at;
        for (const key of held) {
            x += ARROWS[key].x * REACH;
            y += ARROWS[key].y * REACH;
        }
        target = { x, y };
    }

    canvas.addEventListener('pointerdown', (event) => {
        canvas.setPointerCapture(event.pointerId);
        box = canvas.getBoundingClientRect();
        aim(event);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (event.buttons > 0 || event.pointerType === 'mouse') aim(event);
    });
    const measure = () => {
        box = canvas.getBoundingClientRect();
    };
    canvas.addEventListener('pointerenter', measure);
    addEventListener('scroll', measure, { passive: true });
    addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (player && ARROWS[event.key] && phase === 'playing') {
            event.preventDefault();
            held.add(event.key);
            steer();
        }
        if (!event.repeat && event.key.toLowerCase() === 'p') togglePause();
    });
    addEventListener('keyup', (event) => {
        if (held.delete(event.key)) steer();
    });
    addEventListener('blur', () => {
        if (held.size === 0) return;
        held.clear();
        steer(); // Stops, because the keyup will go to another window.
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && phase === 'playing') togglePause();
    });
    Promise.resolve(options.backdrop)
        .then((ready) => {
            if (!ready) return;
            backdrop = ready;
            behind((layer) => {
                layer.load(loaded, canvas, wake);
                // The run may have moved on, or ended, while this was loading.
                layer.ticked(previous, current);
            });
            wake();
        })
        .catch((error) => console.warn('No backdrop:', error));
    // Its first call comes once the page has finished setting up.
    new ResizeObserver(fit).observe(canvas);

    return {
        load,
        start,
        togglePause,
        stepOnce,
        wake,
        /** Gives an order on the next tick. */
        order: (order: Order) => sim.order(order),
        /** Whether an order would work now, for showing its button. */
        can: (order: Order) => sim.can(order),
        /** The latest snapshot. */
        snapshot: (): GameSnapshot => current,
        /** Where the run is now. */
        phase: () => phase,
        /**
         * Calls `listener` after each tick and each change of phase, once
         * `ticked` and `changed` have run. Returns a function that stops it.
         */
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}

/** The running game that `play` returns. */
export type Game = ReturnType<typeof play>;
