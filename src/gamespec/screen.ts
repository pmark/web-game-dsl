/** Fits a game and what belongs to it into the device's frame, as an app does. Nothing scrolls. */
import { type Menu, type MenuAction, createMenu } from './menu.js';
import type { Phase } from './play.js';
import { tapWithAnyFinger } from './touch.js';

/** Room for the score above the game, and for the Pause button beside it. */
const BAR = 52;
/** The least room on each side of a game that has its score beside it. */
const SIDE = 100;
/** Room under the game for two thumbs. */
const THUMBS = 150;
/** Colors along one edge of the game, to carry on beyond it. */
const SAMPLES = 24;

const STYLE = `
html { height: 100%; overflow: hidden; }
[data-screen] { position: fixed; inset: 0; box-sizing: border-box; display: grid; width: 100%; height: 100dvh; max-width: none; margin: 0; overflow: hidden; padding: env(safe-area-inset-top) env(safe-area-inset-right) max(8px, env(safe-area-inset-bottom)) env(safe-area-inset-left); }
[data-screen], [data-screen] :not([data-menu] *, input, textarea) { touch-action: none; }
[data-screen] > [data-part] { box-sizing: border-box; min-width: 0; margin: 0; }
[data-screen] > [data-part=stage] { position: relative; overflow: hidden; justify-self: center; }
[data-part=stage] > canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
[data-screen] > [data-part=beyond] { position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%; }
[data-screen] > [data-part=pause] { display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: none; color: inherit; cursor: pointer; justify-self: end; align-self: start; margin: 2px 4px; }
[data-part=pause]::before { content: ""; width: 14px; height: 16px; box-sizing: border-box; border: solid currentColor; border-width: 0 5px; }
[data-part=pause]:focus-visible { outline: 3px solid #ffd23f; outline-offset: -3px; }
[data-part=pause][hidden] { display: none; }
/* What is under a menu would only be in the way of its words. */
[data-screen] > :is([data-part=status], [data-part=tools], [data-part=thumbs], [data-part=pause])[inert] { visibility: hidden; }
[data-row] { display: flex; justify-content: space-between; align-items: center; gap: 4px 12px; }
[data-screen=beside] [data-row] { flex-direction: column; align-items: flex-start; }
[data-screen=above] { grid-template: auto minmax(0, 1fr) auto minmax(0, 2fr) auto / minmax(0, 1fr); }
[data-screen=above] > [data-part=status] { grid-area: 1/1; min-height: var(--bar); padding: 2px 56px 2px 12px; display: flex; flex-direction: column; justify-content: center; }
[data-screen=above] > [data-part=pause] { grid-area: 1/1; }
[data-screen=above] > [data-part=stage] { grid-area: 3/1; }
[data-screen=above] > [data-part=thumbs] { grid-area: 4/1; }
[data-screen=above] > [data-part=tools] { grid-area: 5/1; padding: 8px 8px 0; width: min(100%, 34rem); justify-self: center; }
[data-screen=beside] { grid-template: minmax(0, 1fr) / minmax(${SIDE}px, 11rem) auto minmax(${SIDE}px, 11rem); justify-content: center; padding-bottom: env(safe-area-inset-bottom); }
[data-screen=beside] > [data-part=status] { grid-area: 1/1; align-self: start; padding: 12px 10px; }
[data-screen=beside] > [data-part=stage] { grid-area: 1/2; align-self: center; }
[data-screen=beside] > [data-part=pause] { grid-area: 1/3; }
[data-screen=beside] > [data-part=tools] { grid-area: 1/3; align-self: end; padding: 8px; }
[data-screen=beside] > [data-part=thumbs] { visibility: hidden; position: absolute; }`;

/**
 * What `createScreen` puts on the screen, and what its Pause menu does.
 *
 * @plain
 */
export type ScreenOptions = Readonly<{
    /** Holds the game's canvases, which fill it. Its size is set here. */
    stage: HTMLElement;
    /** The width of the game divided by its height. If levels differ, give a function and call `fit` when it changes. */
    shape: number | (() => number);
    /**
     * What to read while playing, such as the score. It goes above the game, or beside
     * it. Children of an element marked `data-row` go in a row, and under each
     * other beside the game.
     */
    status?: HTMLElement;
    /** Buttons that are needed while playing. They go to the bottom, for the thumbs. */
    tools?: HTMLElement;
    /** Keeps room for two thumbs under the game on a phone held upright. */
    thumbs?: HTMLElement;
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
    /**
     * Carries the colors at the game's edges on to the edges of the screen. With
     * `still` they come from the canvases in the stage that are marked `aria-hidden`,
     * which hold what stands still, and with `all` from every canvas. Without such a canvas they
     * come from the stage's own background. `false` leaves the page's background.
     */
    beyond?: 'still' | 'all' | false;
}>;

/** How bright a color looks, from 0 to 1. */
function brightness(red: number, green: number, blue: number) {
    const [r, g, b] = [red, green, blue].map((part) => (part / 255) ** 2.2);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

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
 * Where the game goes, and how large it is there. It goes under its score, or
 * beside it if that makes the game larger.
 *
 * @plain
 */
export function fitScreen(
    /** The room inside the screen's safe edges, in CSS pixels. */
    room: Readonly<{ width: number; height: number }>,
    /** The width of the game divided by its height. */
    shape: number,
    /** The heights of what goes above and under the game. */
    taken: Readonly<{ above: number; under: number }>,
): ScreenFit {
    const { width, height } = room;
    const above = Math.min(width, (height - taken.above - taken.under) * shape);
    const beside = Math.min(width - 2 * SIDE, height * shape);
    const wide = Math.max(1, Math.floor(Math.max(above, beside)));
    return {
        layout: beside > above ? 'beside' : 'above',
        width: wide,
        height: Math.floor(wide / shape),
    };
}

/**
 * Makes a page feel like an app. The game is as large as the device allows, with
 * its score above it or beside it and its buttons at the bottom, and nothing
 * scrolls. A Pause button in the corner opens a menu with Resume, Start over and
 * the sound. All other words belong in menus, which lie over the whole screen.
 *
 * The parts must be children of the page's `body`. Call `changed` when the
 * game's phase changes, `show` for the menus before and after a run, and `blend`
 * when a level with other scenery starts. The page's viewport tag should have
 * `viewport-fit=cover`.
 *
 * The scaffold does all of this already.
 *
 * @ideas full screen game; feel like a native app; no scrolling; fit the phone; safe area and notch; pause button; pause menu; restart button; start over; title screen
 */
export function createScreen(options: ScreenOptions) {
    const { stage, status, tools, thumbs, sounds } = options;
    const { beyond = 'still' } = options;
    const host = document.body;
    const style = document.createElement('style');
    style.textContent = STYLE;
    // First, so that a page's own rules win.
    document.head.prepend(style);

    const pause = document.createElement('button');
    pause.type = 'button';
    pause.setAttribute('aria-label', 'Pause');
    pause.hidden = true;
    pause.addEventListener('click', () => {
        // Or the space bar, which some games use, would press it again.
        pause.blur();
        options.togglePause();
    });
    const edges = document.createElement('canvas');
    edges.setAttribute('aria-hidden', 'true');
    const parts = { stage, status, tools, thumbs, pause, beyond: edges };
    for (const [name, part] of Object.entries(parts))
        if (part) part.dataset.part = name;
    host.prepend(edges);
    host.append(pause);
    host.dataset.screen = 'above';
    const menu = createMenu(host);
    tapWithAnyFinger(
        (button) => button.closest('[data-menu], [data-overlay]') === null,
    );

    /** The tallest that the score has been at this width, so the game never jumps. */
    let bar = BAR;
    let measured = 0;
    let blending = 0;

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
        // A mouse needs no room of its own.
        const touch = globalThis.matchMedia?.('(hover: none)').matches;
        const under =
            (tools?.offsetHeight ?? 0) + (thumbs && touch ? THUMBS : 0);
        const shape =
            typeof options.shape === 'number' ? options.shape : options.shape();
        const fits = fitScreen({ width, height }, shape, { above: bar, under });
        host.dataset.screen = fits.layout;
        stage.style.width = `${fits.width}px`;
        stage.style.height = `${fits.height}px`;
        blend();
    }

    /** Carries the game's edges on, once what is there now has been drawn. */
    function blend() {
        if (!beyond) return;
        cancelAnimationFrame(blending);
        blending = requestAnimationFrame(() => {
            blending = requestAnimationFrame(paintEdges);
        });
    }

    function paintEdges() {
        const all = host.getBoundingClientRect();
        const box = stage.getBoundingClientRect();
        const g = edges.getContext('2d');
        if (!g || !box.width) return;
        // Soft colors need few pixels.
        const scale = 0.5;
        edges.width = Math.ceil(all.width * scale);
        edges.height = Math.ceil(all.height * scale);
        const page = getComputedStyle(host).backgroundColor;
        const floor = getComputedStyle(stage).backgroundColor;
        const shown = Array.from(stage.querySelectorAll('canvas')).filter(
            (canvas) =>
                canvas.width > 0 &&
                (beyond === 'all' || canvas.getAttribute('aria-hidden')),
        );
        const strip = document.createElement('canvas');
        const s = strip.getContext('2d', { willReadFrequently: true });
        if (!s) return;
        g.scale(scale, scale);
        g.fillStyle = page;
        g.fillRect(0, 0, all.width, all.height);
        let brightest = 0;
        /** Stretches one edge of the game over a part of the screen. */
        const carry = (
            edge: 'top' | 'bottom' | 'left' | 'right',
            x: number,
            y: number,
            width: number,
            height: number,
        ) => {
            if (width <= 0 || height <= 0) return;
            const flat = edge === 'top' || edge === 'bottom';
            strip.width = flat ? SAMPLES : 1;
            strip.height = flat ? 1 : SAMPLES;
            s.fillStyle = floor;
            s.fillRect(0, 0, SAMPLES, SAMPLES);
            for (const canvas of shown) {
                const { width: w, height: h } = canvas;
                s.drawImage(
                    canvas,
                    edge === 'right' ? w - 2 : 0,
                    edge === 'bottom' ? h - 2 : 0,
                    flat ? w : 2,
                    flat ? 2 : h,
                    0,
                    0,
                    strip.width,
                    strip.height,
                );
            }
            const { data } = s.getImageData(0, 0, strip.width, strip.height);
            for (let i = 0; i < data.length; i += 4)
                brightest = Math.max(
                    brightest,
                    brightness(data[i], data[i + 1], data[i + 2]),
                );
            g.drawImage(strip, x, y, width, height);
        };
        const left = box.left - all.left;
        const top = box.top - all.top;
        const right = left + box.width;
        const bottom = top + box.height;
        try {
            carry('left', 0, top, left, box.height);
            carry('right', right, top, all.width - right, box.height);
            carry('top', 0, 0, all.width, top);
            carry('bottom', 0, bottom, all.width, all.height - bottom);
        } catch {
            // A picture from another site can't be read. The page's color is fine.
            g.fillStyle = page;
            g.fillRect(0, 0, all.width, all.height);
        }
        // Darker than the game, so that its edge shows and white words can be read.
        g.globalAlpha = Math.min(0.94, 0.35 + brightest);
        g.fillStyle = page;
        g.fillRect(0, 0, all.width, all.height);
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
    function show(shown: Menu) {
        const { actions = [], ends } = shown;
        menu.show(
            ends || actions.length === 0
                ? shown
                : { ...shown, actions: [...actions, ...sound()] },
        );
    }

    return {
        show,
        /** Hides the menu that is open. */
        hide: menu.hide,
        /** Call it when the game's phase changes. Paused has its menu here, and the page shows the others. */
        changed(phase: Phase) {
            pause.hidden = phase !== 'playing';
            if (phase === 'playing') menu.hide();
            if (phase !== 'paused' || options.paused === false) return;
            const { actions = [], ...more } = options.paused?.() ?? {};
            show({
                title: 'Paused',
                ...more,
                actions: [
                    { label: 'Resume', press: options.togglePause },
                    ...actions,
                    {
                        label: 'Start over',
                        press: options.startOver,
                        small: true,
                    },
                ],
            });
        },
        blend,
        /** Lays the screen out again, after `shape` changed. */
        fit,
    };
}
