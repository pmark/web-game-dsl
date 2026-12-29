/** The joystick that every game steers with. Change how it looks or feels here, and it changes in all of them. */
import { createStick } from './pilot.js';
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
[data-joystick]::before { content: ""; position: absolute; width: calc(2 * var(--slide)); height: calc(2 * var(--slide)); margin: calc(-2px - var(--slide)); border: 2px solid #ffffff50; border-radius: 50%; }
[data-joystick] i { position: absolute; width: 48px; height: 48px; margin: -24px; border-radius: 50%; background: #ffffff48; }`;

/** How the stick on a cabinet's panel looks: a plate, a steel shaft and a ball. */
const PANEL_STYLE = `
[data-part=joystick] { position: relative; width: 108px; height: 108px; pointer-events: none; }
[data-part=joystick]::before { content: ""; position: absolute; inset: 14px; border-radius: 50%; background: radial-gradient(circle, #000 0 20%, #26262b 22% 60%, #0f0f12 100%); box-shadow: 0 0 0 3px #0000004d, 0 2px 0 3px #ffffff40; }
[data-part=joystick] > i { position: absolute; left: 50%; top: 50%; border-radius: 50%; will-change: transform; }
[data-part=joystick] > i:first-of-type { width: 16px; height: 16px; margin: -8px; background: linear-gradient(90deg, #777, #eee 40%, #888); }
[data-part=joystick] > i:last-of-type { width: 58px; height: 58px; margin: -33px -29px; background: radial-gradient(circle at 34% 26%, #fff, #fff0 26%), radial-gradient(circle at 40% 34%, #fff0 30%, #00000080 100%), var(--start, #e5281f); box-shadow: 0 9px 12px #00000080; }`;
/** How far the ball leans, in CSS pixels. */
const LEAN = 20;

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
    const to = (far: number) =>
        `translate(${Math.round(way.x * far)}px, ${Math.round(way.y * far)}px)`;
    const leaned = to(LEAN);
    if (ball.style.transform === leaned) return;
    ball.style.transform = leaned;
    shaft.style.transform = to(LEAN / 2);
}

/**
 * Shows what the sticks do, and keeps the browser from using those touches itself.
 * The joysticks of an arcade cabinet lean. On a page without one, the sticks appear
 * under the thumbs that hold them, anywhere on `area`. `createJoystick` does this for its own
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
        return { stick, ring, knob };
    });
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
            const panel = area.querySelectorAll('[data-part=joystick]');
            for (const [which, { stick, ring, knob }] of shown.entries()) {
                if (panel[which]) {
                    leanStick(panel[which], away ? undefined : stick.read());
                    continue;
                }
                const finger = away ? undefined : stick.finger();
                ring.style.visibility = finger ? 'visible' : 'hidden';
                if (!finger) continue;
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
 * page, so that it never covers the game. The stick on the cabinet's panel leans with it, or
 * one appears under the thumb on a page without a cabinet. Holding still moves
 * nothing, and sliding moves the kind that way. The arrow keys and WASD work too.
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
}: Readonly<{
    /** Where thumbs may land. Defaults to the whole page. */
    area?: HTMLElement;
    /** Always goes at full speed, however far the thumb slides. */
    steady?: boolean;
    /** Whether touches are for the game now, and not for a menu. */
    playing: () => boolean;
    /** How hard a key pushes now, as a part of a full slide. A key can't be pushed gently by hand. Defaults to all of it. */
    keys?: () => number;
}>) {
    const stick = createStick(area, {
        slide: SLIDE,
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
