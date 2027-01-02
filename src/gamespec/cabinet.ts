/** Dresses the screen of a game as a retro arcade cabinet, with push buttons and a joystick. */
import { addPanelStick } from './joystick.js';

/**
 * How a game's cabinet looks. Without a color it gets the usual one.
 *
 * @ideas arcade cabinet; retro arcade look; arcade push buttons; joystick on screen; marquee
 * @example { panel: '#f0a92b', trim: '#3b1f10', marquee: '#ffd65c' }
 */
export type Cabinet = Readonly<{
    /** The color of the control panel. */
    panel?: string;
    /** The dark color of the case, its edges and the words on the panel. */
    trim?: string;
    /** The color of the lit sign with the game's name. */
    marquee?: string;
    /** A picture that repeats over the panel, as a CSS `url(...)`. */
    art?: string;
    /** The colors of the action buttons, in order. The first is also the start button's. */
    buttons?: readonly string[];
}>;

const BUTTONS = ['#e5281f', '#ffc91f', '#1f7de5', '#25a84a'];
/** Black frame on each side of the screen. */
export const BEZEL = 8 satisfies number;

/**
 * How much of the screen a cabinet's parts take, in CSS pixels.
 *
 * @plain
 */
export type CabinetRoom = Readonly<{
    /** The height of the sign over the score. */
    sign: number;
    /** The height of the panel under the game. */
    under: number;
    /** The least width of the panel on each side of a game that has it beside it. */
    side: number;
}>;
/** The room that a cabinet takes. */
export const ROOM = {
    sign: 54,
    under: 136,
    side: 130,
} satisfies CabinetRoom;
/** The same for a game that needs the height itself. */
export const SLIM = {
    sign: 38,
    under: 116,
    side: 130,
} satisfies CabinetRoom;
/**
 * The most that a side of the panel holds. On a wide screen the rest of the panel
 * is empty, so that the score and every control stay next to the game.
 */
const REACH = 280;

/** The largest that a joystick gets, in CSS pixels. */
const STICK_MOST = 168;
/** The most of the panel's width that a joystick takes: alone, beside one or two buttons, and beside more. */
const STICK_PART = { alone: 0.46, tools: 0.34, many: 0.28 };

/** Signs for push buttons, each drawn on a page of 34 by 34 around its middle. */
const ICONS = {
    play: '<path d="M-7-12 13 0-7 12Z" fill="#fff" stroke="#1b1b1f" stroke-width="3" stroke-linejoin="round"/>',
    listen: '<path d="M-12-5h6l8-7v24l-8-7h-6Z" fill="#1b1b1f"/><path d="M7-6a8 8 0 0 1 0 12m4-17a14 14 0 0 1 0 22" fill="none" stroke="#1b1b1f" stroke-width="3" stroke-linecap="round"/>',
    words: '<path d="M0-8c-5-3-9-3-13-2v17c4-1 8-1 13 2 5-3 9-3 13-2v-17c-4-1-8-1-13 2Zm0 0v17" fill="none" stroke="#1b1b1f" stroke-width="3" stroke-linejoin="round"/>',
} satisfies Record<string, string>;

/** An arcade push button is any button with `data-push`, or one in a cabinet's menu. */
const PUSH = ':is([data-push], [data-menu] [data-actions] button)';
/**
 * The rings of a row share one line, as the holes in a real panel do. Each has
 * room above it as if it were as tall as the row's largest (`--tall`), and the
 * row starts at a height (`--drop`) that no name has a say in. So a name can
 * only grow downwards. Never center a button by its whole height.
 *
 * A row can't be too long either: when there is no room, its buttons and their
 * rings all get narrower.
 */
const STYLE = `
[data-cabinet] { --tall: 84px; --drop: max(4px, (var(--panel-h, 140px) - env(safe-area-inset-bottom, 0px) - var(--tall) - 38px) / 2); }
[data-cabinet][data-slim] { --tall: 70px; }
[data-cabinet][data-screen] { background: var(--case); color: #fff; }
[data-cabinet] ${PUSH}${PUSH} { display: flex; flex: 0 1 auto; flex-direction: column; align-items: center; justify-content: flex-start; gap: 7px; width: var(--least, 76px); min-width: 0; min-height: 0; margin: var(--lower, 0) 0 0; padding: 0; border: 0; border-radius: 12px; background: none; color: var(--case); font: 800 var(--words, 14px)/1.1 ui-rounded, system-ui, sans-serif; overflow-wrap: anywhere; opacity: 1; cursor: pointer; touch-action: manipulation; }
/* The ring that is screwed to the panel, and the plunger in it. */
[data-cabinet] ${PUSH}${PUSH}::before { content: ""; display: block; flex: none; box-sizing: border-box; width: min(var(--size, 68px), 100%); aspect-ratio: 1; margin: calc((var(--tall) - min(var(--size, 68px), 100%)) / 2) 0 0; border: calc(var(--size, 68px) * .11) solid var(--push, var(--start)); border-radius: 50%; background: var(--icon, none) center / 52% no-repeat, radial-gradient(circle at 50% 118%, #ffffff59, #fff0 56%), radial-gradient(circle at 50% 0, #0000004d, #0000 62%), var(--push, var(--start)); box-shadow: inset 0 0 0 2px #00000059, inset 0 5px 7px #0000004d, 0 0 0 2px #0000004d, 0 4px 0 1px #00000073, 0 8px 10px #0006; }
/* A sign on the plunger, for a player who can't read the name under it. */
${Object.entries(ICONS)
    .map(
        ([name, art]) =>
            `[data-cabinet] [data-icon=${name}] { --icon: url("data:image/svg+xml,${encodeURIComponent(
                `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-17 -17 34 34">${art}</svg>`,
            )}"); }`,
    )
    .join('\n')}
[data-cabinet] ${PUSH}${PUSH}:active { transform: none; }
[data-cabinet] ${PUSH}${PUSH}:active::before { transform: translateY(3px) scale(.985); filter: brightness(.86); box-shadow: inset 0 0 0 2px #00000073, inset 0 9px 10px #00000080, 0 0 0 2px #0000004d, 0 1px 0 1px #00000073; }
[data-cabinet] ${PUSH}${PUSH}:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
[data-cabinet] :is([data-push], [data-actions] button)[data-small] { --size: 46px; --push: #f4f1e8; --least: 64px; --words: 12px; }
[data-cabinet] ${PUSH}${PUSH}[hidden] { display: none; }
[data-cabinet] [data-menu] [data-actions] button:first-of-type { --size: var(--tall); --push: var(--start); --least: 84px; --words: 15px; }
/* A name of two lines has to fit on a slim panel too. */
[data-cabinet][data-slim] [data-menu] [data-actions] button:first-of-type { --words: 14px; max-width: 100px; }
/* An early start button was lit, and blinked until it was pressed. */
[data-cabinet] [data-menu] [data-actions] button:first-of-type::before { animation: lit 1.1s steps(2, jump-none) infinite; }
@keyframes lit { to { filter: brightness(1.3) saturate(1.1); } }
[data-cabinet] > [data-part=marquee] { display: grid; place-items: center; box-sizing: border-box; min-width: 0; height: ${
    ROOM.sign - 8
}px; margin: 4px 6px; padding: 2px 12px; border: 3px solid #000; border-radius: 6px; background: radial-gradient(ellipse at 50% 45%, #fff, #fff0 72%), var(--sign); box-shadow: 0 0 16px var(--sign); overflow: hidden; }
[data-cabinet][data-slim] > [data-part=marquee] { height: ${SLIM.sign - 6}px; margin: 3px 6px; }
[data-slim] > [data-part=marquee] > b { font-size: clamp(9px, var(--letters), 24px); -webkit-text-stroke-width: 4px; }
[data-part=marquee] > b { max-width: 100%; color: var(--start); font: italic 900 clamp(9px, var(--letters), 34px)/1 ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif; letter-spacing: .01em; white-space: nowrap; text-transform: uppercase; -webkit-text-stroke: 5px var(--case); paint-order: stroke fill; }
[data-cabinet] > [data-part=bezel] { z-index: -1; background: #0b0b0e; border-radius: 14px; box-shadow: inset 0 0 0 1px #ffffff1f, inset 0 3px 12px #000; }
[data-cabinet] > :is([data-part=stage], [data-part=beside]) { border-radius: 8px; box-shadow: 0 0 0 1px #000, 0 0 12px #000; }
[data-cabinet] > [data-part=beside]:not([hidden]) + [data-part=stage] { border-radius: 0; box-shadow: none; }
[data-cabinet] > [data-part=panel] { z-index: -1; min-width: 0; background: linear-gradient(#ffffff40, #fff0 26%, #0000 60%, #0000002e), var(--art, none), var(--panel); border-top: 5px solid #0000004d; box-shadow: 0 -2px 0 #ffffff59 inset; }
[data-cabinet] > [data-part=joystick] { align-self: center; justify-self: center; }
[data-cabinet] [data-push][aria-pressed=true]::before { filter: brightness(1.25) saturate(1.2); outline: 3px solid #fff; outline-offset: 3px; }
[data-cabinet] ${PUSH}${PUSH}:disabled { opacity: .5; cursor: default; }
[data-cabinet] [data-push] > small { font-weight: 600; font-size: .86em; margin-top: -5px; }
/* Many buttons, such as one for each tower, are smaller. */
[data-cabinet] > [data-many] { --size: 50px; --least: 52px; --words: 12px; }
[data-cabinet][data-screen=above] > [data-many] { padding: 0; gap: 0; }
[data-cabinet][data-screen=beside] > [data-many] { padding-top: 76px; }
/* A menu with many buttons needs the joystick's place too. */
[data-cabinet][data-screen=above][data-crowded] [data-menu] > [data-actions][data-actions] { left: 0; width: 100%; }
[data-cabinet][data-screen=above][data-crowded] > [data-part=joystick] { visibility: hidden; }
/* A joystick without buttons beside it is in the middle, and makes way for a menu's. */
[data-cabinet][data-screen=above][data-alone][data-alone] > [data-part=joystick] { grid-column: 1/-1; margin: 0; }
[data-cabinet][data-screen=above][data-alone]:has(:is([data-menu], [data-overlay]):not([hidden])) > [data-part=joystick] { visibility: hidden; }
/* On a phone on its side they stand in pairs. */
[data-cabinet][data-cabinet][data-screen=beside][data-crowded] { --tall: 54px; }
[data-cabinet][data-screen=beside][data-crowded] [data-menu] [data-actions][data-actions] button { width: calc(50% - 4px); max-width: 84px; --size: min(var(--tall), 50px); }
[data-cabinet] > [data-part=pause][data-push][data-push] { align-self: start; justify-self: center; }
[data-cabinet] > [data-part=tools] { display: flex; align-items: flex-start; justify-content: center; gap: 4px; padding: 0 4px; align-self: start; }
[data-cabinet][data-screen=above] { grid-template: auto auto auto minmax(0, 1fr) / auto minmax(0, 1fr) auto; }
[data-cabinet][data-screen=above] > :is([data-part=marquee], [data-part=status], [data-part=bezel], [data-part=stage], [data-part=beside], [data-part=panel]) { grid-column: 1/-1; }
[data-cabinet][data-screen=above] > [data-part=marquee] { grid-row: 1; }
[data-cabinet][data-screen=above] > [data-part=status] { grid-row: 2; display: flex; flex-direction: column; justify-content: center; min-height: var(--bar); padding: 3px ${
    BEZEL + 8
}px; }
[data-cabinet][data-screen=above] > :is([data-part=stage], [data-part=beside]) { grid-row: 3; margin-bottom: ${BEZEL}px; }
[data-cabinet][data-screen=above] > [data-part=bezel] { grid-row: 2/4; margin: 0 1px 2px; }
[data-cabinet][data-screen=above] > :is([data-part=panel], [data-part=joystick], [data-part=pause], [data-part=tools]) { grid-row: 4; }
[data-cabinet][data-screen=above] > [data-part=joystick] { grid-column: 1; margin: 0 4px; }
[data-cabinet][data-screen=above] > [data-part=tools] { margin-top: var(--drop); }
[data-cabinet][data-screen=above] > [data-part=pause] { --lower: var(--drop); }
[data-cabinet][data-screen=above] > [data-part=tools] { grid-column: 2; }
[data-cabinet][data-screen=above] > [data-part=pause] { grid-column: 3; }
[data-cabinet][data-screen=above] > [data-part=panel] { margin-bottom: calc(-1 * env(safe-area-inset-bottom)); }
[data-cabinet][data-screen=above][data-sticks="2"] > [data-part=pause] { grid-column: 2; }
[data-cabinet][data-screen=above] > [data-which="1"] { grid-column: 3; }
[data-cabinet][data-screen=beside] { grid-template: auto auto minmax(0, 1fr) / 1fr minmax(${
    SLIM.side
}px, ${REACH}px) auto minmax(${SLIM.side}px, ${REACH}px) 1fr; }
[data-cabinet][data-screen=beside] > [data-part=panel] { grid-area: 1/1/4/6; border: 0; }
/* It frames a game that is less tall than the screen, with panel over and under it. */
[data-cabinet][data-screen=beside] > [data-part=bezel] { grid-area: 1/3/4/4; align-self: center; height: min(100%, calc(var(--stage-h) + ${
    2 * BEZEL
}px)); }
[data-cabinet][data-screen=beside] > :is([data-part=stage], [data-part=beside]) { grid-area: 1/3/4/4; align-self: center; margin: 0 ${BEZEL}px; }
[data-cabinet][data-screen=beside] > [data-part=marquee] { grid-area: 1/2; }
[data-cabinet][data-screen=beside] > [data-part=status] { grid-area: 2/2; margin: 4px 6px; padding: 6px 10px; border-radius: 8px; background: #0b0b0e; }
[data-cabinet][data-screen=beside] [data-tally] { flex-flow: row wrap; gap: 2px 6px; }
[data-cabinet][data-screen=beside] > [data-part=joystick] { grid-area: 3/2; }
[data-cabinet][data-screen=beside] > [data-which="1"] { grid-area: 3/4; }
/* Over the other buttons, in line with them. */
[data-cabinet][data-screen=beside] > [data-part=pause][data-push][data-push] { --tall: 46px; --lower: 8px; grid-area: 1/4/3/5; }
[data-cabinet][data-screen=beside] > [data-part=tools] { --tall: var(--size, 68px); grid-area: 1/4/4/5; align-self: end; flex-wrap: wrap; padding: 84px 0 12px; gap: 8px 2px; }
/* On a phone the thumbs are low. Any taller, and the buttons are level with the joystick. */
@media (min-height: 600px) { [data-cabinet][data-screen=beside]:not([data-sticks="2"]) > [data-part=tools][data-part] { grid-row: 3; align-self: center; padding-block: 0; } }
@media (hover: hover) and (pointer: fine) { [data-cabinet][data-screen=beside] [data-push][data-key]::after { content: attr(data-key); margin-top: -5px; font-weight: 600; font-size: .86em; } }
[data-cabinet][data-screen=beside] > [data-part=status]:empty { display: none; }
[data-cabinet] [data-tally] { justify-content: space-between; }
[data-cabinet] [data-tally] dt { color: #ff6a5e; font-weight: 700; opacity: 1; }
[data-cabinet] [data-tally] dd { font-family: ui-monospace, Menlo, monospace; }
[data-cabinet] [data-menu] > [data-said][data-covered][data-covered] { padding: 0 !important; }
/* The menu's buttons need the place of the second stick. */
[data-cabinet] > [data-which="1"][inert] { visibility: hidden; }
/* A menu with much to say covers the score too. */
[data-cabinet][data-roomy] > [data-part=status][inert] { visibility: hidden; }
[data-cabinet] [data-menu] p { font-size: clamp(1.05em, calc(var(--screen-w) * .034), 1.7em); }
/* A menu's words are on the screen, and its buttons on the panel. */
[data-cabinet] [data-menu][data-menu] { display: block; padding: 0; background: none; }
[data-cabinet] [data-menu][hidden][hidden] { display: none; }
[data-cabinet] [data-menu] > [data-said] { position: absolute; left: var(--screen-x); top: var(--screen-y); box-sizing: border-box; width: var(--screen-w); height: var(--screen-h); padding: 12px 18px; border-radius: 8px; background: #06080fc4; }
[data-cabinet] [data-menu] > [data-actions][data-actions] { position: absolute; left: var(--panel-x); top: var(--panel-y); box-sizing: border-box; width: var(--panel-w); height: var(--panel-h); padding: 6px 8px; display: flex; flex-wrap: wrap; align-content: center; align-items: flex-start; justify-content: center; gap: 10px 6px; }
[data-cabinet] [data-menu] [data-actions] button:not(:first-of-type, [data-small]) { --push: var(--second); --size: 60px; --least: 72px; --words: 13px; }
[data-cabinet][data-slim] [data-menu] [data-actions] button:not(:first-of-type, [data-small]) { --size: 54px; }
[data-cabinet] [data-menu] [data-actions] button { width: calc(var(--least) + var(--spare, 0px)); }
[data-cabinet][data-screen=above] [data-menu] > [data-actions][data-actions] { --spare: 10px; flex-wrap: nowrap; column-gap: 2px; padding-block: var(--drop) 0; }
:is([data-cabinet][data-roomy], [data-cabinet] [data-overlay]) [data-menu] > [data-said] { left: var(--frame-x); top: var(--frame-y); width: var(--frame-w); height: var(--frame-h); padding: 8px 12px; background: #06080fe6; }
@media (max-width: 359px) { [data-cabinet][data-cabinet][data-cabinet] { --tall: 62px; } [data-cabinet] > [data-many] { --size: 42px; --least: 46px; --words: 11px; } [data-cabinet] > [data-part=tools]:not([data-many]) { --size: 56px; --least: 60px; --words: 12px; gap: 0; padding: 0; } [data-cabinet] [data-menu] > [data-actions][data-actions] { gap: 6px 2px; padding: 4px; } [data-cabinet] [data-menu] [data-actions][data-actions] button:first-of-type { --least: 64px; --words: 12px; } [data-cabinet] [data-menu] [data-actions][data-actions] button:not(:first-of-type) { --size: 46px; --least: 56px; --words: 11px; } }
@media (max-height: 420px) { [data-cabinet] { --tall: 72px; } [data-cabinet][data-slim] { --tall: 70px; } }
@media (max-height: 340px) { [data-cabinet][data-cabinet][data-cabinet] { --tall: 56px; } [data-cabinet][data-screen=beside] > [data-part=status] { margin-block: 0; padding-block: 3px; } [data-cabinet] > [data-many] { --size: 40px; --least: 42px; --words: 11px; padding: 0 0 6px !important; gap: 4px 0 !important; } [data-cabinet] [data-menu] > [data-actions][data-actions] { gap: 4px; padding: 4px; } [data-cabinet] [data-menu] [data-actions][data-actions] button:first-of-type { --least: 60px; --words: 13px; } [data-cabinet] [data-menu] [data-actions][data-actions] button:not(:first-of-type) { --size: 44px; --least: 56px; --words: 11px; } [data-cabinet] [data-menu][data-menu] > [data-said][data-said] { padding-block: 2px; } }
@media (prefers-reduced-motion: reduce) { [data-cabinet] [data-actions] button::before { animation: none !important; } }`;

/**
 * Puts the parts of a cabinet around a game: the lit sign, the black frame of
 * the screen, and the control panel with its joysticks. `createScreen` calls it
 * and lays everything out, so use that instead.
 *
 * Any button with a `data-push` attribute in it is an arcade push button. Set
 * its color with `--push`, and add `data-small` for the size of a start button.
 * Where there is a mouse, `data-key` names the key that presses it, if the panel is beside the game.
 *
 * @ideas arcade cabinet; arcade push button; joystick on screen
 */
export function createCabinet(
    /** The page's `body`. */
    host: HTMLElement,
    /** The game's name, for the sign. */
    title: string,
    /** Its colors, and how many joysticks it has. */
    { look = {}, sticks }: Readonly<{ look?: Cabinet; sticks: number }>,
) {
    const { panel = '#d8342b', trim = '#17121c', marquee = '#ffd65c' } = look;
    const colors = look.buttons ?? BUTTONS;
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    host.dataset.cabinet = '';
    host.dataset.sticks = String(sticks);
    const set = (name: string, value: string) =>
        host.style.setProperty(name, value);
    // In place of the page's color, also where the phone shows its own bars.
    for (const part of [document.documentElement, host])
        part.style.background = trim;
    set('--panel', panel);
    set('--case', trim);
    set('--sign', marquee);
    set('--start', colors[0]);
    set('--second', colors[1] ?? colors[0]);
    if (look.art) set('--art', look.art);

    const add = (name: string) => {
        const part = document.createElement('div');
        part.dataset.part = name;
        host.append(part);
        return part;
    };
    const sign = document.createElement('b');
    sign.textContent = title;
    const lit = add('marquee');
    lit.append(sign);
    const board = add('panel');
    const bezel = add('bezel');
    const balls = Array.from({ length: sticks }, (_, which) =>
        addPanelStick(host, which),
    );

    /** Makes a button an arcade push button in the panel's next color. */
    function push(button: HTMLButtonElement, at = 0) {
        button.dataset.push = '';
        button.style.setProperty('--push', colors[at % colors.length]);
    }
    /**
     * Makes the joysticks as large as the free part of the panel allows. The panel
     * never grows for them, because that would take height from the game.
     */
    function size(beside: boolean, all: DOMRect) {
        const safe =
            Number.parseFloat(getComputedStyle(host).paddingBottom) || 0;
        const many = host.querySelector('[data-part=tools][data-many]');
        const score = host.querySelector('[data-part=status]');
        const over = Math.max(
            lit.getBoundingClientRect().bottom,
            score?.getBoundingClientRect().bottom ?? 0,
        );
        const high = all.bottom - over;
        // Under a tall score, it may fill what is left up to its usual size.
        const low = Math.min(108, high - 16);
        const part = host.hasAttribute('data-alone')
            ? STICK_PART.alone
            : many
              ? STICK_PART.many
              : STICK_PART.tools;
        const most = beside
            ? [lit.getBoundingClientRect().width, Math.max(high * 0.6, low)]
            : [all.width * part, all.height - safe - 8];
        set(
            '--stick',
            `${Math.max(64, Math.floor(Math.min(STICK_MOST, ...most)))}px`,
        );
    }
    /** Tells the menus where the screen and the free part of the panel are. */
    function place(stage: HTMLElement) {
        const beside = host.dataset.screen === 'beside';
        const screen = stage.getBoundingClientRect();
        const frame = bezel.getBoundingClientRect();
        const all = board.getBoundingClientRect();
        size(beside, all);
        const left = beside
            ? frame.right
            : host.hasAttribute('data-alone')
              ? all.left
              : balls[0]?.getBoundingClientRect().right ?? all.left;
        const places = {
            screen,
            // A menu with much to say takes the whole height, also where the frame doesn't.
            frame: beside
                ? {
                      x: frame.left,
                      y: all.top,
                      width: frame.width,
                      height: all.height,
                  }
                : frame,
            panel: {
                x: left,
                y: all.top,
                width: beside
                    ? Math.min(REACH, all.right - left)
                    : all.right - left,
                height: all.height,
            },
        };
        for (const [name, { x, y, width, height }] of Object.entries(places))
            for (const [side, size] of Object.entries({
                x,
                y,
                w: width,
                h: height,
            }))
                set(`--${name}-${side}`, `${size}px`);
        const { width } = lit.getBoundingClientRect();
        set('--letters', `${(width - 26) / (title.length * 0.76)}px`);
    }
    return { push, place };
}
