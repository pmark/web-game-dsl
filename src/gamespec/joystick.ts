/** The joystick that every game steers with. Change how it looks or feels here, and it changes in all of them. */
import { createStick } from './pilot.js';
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

/**
 * Shows sticks under the thumbs that hold them, anywhere on `area`, and keeps the
 * browser from using those touches itself. `createJoystick` does this for its own
 * stick. Use it for a stick from `createStick` or `createSticks`, such as one that
 * flies a pilot.
 *
 * @ideas show a floating joystick; draw both thumb sticks
 */
export function showSticks(
    /** What the sticks listen to. It needs a CSS `position`, as `createScreen` gives the page. */
    area: HTMLElement,
    /** The sticks to show. */
    sticks: readonly Pick<ReturnType<typeof createStick>, 'finger'>[],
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
            for (const { stick, ring, knob } of shown) {
                const finger =
                    hidden || !playing() ? undefined : stick.finger();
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
 * The joystick for a kind with `pointer` movement. It appears wherever a thumb
 * lands on the page, so that the thumb never covers the game. Holding still moves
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
}: Readonly<{
    /** Where thumbs may land. Defaults to the whole page. */
    area?: HTMLElement;
    /** Always goes at full speed, however far the thumb slides. */
    steady?: boolean;
    /** Whether touches are for the game now, and not for a menu. */
    playing: () => boolean;
}>) {
    const stick = createStick(area, {
        slide: SLIDE,
        steady,
        slack: steady ? STEADY_SLACK : SLACK,
        takes: ({ target }) => !isControl(target),
        playing,
    });
    const { draw } = showSticks(area, [stick], SLIDE, playing);
    return {
        /** Where it points, at most 1 long, or nothing while nobody holds it. */
        read: stick.read,
        /** Shows it under the thumb. Call it in every frame. `hidden` is for while a finger does something else. */
        draw: (hidden?: boolean) => draw(hidden),
        /** Lets go, such as when the game pauses. */
        release() {
            stick.release();
            draw();
        },
    };
}
