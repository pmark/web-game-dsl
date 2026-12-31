import { tapWithAnyFinger } from './touch.js';

const STYLE = `
[data-menu] { position: fixed; inset: 0; z-index: 10; box-sizing: border-box; display: grid; grid-template-rows: minmax(0, 1fr) auto; justify-items: center; gap: 16px; padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) calc(env(safe-area-inset-bottom) + clamp(12px, 7dvh, 64px)) max(16px, env(safe-area-inset-left)); background: #080c14b8; color: #fff; text-align: center; animation: menu .2s both; }
[data-menu][hidden] { display: none; }
[data-menu] > * { width: min(100%, 22rem); }
[data-menu] [data-said] { min-height: 0; overflow: auto; overscroll-behavior: contain; display: flex; flex-direction: column; }
:where([data-menu] [data-said][data-covered]) { position: relative; overflow: hidden; }
[data-menu] [data-said]::before, [data-menu] [data-said]::after { content: ""; margin: auto; }
[data-menu] h2 { margin: 0; font-size: clamp(1.7em, 9vw, 2.4em); line-height: 1.15; text-wrap: balance; }
[data-menu] p { margin: .6em 0 0; font-size: 1.05em; line-height: 1.4; white-space: pre-line; text-wrap: pretty; }
[data-menu] [data-note] { font-weight: 700; }
[data-menu] dl { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; margin: .8em 0 0; font-size: 1.15em; font-variant-numeric: tabular-nums; }
[data-menu] dt { text-align: right; opacity: .8; }
[data-menu] dd { margin: 0; text-align: left; font-weight: 700; }
[data-menu] [data-actions] { display: flex; flex-wrap: wrap; gap: 10px; }
[data-menu] [data-actions] button { flex: 1 1 100%; min-height: 52px; margin: 0; padding: 8px 16px; border: 0; border-radius: 26px; background: #ffffff2e; color: #fff; font: inherit; font-size: 1.05rem; font-weight: 700; touch-action: manipulation; cursor: pointer; }
[data-menu] [data-actions] button[data-small] { flex: 1 1 40%; min-height: 48px; font-size: .95rem; }
[data-menu] [data-actions] button:first-of-type { min-height: 58px; border-radius: 29px; background: var(--accent, #fff); color: var(--on-accent, #10151f); font-size: 1.25rem; }
[data-menu] [data-actions] button:active { transform: scale(.97); }
[data-menu] [data-actions] button:focus-visible { outline: 3px solid #ffd23f; outline-offset: 3px; }
@keyframes menu { from { opacity: 0; } }
/* A phone on its side is held at both ends, so the buttons go to the right thumb. */
@media (orientation: landscape) and (max-height: 500px) {
[data-menu] { grid-template: minmax(0, 1fr) / minmax(0, 1fr) minmax(170px, 15rem); gap: 24px; padding-bottom: max(16px, env(safe-area-inset-bottom)); }
[data-menu] [data-said] { width: min(100%, 26rem); }
[data-menu] h2 { font-size: 1.7em; }
[data-menu] [data-actions] { align-self: center; }
}
/* With a mouse, nothing is out of reach. */
@media (hover: hover) and (min-height: 501px) { [data-menu] { grid-template-rows: fit-content(75%) auto; align-content: center; padding-bottom: 16px; } [data-menu]:has([data-covered]) { grid-template-rows: minmax(0, 1fr) auto; } }
@media (prefers-reduced-motion: reduce) { [data-menu] { animation: none; } }`;

/** The last moment of the game stays in sight this long. */
const WAIT_MS = 700;
/** Sizes for the words, the largest that fits is taken. The last is still easy to read. */
const SIZES = [1, 0.94, 0.88, 0.82, 0.77];
/** With this many buttons, a menu needs a cabinet's whole panel. */
export const CROWD = 4 satisfies number;
/** Taps this soon after an ending appears were meant for the game. */
const TOO_SOON_MS = 350;

/**
 * A button in a menu.
 *
 * @plain
 */
export type MenuAction = Readonly<{
    /** What the button says. A function is read again after each press. */
    label: string | (() => string);
    /** Runs when it is pressed, after the menu is gone. */
    press: () => void;
    /** The menu stays open, as for a setting. */
    stays?: boolean;
    /** Shares a row with another small one. */
    small?: boolean;
    /** A sign on a cabinet's push button, for a player who can't read its name: `play` is a triangle, `listen` a loudspeaker and `words` an open book. */
    icon?: 'play' | 'listen' | 'words';
}>;

/**
 * What a menu says, and what can be done next.
 *
 * @plain
 */
export type Menu = Readonly<{
    /** Such as `Level 2 clear!`. */
    title: string;
    /** A few short sentences, such as how to play. They should fit a small phone. */
    text?: string;
    /** How it went, such as `['Time', '41.5 s']` and `['Best', '38.2 s']`. */
    lines?: readonly (readonly [label: string, value: string])[];
    /** One more thing to be glad about, such as a new best. */
    note?: string;
    /** Something of the page's own, such as a choice of powers. */
    content?: Element;
    /** Fills the whole screen of the game in place of the words, such as a map to tap. `title` is then only read aloud. */
    cover?: Element;
    /** The buttons, the most likely one first. Leave them out when nobody is playing. */
    actions?: readonly MenuAction[];
    /**
     * For the end of a level or a game. It waits a moment, so that the last thing
     * that happened can be seen, and ignores a tap that was still meant for the game.
     */
    ends?: boolean;
}>;

/**
 * Writes a time the way a player reads it, such as `41.5 s` or `1:05.0`.
 *
 * @ideas show how long a run took; speedrun time
 */
export function clock(seconds: number): string {
    const tenths = Math.round(seconds * 10);
    const rest = ((tenths % 600) / 10).toFixed(1);
    return tenths < 600
        ? `${rest} s`
        : `${Math.floor(tenths / 600)}:${rest.padStart(4, '0')}`;
}

/**
 * Menus that lie over the whole screen, with their buttons where the thumbs are:
 * near the bottom of a phone held upright, and on the right of one on its side.
 * The words above them give way, so the buttons are always in sight.
 *
 * Pressing a button hides the menu, unless the button `stays`. Call `hide` when
 * play goes on in any other way. `--accent` and `--on-accent` in the page's CSS
 * color the first button on a page without a [cabinet](#cabinet).
 *
 * `createScreen` has one, and the scaffold too. Use this alone only for a page
 * that lays itself out. `host` should be the page's `body`, because everything
 * else in it can't be pressed meanwhile.
 *
 * @ideas level completion screen; level clear; victory screen; game over screen; results; replay a level; next level button; title screen; pause menu
 */
export function createMenu(
    host: HTMLElement,
    /** Gives the words more room, or takes it back, for a page that can. */
    makeRoom?: (roomy: boolean) => void,
) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    const screen = document.createElement('div');
    screen.dataset.menu = '';
    screen.hidden = true;
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    const said = document.createElement('div');
    said.dataset.said = '';
    const row = document.createElement('div');
    row.dataset.actions = '';
    screen.append(said, row);
    host.append(style, screen);
    // A key that is still held must not press one button after another.
    screen.addEventListener('keydown', (event) => {
        if (event.repeat) event.preventDefault();
    });
    tapWithAnyFinger((pressed) => screen.contains(pressed));
    let waiting: ReturnType<typeof setTimeout> | undefined;

    function cover(covers: boolean) {
        screen.hidden = !covers;
        host.toggleAttribute(
            'data-crowded',
            covers && row.childElementCount >= CROWD,
        );
        for (const part of Array.from(host.children))
            if (part !== screen) part.toggleAttribute('inert', covers);
    }
    /** Makes long words smaller on a small phone, so that nobody has to scroll. */
    function fit() {
        if (screen.hidden) return;
        const fits = () =>
            SIZES.some((size) => {
                said.style.fontSize = `${size}rem`;
                return said.scrollHeight <= said.clientHeight;
            });
        makeRoom?.(false);
        if (fits() || !makeRoom) return;
        makeRoom(true);
        fits();
    }
    addEventListener('resize', fit);
    /** Takes it away, or stops it from appearing. */
    function hide() {
        clearTimeout(waiting);
        if (!screen.hidden) cover(false);
    }
    function add(name: string, text: string, to: Element = said) {
        const part = document.createElement(name);
        part.textContent = text;
        to.append(part);
        return part;
    }

    /** Shows it in place of the one before. */
    function show(menu: Menu) {
        const { title, text, lines = [], note, content, cover: picture } = menu;
        const { ends } = menu;
        hide();
        said.replaceChildren();
        row.replaceChildren();
        said.toggleAttribute('data-covered', picture !== undefined);
        if (picture) said.append(picture);
        else add('h2', title);
        screen.setAttribute('aria-label', title);
        if (text) add('p', text);
        if (note) add('p', note).dataset.note = '';
        if (lines.length > 0) {
            const list = add('dl', '');
            for (const [label, value] of lines) {
                add('dt', label, list);
                add('dd', value, list);
            }
        }
        if (content) said.append(content);
        let shownAt = 0;
        const buttons = (menu.actions ?? []).map((action) => {
            const { label, press, stays, small, icon } = action;
            const read = () => (typeof label === 'string' ? label : label());
            const button = add('button', read(), row) as HTMLButtonElement;
            button.type = 'button';
            if (small) button.dataset.small = '';
            if (icon) button.dataset.icon = icon;
            button.addEventListener('click', () => {
                if (ends && performance.now() - shownAt < TOO_SOON_MS) return;
                if (!stays) hide();
                press();
                button.textContent = read();
            });
            return button;
        });
        const appear = () => {
            shownAt = performance.now();
            cover(true);
            fit();
            said.scrollTop = 0;
            // For the keyboard. A demo has no buttons and leaves the focus alone.
            // On a phone it would only draw a ring around the button.
            if (!globalThis.matchMedia?.('(hover: none)').matches)
                buttons[0]?.focus({ preventScroll: true });
        };
        if (ends) waiting = setTimeout(appear, WAIT_MS);
        else appear();
    }
    return { show, hide, fit };
}
