/**
 * An optional React layer over a game, for its HUD, menus and buttons. Only
 * this file imports React, so a game that doesn't import it doesn't load it.
 */
import {
    type ReactNode,
    createContext,
    createElement,
    useContext,
    useRef,
    useSyncExternalStore,
} from 'react';
import { createRoot } from 'react-dom/client';
import type { Game } from './play.js';

const Current = createContext<Game | undefined>(undefined);

/**
 * The layer lets touches through to the game, except on controls and on
 * anything marked `data-touch`, such as a menu that covers the game.
 */
const STYLE = `
[data-overlay] { position: absolute; inset: 0; pointer-events: none; }
[data-overlay] :where(a, button, input, label, select, textarea, [data-touch]) {
    pointer-events: auto;
    touch-action: manipulation;
}`;

/**
 * Puts React content over a game. `stage` is the element that holds the
 * canvas, and its CSS needs a `position`, such as `relative`. The layer goes
 * last in it, so it is drawn above the canvas and any background. Touches pass
 * through to the game, except on buttons, links, form fields and elements with
 * a `data-touch` attribute. A button works while another finger steers. Returns
 * a function that takes the layer away.
 *
 * @ideas HUD; score or gold on screen; hearts; pause menu; upgrade choices; buttons over the game; title screen
 */
export function mountOverlay(game: Game, stage: HTMLElement, ui: ReactNode) {
    const layer = document.createElement('div');
    layer.dataset.overlay = '';
    stage.append(layer);
    tapWithAnyFinger(layer);
    const root = createRoot(layer);
    root.render(
        createElement(
            Current.Provider,
            { value: game },
            createElement('style', null, STYLE),
            ui,
        ),
    );
    return () => {
        root.unmount();
        layer.remove();
    };
}

/** Longest wait for a browser's own click after a finger lifts. */
const CLICK_MS = 500;

/**
 * Browsers don't click a button for a second finger, but a player who steers
 * with one thumb presses buttons with the other. This clicks it for them.
 */
function tapWithAnyFinger(layer: HTMLElement) {
    let tapped: Element | undefined;
    let at = 0;
    layer.addEventListener('pointerup', (event) => {
        if (event.isPrimary || event.pointerType !== 'touch') return;
        const button = (event.target as Element).closest('button');
        if (!button) return;
        const box = button.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        // Sliding off a button before letting go cancels the press.
        if (x < box.left || x > box.right || y < box.top || y > box.bottom)
            return;
        button.click();
        tapped = button;
        at = event.timeStamp;
    });
    // If a browser does click as well, the press must not count twice.
    layer.addEventListener(
        'click',
        (event) => {
            const button = (event.target as Element).closest('button');
            if (!event.isTrusted || button !== tapped || !tapped) return;
            if (event.timeStamp - at < CLICK_MS) {
                event.preventDefault();
                event.stopPropagation();
            }
            tapped = undefined;
        },
        { capture: true },
    );
}

/** The game under this overlay, for its actions, such as `togglePause`. */
export function useGame(): Game {
    const game = useContext(Current);
    if (!game) throw new Error('Use this inside mountOverlay');
    return game;
}

/**
 * Reads what a component shows. `read` runs after each tick and change of
 * phase, but the component renders again only when the answer differs, so
 * return just the values on show and not a whole snapshot. It can also read
 * the page's own variables, if `ticked` or `changed` is what changes them.
 */
export function useGameValue<T>(read: (game: Game) => T): T {
    const game = useGame();
    const kept = useRef<{ value: T } | undefined>(undefined);
    const latest = () => {
        const value = read(game);
        // The same answer in a new object must not count as a change.
        if (!kept.current || !same(kept.current.value, value))
            kept.current = { value };
        return kept.current.value;
    };
    return useSyncExternalStore(game.subscribe, latest);
}

/** Whether two pieces of plain data hold the same values. */
function same(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (!isData(a) || !isData(b)) return false;
    const keys = Object.keys(a);
    return (
        Array.isArray(a) === Array.isArray(b) &&
        keys.length === Object.keys(b).length &&
        keys.every((key) => key in b && same(a[key], b[key]))
    );
}

/** Lists and plain objects. Anything else, such as a Map, is compared as is. */
function isData(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) return false;
    return (
        Array.isArray(value) ||
        Object.getPrototypeOf(value) === Object.prototype
    );
}
