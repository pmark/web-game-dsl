/** The joystick that every game steers with. Change how it looks or feels here, and it changes in all of them. */
import { showHand } from './howTo.js';
import { CURVE, createStick } from './pilot.js';
import type { Point } from './spec.js';
import { isControl } from './touch.js';

/** How far a thumb slides for full speed, in CSS pixels. */
const SLIDE = 64;
/** A thumb that only rests there is never quite still, by this part of a full slide. */
const SLACK = 0.08;
/** The same for one that always goes at full speed, which would show a slip more. */
const STEADY_SLACK = 0.2;

const STYLE = `
[data-joystick] { position: absolute; top: 0; left: 0; visibility: hidden; pointer-events: none; }
[data-joystick]::before { content: ""; position: absolute; width: calc(2 * var(--slide)); height: calc(2 * var(--slide)); margin: calc(-2px - var(--slide)); border: 2px solid #ffffff80; border-radius: 50%; box-shadow: 0 0 0 2px #0000002e, inset 0 0 0 2px #0000002e; }
[data-joystick] i { position: absolute; width: 48px; height: 48px; margin: -24px; border-radius: 50%; background: #ffffff60; box-shadow: 0 0 0 2px #0000002e; }`;

/** A length on the panel's stick, which the cabinet makes as large as its panel allows. */
const size = (part: number) => `calc(var(--stick, 108px) * ${part})`;
/** How far the ball leans, as a part of the stick's size. */
const LEAN = 0.185;
/** How the stick on a cabinet's panel looks: a plate, a steel shaft and a ball. */
const PANEL_STYLE = `
[data-part=joystick] { position: relative; width: var(--stick, 108px); height: var(--stick, 108px); pointer-events: none; }
[data-part=joystick]::before { content: ""; position: absolute; inset: ${size(
    0.1,
)}; border-radius: 50%; background: radial-gradient(circle, #000 0 20%, #26262b 22% 60%, #0f0f12 100%); box-shadow: 0 0 0 3px #0000004d, 0 2px 0 3px #ffffff40; }
[data-part=joystick] > i { position: absolute; left: 50%; top: 50%; border-radius: 50%; will-change: transform; }
[data-part=joystick] > i:first-of-type { width: ${size(0.15)}; height: ${size(
    0.15,
)}; margin: ${size(-0.075)}; background: linear-gradient(90deg, #777, #eee 40%, #888); }
[data-part=joystick] > i:last-of-type { width: ${size(0.56)}; height: ${size(
    0.56,
)}; margin: ${size(-0.31)} ${size(-0.28)}; background: radial-gradient(circle at 34% 26%, #fff, #fff0 26%), radial-gradient(circle at 40% 34%, #fff0 30%, #00000080 100%), var(--start, #e5281f); box-shadow: 0 9px 12px #00000080; }
/* It leans with the hand that shows a new player how to steer. */
[data-part=joystick][data-shown] > i:last-of-type { --far: ${size(LEAN)}; animation: how-to-stick 4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { [data-part=joystick] > i { animation: none !important; } }`;

/**
 * Puts a joystick on a cabinet's control panel. `createCabinet` calls it. It leans
 * by itself with the thumb, because `showSticks` finds it on the page.
 */
export function addPanelStick(
    /** What to put it in. */
    host: HTMLElement,
    /** 0 for the stick that moves, 1 for one that aims. */
    which: number,
): HTMLElement {
    if (which === 0) {
        const style = document.createElement('style');
        style.textContent = PANEL_STYLE;
        document.head.append(style);
    }
    const stick = document.createElement('div');
    stick.dataset.part = 'joystick';
    stick.dataset.which = String(which);
    stick.setAttribute('aria-hidden', 'true');
    stick.append(document.createElement('i'), document.createElement('i'));
    host.append(stick);
    return stick;
}

/**
 * Leans a joystick on the cabinet's panel. `showSticks` does this for its own
 * sticks. Use it for a control that a page made itself, so that the panel shows it.
 */
export function leanStick(
    /** The page's `[data-part=joystick]`. Nothing happens without one. */
    stick: Element | null,
    /** Where it leans, at most 1 long. It stands up straight without it. */
    way: Point = { x: 0, y: 0 },
) {
    if (!stick) return;
    const [shaft, ball] = Array.from(stick.children) as HTMLElement[];
    const part = (along: number, far: number) =>
        size(Math.round(along * far * 1000) / 1000);
    const to = (far: number) =>
        `translate(${part(way.x, far)}, ${part(way.y, far)})`;
    const leaned = to(LEAN);
    if (ball.style.transform === leaned) return;
    ball.style.transform = leaned;
    shaft.style.transform = to(LEAN / 2);
}

/**
 * Shows what the sticks do, and keeps the browser from using those touches itself.
 * The joysticks of an arcade cabinet lean. Under a thumb that lands anywhere else on `area`, a
 * ring appears, so that the player sees that it steers from there too. Until the first touch,
 * a hand over the game shows that a thumb may slide anywhere. `createJoystick` does this for its own
 * stick. Use it for a stick from `createStick` or `createSticks`, such as one that
 * flies a pilot.
 *
 * @ideas show a floating joystick; draw both thumb sticks
 */
export function showSticks(
    /** What the sticks listen to. It needs a CSS `position`, as `createScreen` gives the page. */
    area: HTMLElement,
    /** The sticks to show. */
    sticks: readonly Pick<ReturnType<typeof createStick>, 'finger' | 'read'>[],
    /** How far their thumbs slide for full speed, in CSS pixels. */
    slide: number,
    /** Whether touches are for the game now, and not for a menu. */
    playing: () => boolean,
    /** Whether to show the hand to whoever plays now. Not for a bot, or where the page shows something better. */
    teaches: () => boolean = () => true,
) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    // First, so that a page's own rules win.
    document.head.prepend(style);
    const shown = sticks.map((stick) => {
        const ring = document.createElement('div');
        ring.dataset.joystick = '';
        ring.style.setProperty('--slide', `${slide}px`);
        const knob = document.createElement('i');
        ring.append(knob);
        area.append(ring);
        /** The thumb that was down last, and whether it landed on the panel's own stick, which then is enough to see. */
        const held: { id?: number; onPanel: boolean } = { onPanel: false };
        return { stick, ring, knob, held };
    });
    const sticksOnPanel = () => area.querySelectorAll('[data-part=joystick]');
    /** Whether a place on `area` is on one of the panel's sticks. */
    function onPanel({ x, y }: Point) {
        const { left, top } = area.getBoundingClientRect();
        return Array.from(sticksOnPanel()).some((stick) => {
            const box = stick.getBoundingClientRect();
            return (
                x + left >= box.left &&
                x + left <= box.right &&
                y + top >= box.top &&
                y + top <= box.bottom
            );
        });
    }
    let taught = false;
    /** Takes the hand away. */
    let taken: (() => void) | undefined;
    /** Shows a new player, once, that a thumb may slide anywhere. */
    function teach() {
        // A person may still play after a bot.
        if (taught || !teaches()) return;
        // Not under a menu, such as a map of places.
        if (document.querySelector('[data-menu]:not([hidden])')) return;
        taught = true;
        if (sticks.some((stick) => stick.read())) return;
        const panel = Array.from(sticksOnPanel());
        const hide = showHand(
            sticks.length > 1 ? 'thumbs' : 'stick',
            area.querySelector('[data-part=stage]') ?? area,
            sticks.length > 1
                ? 'One thumb moves, one aims'
                : globalThis.matchMedia?.('(hover: hover) and (pointer: fine)')
                          .matches
                  ? 'Arrow keys, or drag anywhere'
                  : 'Slide anywhere',
            () => {
                for (const stick of panel) stick.removeAttribute('data-shown');
            },
        );
        if (sticks.length === 1)
            for (const stick of panel)
                stick.toggleAttribute('data-shown', true);
        taken = hide;
    }
    // Safari has to be told when the touch starts that it isn't a scroll.
    area.addEventListener(
        'touchstart',
        (event) => {
            if (playing() && !isControl(event.target)) event.preventDefault();
        },
        { passive: false },
    );
    return {
        /** Moves the sticks to their thumbs, or hides them while nothing is played. Call it in every frame. `hidden` is for while a finger does something else. */
        draw(hidden = false) {
            const away = hidden || !playing();
            if (playing()) teach();
            else {
                taken?.();
                taken = undefined;
            }
            const panel = sticksOnPanel();
            for (const [
                which,
                { stick, ring, knob, held },
            ] of shown.entries()) {
                leanStick(
                    panel[which] ?? null,
                    away ? undefined : stick.read(),
                );
                const finger = stick.finger();
                if (finger && finger.id !== held.id)
                    held.onPanel = onPanel(finger.from);
                held.id = finger?.id;
                const seen = finger && !away && !held.onPanel;
                ring.style.visibility = seen ? 'visible' : 'hidden';
                if (!seen) continue;
                const { from, to } = finger;
                ring.style.transform = `translate(${from.x}px, ${from.y}px)`;
                knob.style.transform = `translate(${to.x - from.x}px, ${
                    to.y - from.y
                }px)`;
            }
        },
    };
}

/**
 * The joystick for a kind with `pointer` movement. A thumb may land anywhere on the
 * page, so that it never covers the game. The stick on the cabinet's panel leans with it, and
 * a ring appears under a thumb that is somewhere else. Holding still moves
 * nothing, and sliding moves the kind that way: slowly for a small slide, and faster and
 * faster up to a full one. The arrow keys and WASD work too.
 *
 * `play` makes one when it gets `joystick`, and the scaffold does so for every game
 * that needs it. Only a page with a loop of its own has to call this.
 *
 * @ideas virtual joystick; floating joystick; thumb stick; directional pad; walk with one thumb
 */
export function createJoystick({
    area = document.body,
    steady = false,
    playing,
    keys = () => 1,
    teaches,
}: Readonly<{
    /** Where thumbs may land. Defaults to the whole page. */
    area?: HTMLElement;
    /** Always goes at full speed, however far the thumb slides. */
    steady?: boolean;
    /** Whether touches are for the game now, and not for a menu. */
    playing: () => boolean;
    /** How hard a key pushes now, as a part of a full slide. A key can't be pushed gently by hand. Defaults to all of it. */
    keys?: () => number;
    /** Whether to show whoever plays now, once, that a thumb may slide anywhere. Not for a bot. Defaults to yes. */
    teaches?: () => boolean;
}>) {
    const stick = createStick(area, {
        slide: SLIDE,
        curve: CURVE,
        steady,
        slack: steady ? STEADY_SLACK : SLACK,
        takes: ({ target }) => !isControl(target),
        playing,
    });
    /** The same way, but only as hard as keys push if no finger does it. */
    function read(): Point | undefined {
        const way = stick.read();
        if (!way || stick.finger()) return way;
        const hard = keys();
        return { x: way.x * hard, y: way.y * hard };
    }
    const { draw } = showSticks(
        area,
        [{ finger: stick.finger, read }],
        SLIDE,
        playing,
        teaches,
    );
    return {
        /** Where it points, at most 1 long, or nothing while nobody holds it. */
        read,
        /** Shows it under the thumb. Call it in every frame. `hidden` is for while a finger does something else. */
        draw: (hidden?: boolean) => draw(hidden),
        /** Lets go, such as when the game pauses. */
        release() {
            stick.release();
            draw();
        },
        /** Lets go, and waits until whoever still holds it presses again. */
        regrip() {
            stick.regrip();
            draw();
        },
    };
}
