import { tapWithAnyFinger } from './touch.js';

const STYLE = `
[data-ending] { position: fixed; inset: 0; z-index: 10; box-sizing: border-box; overflow: auto; display: flex; padding: 16px; background: #080c14c8; color: #fff; text-align: center; animation: ending .25s both; }
[data-ending][hidden] { display: none; }
[data-ending] > div { width: min(100%, 20rem); margin: auto; }
[data-ending] h2 { margin: 0; font-size: 2rem; line-height: 1.2; }
[data-ending] p { margin: 8px 0 0; font-weight: 700; }
[data-ending] dl { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 14px; margin: 14px 0 0; font-size: 1.15rem; font-variant-numeric: tabular-nums; }
[data-ending] dt { text-align: right; opacity: .8; }
[data-ending] dd { margin: 0; text-align: left; font-weight: 700; }
[data-ending] button { display: block; width: 100%; min-height: 48px; margin: 10px 0 0; padding: 8px 16px; border: 0; border-radius: 24px; background: #ffffff2e; color: #fff; font: inherit; font-weight: 700; touch-action: manipulation; }
[data-ending] button:first-of-type { margin-top: 20px; background: #fff; color: #10151f; }
[data-ending] button:focus-visible { outline: 3px solid #ffd23f; outline-offset: 3px; }
@keyframes ending { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { [data-ending] { animation: none; } }`;

/** The last moment of the game stays in sight this long. */
const WAIT_MS = 700;
/** Taps this soon after it appears were meant for the game. */
const TOO_SOON_MS = 350;

/**
 * What the screen says, and what can be done next.
 *
 * @plain
 */
export type Ending = Readonly<{
    /** Such as `Level 2 clear!`. */
    title: string;
    /** How it went, such as `['Time', '41.5 s']` and `['Best', '38.2 s']`. */
    lines?: readonly (readonly [label: string, value: string])[];
    /** One more thing to be glad about, such as a new best. */
    note?: string;
    /** The buttons, the most likely one first. Leave them out when nobody is playing. */
    actions?: readonly Readonly<{
        /** What the button says. */
        label: string;
        /** Runs when it is pressed, after the screen is gone. */
        press: () => void;
    }>[];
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
 * The screen at the end of a level or a game. It covers the whole page, so it
 * fits a game of any shape. It says how the run went and offers what to do next.
 *
 * It waits a moment, so that the last thing that happened can be seen, and it
 * ignores a tap that was still meant for the game. Pressing a button hides it.
 * Call `hide` when a run starts in any other way.
 *
 * The scaffold has it already, and `next` in a game's definition adds a
 * **Next level** button to it. Use this for a page of your own. `host` should
 * be the page's `body`, because everything else in it can't be pressed meanwhile.
 *
 * @ideas level completion screen; level clear; victory screen; game over screen; results; replay a level; next level button
 */
export function createEnding(host: HTMLElement) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    const screen = document.createElement('div');
    screen.dataset.ending = '';
    screen.hidden = true;
    screen.setAttribute('role', 'dialog');
    screen.setAttribute('aria-modal', 'true');
    const card = document.createElement('div');
    screen.append(card);
    host.append(style, screen);
    // A key that is still held must not press one button after another.
    screen.addEventListener('keydown', (event) => {
        if (event.repeat) event.preventDefault();
    });
    tapWithAnyFinger((pressed) => screen.contains(pressed));
    let waiting: ReturnType<typeof setTimeout> | undefined;

    function cover(covers: boolean) {
        screen.hidden = !covers;
        for (const part of Array.from(host.children))
            if (part !== screen) part.toggleAttribute('inert', covers);
    }
    /** Takes it away, or stops it from appearing. */
    function hide() {
        clearTimeout(waiting);
        if (!screen.hidden) cover(false);
    }
    function add(name: string, text: string, to: Element = card) {
        const part = document.createElement(name);
        part.textContent = text;
        to.append(part);
        return part;
    }

    /** Shows it after a moment, in place of the one before. */
    function show({ title, lines = [], note, actions = [] }: Ending) {
        hide();
        card.replaceChildren();
        add('h2', title);
        screen.setAttribute('aria-label', title);
        if (note) add('p', note);
        if (lines.length > 0) {
            const list = add('dl', '');
            for (const [label, value] of lines) {
                add('dt', label, list);
                add('dd', value, list);
            }
        }
        let shownAt = 0;
        const buttons = actions.map(({ label, press }) => {
            const button = add('button', label) as HTMLButtonElement;
            button.type = 'button';
            button.addEventListener('click', () => {
                if (performance.now() - shownAt < TOO_SOON_MS) return;
                hide();
                press();
            });
            return button;
        });
        waiting = setTimeout(() => {
            shownAt = performance.now();
            cover(true);
            // For the keyboard. A demo has no buttons and leaves the focus alone.
            buttons[0]?.focus({ preventScroll: true });
        }, WAIT_MS);
    }
    return { show, hide };
}
