import { interpolate } from './interpolate.js';
import { createJoystick } from './joystick.js';
import { coreOf, gapTo } from './shape.js';
import {
    type GameSnapshot,
    type Order,
    createSimulation,
} from './simulation.js';
import type { GameSpec, Point } from './spec.js';
import { isControl, isTyping, touchLikeApp } from './touch.js';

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
    /** The run's state, when the spec declares `states`. */
    state?: GameSnapshot['state'];
    /** The time in ticks, with a fraction, for animations. */
    tick: number;
    /** Pixels per arena unit on the canvas. */
    unit: number;
    /** Real seconds since the frame before, for effects outside the rules. */
    seconds: number;
    /** The flick being pulled back now, for drawing its aim. */
    flick?: Readonly<{
        /** The ID of the entity it would send off. */
        target: number;
        /** Which way and how hard, at most 1 long. */
        aim: Point;
    }>;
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
 * What a tap on the game does.
 *
 * @ideas tap to drop food; tap to catch; tap a friend to help it; placing things
 * @example { command: 'net', reach: 1.5 }
 */
export type Tap = Readonly<{
    /** The command's `id`. */
    command: string;
    /** Arena units from the tap to the entity's edge, at most. */
    reach?: number;
    /**
     * Leaves the pointer where it was, so a tap doesn't move the player. The
     * space bar then taps too, in the middle of the screen.
     */
    holds?: true;
}>;

/**
 * What a page tells `play` about its game.
 * @plain
 */
export type PlayOptions = Readonly<{
    /** Its CSS sets the size on screen. `play` sets its pixels to match. */
    canvas: HTMLCanvasElement;
    /**
     * Where fingers steer and pull, if not only on the canvas, such as
     * `document.body`. A thumb can then rest under the game and not cover it.
     * Buttons in it still work, and a tap that gives an order must be on the canvas.
     */
    surface?: HTMLElement;
    /** How fast the rules run. Drawing runs at the display's own rate. */
    ticksPerSecond: number;
    /**
     * Steers the kind with `pointer` movement with the joystick that all games
     * share, by a thumb anywhere on the page or with the arrow keys and WASD.
     * `gradual` is slow for a small slide and faster and faster up to a full one, and `steady` always goes
     * at full speed. `play` draws it and lets go of it. Leave out `player`,
     * `surface` and `stick`.
     */
    joystick?: 'gradual' | 'steady';
    /**
     * Whether the joystick shows whoever plays now, once, that a thumb may slide anywhere.
     * Not for a bot. Defaults to yes.
     */
    teaches?: () => boolean;
    /** Turns the way that the `joystick` points, for a camera that turns. */
    turn?: (way: Point) => Point;
    /**
     * When this state begins, also with the run, the joystick lets go. A thumb or a key
     * that is still down then does nothing until it presses again, so nobody walks
     * off by accident after a miss.
     */
    regrips?: string;
    /**
     * How hard a key pushes the joystick in each of these states, from 0 to 1, where a thumb could be gentle and a key can't.
     * In a state that isn't listed, a key pushes all the way.
     *
     * @example { landing: 0.6 }
     */
    softKeys?: Readonly<Record<string, number>>;
    /**
     * The kind that arrow keys steer, in a game that follows the finger. Omit it
     * for pointer input only.
     */
    player?: string;
    /**
     * Turns a press, a pull back and a release into an order with an `aim`,
     * for a command that has a `launch`. The pull can start anywhere, and picks
     * the nearest entity that can take the order. Until the release it doesn't
     * steer. If nothing can take the order, the press steers as usual.
     */
    flick?: Readonly<{
        /** The command's `id`. */
        command: string;
        /** Arena units to pull back for full strength. */
        reach: number;
    }>;
    /**
     * What a tap does now, for a game with things to press or places to put
     * something. A tap gives `command` to the nearest entity that can take it,
     * no farther from the tap than `reach` if there is one. Unless the tap
     * `holds`, the pointer goes there in the same tick, so a kind with fast `pointer` movement can take
     * an order that drops something at the tap. Return nothing to only steer.
     */
    tap?: () => Tap | undefined;
    /** Runs after a tap gave an order. */
    tapped?: (order: Order) => void;
    /**
     * Chooses where to go in place of the person, for demos and tests. When it
     * returns undefined, the person steers.
     */
    bot?: (snapshot: GameSnapshot) => Point | undefined;
    /**
     * Steers with a thumb stick, such as the `read` of `createStick`, in place
     * of going to the finger. It says which way and how hard, at most 1 long.
     * With it, leave out `player`, because the stick reads the arrow keys. It
     * rests while a flick is pulled.
     */
    stick?: () => Point | undefined;
    /**
     * The part of the arena that the canvas shows, for one larger than the
     * screen, such as what `createView` returns with its `width` and `height`.
     * `unit` is then for the window's width.
     */
    view?: Readonly<{
        width: number;
        height: number;
        /** Where in the arena a place on the window is, both from 0 to 1. */
        place: (across: number, down: number) => Point;
    }>;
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
/**
 * A game that fills a phone would draw more dots than a slow one can manage in
 * time. This many still look sharp there.
 */
const MOST_PIXELS = 750_000;
/** Dots for each CSS pixel, at least, on a large screen that has as many. */
const LEAST_SHARP = 1.5;
/** How far ahead of the player the arrow keys point. */
const REACH = 1000;
/** A pull shorter than this part of a full one is let go without a flick. */
const LEAST_PULL = 0.1;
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
    const { canvas, player, bot, flick } = options;
    const tickMs = 1000 / options.ticksPerSecond;
    let loaded = first;
    let arena = first.arena;
    let sim = createSimulation(first);
    let current = sim.snapshot();
    let previous = current;
    let phase: Phase = 'ready';
    let target: Point | undefined;
    /** Whether the stick has steered in this run, so that letting go stops. */
    let sticks = false;
    let pull: { target: number; from: Point; aim: Point } | undefined;
    /** The finger that pulls. */
    let puller: number | undefined;
    /** Taps that wait for their tick. Each has one of its own. */
    let taps: { order: Order; at?: Point }[] = [];
    /** A finger that only tapped, so it doesn't steer. */
    let tapper: number | undefined;
    let sinceTick = 0;
    let lastFrame = 0;
    let request = 0;
    let unit = 0;
    let backdrop: Backdrop | undefined;
    let box = canvas.getBoundingClientRect();
    const held = new Set<string>();
    const listeners = new Set<() => void>();
    const joystick =
        options.joystick &&
        createJoystick({
            steady: options.joystick === 'steady',
            playing: () => phase === 'playing',
            teaches: options.teaches,
            keys: () => options.softKeys?.[current.state ?? ''] ?? 1,
        });
    const { turn } = options;
    const stick = joystick
        ? () => {
              const way = joystick.read();
              return way && turn ? turn(way) : way;
          }
        : options.stick;

    /** Tells whoever subscribed, after the page itself has caught up. */
    function announce() {
        for (const listener of [...listeners]) listener();
    }

    function enter(next: Phase) {
        phase = next;
        if (next === 'over') {
            pull = undefined;
            taps = [];
        }
        // A thumb that stays down from one level to the next goes on steering.
        if (next === 'paused' && joystick) joystick.release();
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

    /** What the stick tells the rules. Nothing, until it is first used. */
    function lean(way: Point | undefined) {
        if (way) sticks = true;
        if (!sticks) return undefined;
        return { way: (!pull && way) || { x: 0, y: 0 } };
    }

    /** Lets go of the joystick if the state that has begun asks for it. */
    function regrip() {
        if (options.regrips !== undefined && current.state === options.regrips)
            joystick?.regrip();
    }

    function tick() {
        previous = current;
        const tap = taps.shift();
        if (tap) sim.order(tap.order);
        current = sim.step(
            bot?.(current) ?? (stick ? lean(stick()) : tap?.at ?? target),
        );
        // Where the finger went after the tap still counts, a tick later.
        if (!tap?.at) target = undefined;
        if (previous.state !== current.state) regrip();
        options.ticked?.(previous, current);
        behind((layer) => layer.ticked(previous, current));
        if (current.status !== 'running') enter('over');
        else announce();
    }

    function draw(seconds: number) {
        const progress = phase === 'over' ? 1 : sinceTick / tickMs;
        const part = Math.min(1, progress);
        const shown: Frame = {
            entities: interpolate(
                previous,
                current,
                progress,
                arena.loops === undefined ? undefined : arena,
            ),
            ...(current.state !== undefined && { state: current.state }),
            tick: previous.tick + (current.tick - previous.tick) * part,
            unit,
            seconds,
            ...(pull && { flick: { target: pull.target, aim: pull.aim } }),
        };
        const moving = behind((layer) =>
            layer.draw(shown, phase === 'playing'),
        );
        // A pull for a flick isn't the joystick's.
        if (joystick) joystick.draw(pull !== undefined);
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
        sticks = false;
        pull = undefined;
        taps = [];
        sinceTick = 0;
        behind((layer) => layer.load(loaded, canvas, wake));
        if (spec) fit(); // Draws, so the new run has to be in place.
        enter('ready');
    }

    /** Starts the run that is loaded, or a fresh one if that has been played. */
    function start(spec?: GameSpec) {
        if (spec || current.tick > 0) load(spec);
        regrip();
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

    /** How many arena units across the canvas was last fitted to. */
    let fitted = 0;

    /** Matches the canvas to its size on screen, when that, the view's shape or the arena changed. */
    function fit() {
        box = canvas.getBoundingClientRect();
        const shown = options.view ?? arena;
        const across = canvas.clientWidth;
        const area = (across * across * shown.height) / shown.width;
        const affordable = Math.max(LEAST_SHARP, Math.sqrt(MOST_PIXELS / area));
        const ratio = Math.min(devicePixelRatio || 1, 2, affordable);
        const width = Math.round(across * ratio);
        const same = width === canvas.width && shown.width === fitted;
        if (!width || (unit > 0 && same)) return;
        fitted = shown.width;
        unit = width / shown.width;
        canvas.width = width;
        canvas.height = Math.round(shown.height * unit);
        options.resize?.(unit);
        if (draw(0)) wake();
    }

    /** Where in the arena a pointer is. */
    function place(event: PointerEvent): Point {
        const across = (event.clientX - box.left) / box.width;
        const down = (event.clientY - box.top) / box.height;
        return (
            options.view?.place(across, down) ?? {
                x: across * arena.width,
                y: down * arena.height,
            }
        );
    }

    /** What a pull that starts at `from` would send off, if anything. */
    function grab({ x, y }: Point) {
        if (!flick || phase !== 'playing') return undefined;
        const away = ({ at }: { at: Point }) =>
            (at.x - x) ** 2 + (at.y - y) ** 2;
        const { command } = flick;
        return current.entities
            .filter(({ id }) =>
                sim.can({ command, target: id, aim: { x: 1, y: 0 } }),
            )
            .sort((one, two) => away(one) - away(two))[0];
    }

    /** Gives the order that a tap stands for now, if something can take it. */
    function press(at: Point): Tap | undefined {
        const tap = phase === 'playing' ? options.tap?.() : undefined;
        if (!tap) return undefined;
        const { command, reach = Number.POSITIVE_INFINITY, holds } = tap;
        let nearest: number | undefined;
        let least = Number.POSITIVE_INFINITY;
        for (const { id, at: its, radius, box } of current.entities) {
            const x = its.x - at.x;
            const y = its.y - at.y;
            const core = coreOf(box, radius);
            const away = core
                ? gapTo({ x, y }, core).gap - radius
                : Math.sqrt(x * x + y * y) - radius;
            if (away > reach || away >= least) continue;
            if (!sim.can({ command, target: id })) continue;
            nearest = id;
            least = away;
        }
        if (nearest === undefined) return undefined;
        const order = { command, target: nearest };
        taps.push({ order, ...(!holds && { at }) });
        options.tapped?.(order);
        return tap;
    }

    /** Aims away from the pull, as a slingshot does. */
    function stretch(event: PointerEvent) {
        if (!pull || !flick) return;
        const { x, y } = place(event);
        const back = { x: pull.from.x - x, y: pull.from.y - y };
        const long = Math.max(
            flick.reach,
            Math.sqrt(back.x * back.x + back.y * back.y),
        );
        pull.aim = { x: back.x / long, y: back.y / long };
    }

    function letGo() {
        const { target: id, aim } = pull ?? {};
        pull = undefined;
        if (!flick || id === undefined || !aim || phase !== 'playing') return;
        if (aim.x * aim.x + aim.y * aim.y < LEAST_PULL * LEAST_PULL) return;
        sim.order({ command: flick.command, target: id, aim });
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

    touchLikeApp(canvas);
    // A joystick listens to the whole page by itself.
    const surface = (!joystick && options.surface) || canvas;
    /** Whether a finger that lands there is for the game. */
    const plays = ({ target: on }: Event) =>
        surface === canvas ||
        on === canvas ||
        (phase === 'playing' && on instanceof Element && !isControl(on));
    if (surface !== canvas)
        surface.addEventListener(
            'touchstart',
            // Safari starts selecting on a held touch unless it is claimed.
            (event) => plays(event) && event.preventDefault(),
            { passive: false },
        );
    surface.addEventListener('pointerdown', (event) => {
        if (!plays(event)) return;
        const onGame = surface === canvas || event.target === canvas;
        // A second finger must not start or shift the pull.
        if (pull && event.pointerId !== puller) return;
        pull = undefined;
        canvas.setPointerCapture(event.pointerId);
        box = canvas.getBoundingClientRect();
        const from = place(event);
        const held = event.button ? undefined : grab(from);
        if (held) {
            pull = { target: held.id, from, aim: { x: 0, y: 0 } };
            puller = event.pointerId;
            return;
        }
        const tap = event.button || !onGame ? undefined : press(from);
        if (tap?.holds) tapper = event.pointerId;
        else if (!tap) target = from;
    });
    surface.addEventListener('pointermove', (event) => {
        if (!plays(event)) return;
        if (tapper !== undefined && event.pointerId === tapper) return;
        if (pull) {
            if (event.pointerId === puller) stretch(event);
        } else if (
            event.buttons > 0 ||
            // Beside the game, a mouse may only be on its way to a button.
            (event.pointerType === 'mouse' &&
                (surface === canvas || event.target === canvas))
        )
            target = place(event);
    });
    surface.addEventListener('pointerup', (event) => {
        if (event.pointerId === tapper) tapper = undefined;
        if (!pull || event.pointerId !== puller) return;
        stretch(event);
        letGo();
    });
    // The second one also comes when the release itself went missing.
    for (const lost of ['pointercancel', 'lostpointercapture'] as const)
        canvas.addEventListener(lost, (event) => {
            if (event.pointerId === puller) pull = undefined;
            if (event.pointerId === tapper) tapper = undefined;
        });
    const measure = () => {
        box = canvas.getBoundingClientRect();
    };
    surface.addEventListener('pointerenter', measure);
    addEventListener('scroll', measure, { passive: true });
    addEventListener('keydown', (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (player && ARROWS[event.key] && phase === 'playing') {
            event.preventDefault();
            held.add(event.key);
            steer();
        }
        if (
            event.key === ' ' &&
            phase === 'playing' &&
            options.tap?.()?.holds
        ) {
            // Or the button that was pressed last would be pressed again.
            event.preventDefault();
            if (!event.repeat)
                press(
                    options.view?.place(0.5, 0.5) ?? {
                        x: arena.width / 2,
                        y: arena.height / 2,
                    },
                );
        }
        if (
            !event.repeat &&
            !event.defaultPrevented &&
            !isTyping(event.target) &&
            event.key.toLowerCase() === 'p'
        ) {
            // Or the page's screen, which hears it too, would go on at once.
            event.preventDefault();
            togglePause();
        }
    });
    addEventListener('keyup', (event) => {
        if (event.key === ' ' && phase === 'playing' && options.tap?.()?.holds)
            event.preventDefault();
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
