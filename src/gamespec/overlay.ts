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
import { CROWD } from './menu.js';
import type { Game } from './play.js';
import { tapWithAnyFinger } from './touch.js';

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
    const listening = new AbortController();
    tapWithAnyFinger(
        (button) => button.closest('[data-overlay]') === layer,
        listening.signal,
    );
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
        listening.abort();
        root.unmount();
        layer.remove();
    };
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
 * Replace a list or object there instead of changing it in place, and return
 * plain data, not a new Map or Set.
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

/**
 * What a menu in React holds.
 *
 * @plain
 */
export type MenuProps = Readonly<{
    /** Such as `Paused`. */
    title: string;
    /** Its buttons, the most likely one first. */
    actions?: ReactNode;
    /** What it says. */
    children?: ReactNode;
}>;

/** Gives a menu with many buttons the cabinet's whole panel, while it is there. */
function makeRoom(row: HTMLElement | null) {
    const host = row?.closest('[data-cabinet]');
    const count = () =>
        host?.toggleAttribute(
            'data-crowded',
            (row?.childElementCount ?? 0) >= CROWD,
        );
    count();
    const watcher = new MutationObserver(count);
    if (row) watcher.observe(row, { childList: true });
    return () => {
        watcher.disconnect();
        host?.removeAttribute('data-crowded');
    };
}

/**
 * A menu of your own in React that looks and works like those of `createScreen`:
 * it covers the screen, with the buttons in `actions` where the thumbs are. Show it
 * only while it is needed. The page needs `createScreen` too, with `paused: false`
 * if this is its Pause menu.
 *
 * @ideas pause menu in React; upgrade choices; title screen in React
 */
export function Menu(props: MenuProps): ReactNode {
    const { title, actions, children } = props;
    return createElement(
        'div',
        {
            'data-menu': '',
            'data-touch': '',
            role: 'dialog',
            'aria-modal': true,
            'aria-label': title,
        },
        createElement(
            'div',
            { 'data-said': '' },
            createElement('h2', null, title),
            children,
        ),
        createElement('div', { 'data-actions': '', ref: makeRoom }, actions),
    );
}
