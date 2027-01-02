/** Fits a game into the device's frame as an arcade cabinet. Nothing scrolls. */
import { BEZEL, type Cabinet, ROOM, SLIM, createCabinet } from './cabinet.js';
import { type Menu, type MenuAction, createMenu } from './menu.js';
import type { Phase } from './play.js';
import { followPlayer } from './players.js';
import { bestWindow, shadeSides, windowsOf } from './shapes.js';
import { isTyping, tapWithAnyFinger } from './touch.js';

/** Safari on an iPhone ignores `user-scalable`. There `touchLikeApp` stops a pinch. */
const VIEWPORT =
    'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
/** The least room for the score above the game. */
const BAR = 40;

const STYLE = `
html { height: 100%; overflow: hidden; }
[data-screen] { position: fixed; inset: 0; box-sizing: border-box; display: grid; width: 100%; height: 100dvh; max-width: none; margin: 0; overflow: hidden; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
[data-screen], [data-screen] :not([data-menu] *, input, textarea) { touch-action: none; }
[data-screen] > [data-part] { box-sizing: border-box; min-width: 0; margin: 0; }
[data-screen] > [data-part=stage] { position: relative; overflow: hidden; justify-self: center; }
[data-part=stage] > canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
[data-part=beside] { display: block; justify-self: center; pointer-events: none; }
:is([data-part=pause], [data-part=beside])[hidden] { display: none; }
/* What is under a menu would only be in the way of its buttons. */
[data-screen] > :is([data-part=tools], [data-part=pause])[inert] { visibility: hidden; }
[data-row] { display: flex; justify-content: space-between; align-items: center; gap: 4px 12px; }
[data-screen=beside] [data-row] { flex-direction: column; align-items: flex-start; }`;

/**
 * What `createScreen` puts on the screen, and what its Pause menu does.
 *
 * @plain
 */
export type ScreenOptions = Readonly<{
    /** The game's name, for the cabinet's lit sign. */
    title: string;
    /** The colors of this game's cabinet. */
    cabinet?: Cabinet;
    /** How many joysticks the panel has: 1 unless told otherwise, 0 for a game that is tapped, 2 for one that aims too. */
    sticks?: number;
    /** Holds the game's canvases, which fill it. Its size is set here. */
    stage: HTMLElement;
    /**
     * The width of the game divided by its height. If levels differ, give a function and call
     * `fit` when it changes. The function gets one that tells how large a shape would
     * be on this screen, for a game that can choose, as `bestWindow` does.
     */
    shape: number | ((fits: (shape: number) => ScreenFit) => number);
    /**
     * Scenery at both sides of a game that shows its whole arena, for a screen that is wider
     * than it. It fills what would be an empty band, and costs no frame, as it is painted once.
     */
    beside?: Beside;
    /**
     * What to read while playing, such as the score. It goes above the game, or beside
     * it. Children of an element marked `data-row` go in a row, and under each
     * other beside the game.
     */
    status?: HTMLElement;
    /** Buttons that are needed while playing. They become arcade push buttons on the control panel. */
    tools?: HTMLElement;
    /**
     * What the keys do, such as `On a keyboard, the arrow keys steer.` The Pause menu, and
     * one whose title is the game's, say it under their text on a device with a mouse.
     */
    keys?: string;
    /** Pauses the game, or goes on with it. */
    togglePause: () => void;
    /**
     * Ends the run and starts a new one. Do what Play again does: go back to the
     * first level with a score of 0, stop any timer that would start the next
     * level, and keep best scores and unlocks.
     */
    startOver: () => void;
    /** Adds a switch for the sound to the menus. */
    sounds?: Readonly<{
        /** Whether the sound is off. */
        muted: () => boolean;
        /** Turns the sound off or on. */
        mute: (off: boolean) => void;
    }>;
    /**
     * What else the Pause menu holds, such as how to play. It is read each time.
     * `false` is for a page that shows a Pause menu of its own, such as with React.
     */
    paused?: false | (() => Partial<Menu>);
}>;

/**
 * How far scenery reaches beside an arena, in arena units.
 *
 * @plain
 */
export type Sides = Readonly<{
    /** Its left end: less than 0, as the arena starts at 0. */
    left: number;
    /** Its right end: more than the arena's width. */
    right: number;
}>;

/**
 * Scenery that goes on at both sides of the arena. The arena keeps its place in the middle,
 * and its size, or nearly.
 *
 * @plain
 */
export type Beside = Readonly<{
    /** How wide the arena is, in arena units. */
    width: number;
    /** How tall the arena is, in arena units. */
    height: number;
    /**
     * Paints the scenery, with 0 at the arena's left edge and `unit` dots for each arena unit, from
     * `sides.left`, which is less than 0, to `sides.right`. The game covers what is between its edges.
     */
    scene: (g: CanvasRenderingContext2D, unit: number, sides: Sides) => void;
}>;

/**
 * Where the game goes on a screen.
 *
 * @plain
 */
export type ScreenFit = Readonly<{
    /** `above` when its score is above it, `beside` when its score is beside it. */
    layout: 'above' | 'beside';
    /** How wide the game is, in CSS pixels. */
    width: number;
    /** How tall the game is, in CSS pixels. */
    height: number;
}>;

/**
 * Where the game goes, and how large it is there. It goes between its score and
 * the control panel, or has them beside it if that makes the game larger.
 *
 * @plain
 */
export function fitScreen(
    /** The room inside the screen's safe edges, in CSS pixels. */
    room: Readonly<{ width: number; height: number }>,
    /** The width of the game divided by its height. */
    shape: number,
    /** The heights of what goes above and under the game, and the least width on each side of one with its score beside it. */
    taken: Readonly<{ above: number; under: number; side: number }>,
): ScreenFit {
    const { width, height } = room;
    const above = Math.min(width, (height - taken.above - taken.under) * shape);
    const beside = Math.min(width - 2 * taken.side, height * shape);
    const wide = Math.max(1, Math.floor(Math.max(above, beside)));
    return {
        layout: beside > above ? 'beside' : 'above',
        width: wide,
        height: Math.floor(wide / shape),
    };
}

/**
 * Makes a page feel like an app that is an arcade cabinet: a lit sign with the
 * game's name, the score and the game on a black screen, and a control panel
 * with a joystick and push buttons where the hands are. The game is as large as the
 * device allows, and nothing scrolls. A Pause button, Escape or P opens a menu with Resume,
 * Start over and the sound. All other words belong in menus, which show their
 * words on the screen and their buttons on the panel.
 *
 * The parts must be children of the page's `body`. Call `changed` when the
 * game's phase changes and `show` for
 * the menus before and after a run. The joystick leans by itself. It sets the page's
 * viewport tag, so that a phone never zooms and the game reaches past the notch.
 *
 * The scaffold does all of this already.
 *
 * @ideas full screen game; feel like a native app; no scrolling; fit the phone; safe area and notch; pause button; pause menu; restart button; start over; title screen; arcade cabinet
 */
export function createScreen(options: ScreenOptions) {
    const { stage, status, tools, sounds, beside, sticks = 1 } = options;
    const host = document.body;
    followPlayer();
    // In one place, so that no page can forget a part of it.
    let viewport = document.querySelector<HTMLMetaElement>(
        'meta[name=viewport]',
    );
    if (!viewport) {
        viewport = document.createElement('meta');
        viewport.name = 'viewport';
        document.head.append(viewport);
    }
    viewport.content = VIEWPORT;
    const style = document.createElement('style');
    style.textContent = STYLE;
    // First, so that a page's own rules win.
    document.head.prepend(style);

    const pause = document.createElement('button');
    pause.type = 'button';
    pause.textContent = 'Pause';
    pause.dataset.push = '';
    pause.dataset.small = '';
    pause.hidden = true;
    pause.addEventListener('click', () => {
        // Or the space bar, which some games use, would press it again.
        pause.blur();
        options.togglePause();
    });
    const sides = beside && document.createElement('canvas');
    if (sides) {
        sides.hidden = true;
        sides.setAttribute('aria-hidden', 'true');
        stage.before(sides);
    }
    for (const [name, part] of Object.entries({
        stage,
        status,
        tools,
        pause,
        beside: sides,
    }))
        if (part) part.dataset.part = name;
    host.append(pause);
    pause.dataset.key = 'Esc';
    pause.setAttribute('aria-keyshortcuts', 'Escape P');
    let phase: Phase = 'ready';
    /** Whether a menu of the page's own is open, such as one that Pause leads to. */
    let aside = false;
    addEventListener('keydown', (event) => {
        const { key, target, repeat } = event;
        if (event.ctrlKey || event.metaKey || event.altKey || repeat) return;
        // `play` may have paused for this key already.
        if (event.defaultPrevented) return;
        if (key !== 'Escape' && key.toLowerCase() !== 'p') return;
        if (phase !== 'playing' && phase !== 'paused') return;
        // Escape means back there, and never go on.
        if (key === 'Escape' && phase === 'paused' && aside) return;
        if (isTyping(target)) return;
        event.preventDefault();
        options.togglePause();
    });
    host.dataset.screen = 'above';
    const cabinet = createCabinet(host, options.title, {
        look: options.cabinet,
        sticks,
    });
    /** Dresses the buttons that are there now. A page may still add some later. */
    const dress = () => {
        const buttons = Array.from(tools?.querySelectorAll('button') ?? []);
        for (const [at, button] of buttons.entries())
            if (!button.hasAttribute('data-push')) cabinet.push(button, at);
        tools?.toggleAttribute('data-many', buttons.length > 2);
        host.toggleAttribute(
            'data-alone',
            sticks === 1 && buttons.length === 0,
        );
    };
    dress();
    if (tools)
        new MutationObserver(dress).observe(tools, {
            childList: true,
            subtree: true,
        });
    const menu = createMenu(host, (roomy) => {
        host.toggleAttribute('data-roomy', roomy);
    });
    tapWithAnyFinger(
        (button) => button.closest('[data-menu], [data-overlay]') === null,
    );

    /** The tallest that the score has been at this width, so the game never jumps. */
    let bar = BAR;
    let measured = 0;

    /** Paints the scenery beside the game, such as for another level. */
    function paintBeside() {
        if (!beside || !sides || sides.hidden) return;
        const g = sides.getContext('2d');
        if (!g) return;
        const unit = sides.height / beside.height;
        const more = (sides.width / unit - beside.width) / 2;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, sides.width, sides.height);
        g.save();
        g.translate(more * unit, 0);
        beside.scene(g, unit, { left: -more, right: beside.width + more });
        g.restore();
        g.setTransform(1, 0, 0, 1, more * unit, 0);
        shadeSides(g, unit, beside, more);
    }
    /** Puts the scenery behind a game of this height, if the picture is wider than the game. */
    function spread(fits: ScreenFit) {
        if (!beside || !sides) return fits.width;
        const own = Math.floor((fits.height * beside.width) / beside.height);
        const before = sides.hidden;
        sides.hidden = fits.width <= own + 1;
        if (sides.hidden) return fits.width;
        sides.style.width = `${fits.width}px`;
        sides.style.height = `${fits.height}px`;
        const sharp = Math.min(devicePixelRatio || 1, 2);
        const across = Math.round(fits.width * sharp);
        const down = Math.round(fits.height * sharp);
        if (before || sides.width !== across || sides.height !== down) {
            sides.width = across;
            sides.height = down;
            paintBeside();
        }
        return own;
    }

    /** Lays the screen out again, after `shape` changed. */
    function fit() {
        const pad = getComputedStyle(host);
        const inside = (all: number, ...sides: string[]) =>
            sides.reduce(
                (left, side) => left - (Number.parseFloat(side) || 0),
                all,
            );
        host.dataset.screen = 'above';
        const width = inside(
            host.clientWidth,
            pad.paddingLeft,
            pad.paddingRight,
        );
        const height = inside(
            host.clientHeight,
            pad.paddingTop,
            pad.paddingBottom,
        );
        if (width !== measured) bar = BAR;
        measured = width;
        host.style.setProperty('--bar', '0px');
        bar = Math.max(bar, status?.offsetHeight ?? 0);
        host.style.setProperty('--bar', `${bar}px`);
        const room = { width: width - 2 * BEZEL, height };
        const place = (shape: number) => {
            const fitWith = ({ sign, under, side }: typeof ROOM) =>
                fitScreen(room, shape, {
                    above: bar + sign,
                    under: under + BEZEL,
                    side,
                });
            const roomy = fitWith(ROOM);
            // A tall game needs the height more than its cabinet does.
            const slim = roomy.layout === 'beside' || roomy.width < room.width;
            return { slim, fits: slim ? fitWith(SLIM) : roomy };
        };
        const sized = (shape: number) => place(shape).fits;
        const window =
            beside &&
            bestWindow(
                windowsOf(beside, { middle: {}, wide: {} }),
                sized,
                true,
            );
        const { slim, fits } = place(
            window
                ? window.width / window.height
                : typeof options.shape === 'number'
                  ? options.shape
                  : options.shape(sized),
        );
        host.toggleAttribute('data-slim', slim);
        host.dataset.screen = fits.layout;
        stage.style.width = `${spread(fits)}px`;
        stage.style.height = `${fits.height}px`;
        host.style.setProperty('--stage-h', `${fits.height}px`);
        cabinet.place(sides && !sides.hidden ? sides : stage);
        menu.fit();
    }

    const watcher = new ResizeObserver(fit);
    for (const part of [host, status, tools]) if (part) watcher.observe(part);
    fit();

    const sound = (): MenuAction[] =>
        sounds
            ? [
                  {
                      label: () => `Sound: ${sounds.muted() ? 'off' : 'on'}`,
                      press: () => sounds.mute(!sounds.muted()),
                      stays: true,
                      small: true,
                  },
              ]
            : [];

    /** Shows a menu. One that doesn't end anything also has the switch for the sound. */
    function show(menuShown: Menu, teaches = false) {
        const { actions = [], ends } = menuShown;
        const tells =
            options.keys &&
            teaches &&
            globalThis.matchMedia?.('(hover: hover) and (pointer: fine)')
                .matches;
        const shown = tells
            ? {
                  ...menuShown,
                  text: [menuShown.text, options.keys]
                      .filter(Boolean)
                      .join('\n\n'),
              }
            : menuShown;
        menu.show(
            ends || actions.length === 0
                ? shown
                : { ...shown, actions: [...actions, ...sound()] },
        );
    }

    return {
        /** Shows a menu of the page's own. One that doesn't end anything also has the switch for the sound. */
        show(shown: Menu) {
            aside = true;
            show(
                shown,
                shown.title === options.title &&
                    !shown.ends &&
                    !shown.cover &&
                    shown.actions !== undefined,
            );
        },
        /** Hides the menu that is open. */
        hide: menu.hide,
        /** Call it when the game's phase changes. Paused has its menu here, and the page shows the others. */
        changed(to: Phase) {
            phase = to;
            aside = false;
            pause.hidden = phase !== 'playing';
            if (phase === 'playing') menu.hide();
            if (phase !== 'paused' || options.paused === false) return;
            const { actions = [], ...more } = options.paused?.() ?? {};
            const paused: Menu = {
                title: 'Paused',
                ...more,
                actions: [
                    {
                        label: 'Resume',
                        icon: 'play',
                        press: options.togglePause,
                    },
                    ...actions,
                    {
                        label: 'Start over',
                        press: options.startOver,
                        small: true,
                    },
                ],
            };
            show(paused, !paused.cover);
        },
        /** Lays the screen out again, after `shape` changed. */
        fit,
        /** Paints the scenery `beside` the game again, such as for a level with other colors. */
        paintBeside,
    };
}
