/**
 * Holding, tapping twice, pinching and dragging belong to the game, as they do
 * in an app. What people type can still be selected, and so can a log or a
 * report when there is a mouse.
 */
const STYLE = `
html {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    text-size-adjust: 100%;
    touch-action: pan-x pan-y;
    overscroll-behavior: none;
}
img, a { -webkit-user-drag: none; }
input, textarea, [contenteditable] {
    -webkit-user-select: text;
    user-select: text;
}
@media (pointer: fine) {
    pre { -webkit-user-select: text; user-select: text; }
}`;

/** What a finger presses or types in instead of steering the game. */
const CONTROLS =
    'a, button, input, label, select, textarea, [data-touch], [data-menu]';

/**
 * Whether a touch or a key there is for a button, a field or a menu, and not for
 * the game.
 *
 * @ideas buttons beside the game; type a name or a seed
 */
export function isControl(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest(CONTROLS) !== null;
}

/**
 * Whether a key there is typed into a field, and so isn't for the game.
 *
 * @ideas type a name or a seed; keys beside a text field
 */
export function isTyping(target: EventTarget | null): boolean {
    const element = target as Partial<Element> | null;
    return element?.closest?.('input, select, textarea') != null;
}

/**
 * Makes a page treat touches the way an app does. Holding a finger down never
 * selects anything or opens a menu. Two quick taps or a pinch don't zoom,
 * pulling down doesn't reload, taps don't flash, and a drag on `surface`
 * doesn't scroll. The rest of a long page still scrolls, and keys, buttons and
 * screen readers work as usual.
 *
 * `play` calls this for its canvas, so a game that uses `play` needs nothing.
 * Every other game page must call it for whatever the player touches.
 *
 * @ideas mobile web game; feel like an app; stop text selection; stop the long-press menu; stop zooming; stop pull to refresh
 */
export function touchLikeApp(surface: HTMLElement) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    // First, so that a page's own rules win.
    document.head.prepend(style);
    surface.style.touchAction = 'none';
    const refuse = (event: Event) => event.preventDefault();
    // Safari starts selecting on a held touch unless the touch is claimed.
    surface.addEventListener('touchstart', refuse, { passive: false });
    surface.addEventListener('contextmenu', refuse);
    // Only Safari has this. It ignores `touch-action` for some pinches.
    document.addEventListener('gesturestart', refuse, { passive: false });
}

/**
 * Browsers don't click a button while two fingers are down, but a player who
 * steers with one thumb presses buttons with the other. This clicks it for
 * them, for each button that `ours` accepts. It listens to the whole page,
 * because the other finger may rest beside the game. Abort `signal` to stop it.
 *
 * `mountOverlay` and `createScreen` call this for their own buttons.
 *
 * @ideas press a button while steering; buttons for two thumbs
 */
export function tapWithAnyFinger(
    ours: (button: HTMLButtonElement) => boolean,
    signal?: AbortSignal,
) {
    const fingers = new Set<number>();
    /** Whether two fingers have been down since the first one landed. */
    let shared = false;
    let tapped: Element | undefined;
    const buttonAt = (event: Event) =>
        (event.target as Element).closest('button');

    function down(event: PointerEvent) {
        tapped = undefined;
        if (event.pointerType !== 'touch') return;
        // A primary finger is the first, so forget any whose end was missed.
        if (event.isPrimary) {
            fingers.clear();
            shared = false;
        }
        fingers.add(event.pointerId);
        // A later finger means that another is down, even one from before the
        // overlay was here.
        if (!event.isPrimary || fingers.size > 1) shared = true;
    }
    function up(event: PointerEvent) {
        fingers.delete(event.pointerId);
        const button = buttonAt(event);
        if (event.pointerType !== 'touch' || !shared || !button) return;
        if (!ours(button)) return;
        const box = button.getBoundingClientRect();
        const { clientX: x, clientY: y } = event;
        // Sliding off a button before letting go cancels the press.
        if (x < box.left || x > box.right || y < box.top || y > box.bottom)
            return;
        button.click();
        tapped = button;
    }
    function click(event: MouseEvent) {
        // If a browser clicks as well, the press must not count twice. A key
        // press has a `detail` of 0.
        if (!event.isTrusted || !event.detail || !tapped) return;
        if (buttonAt(event) !== tapped) return;
        tapped = undefined;
        event.preventDefault();
        event.stopPropagation();
    }
    const options = { capture: true, signal };
    document.addEventListener('pointerdown', down, options);
    document.addEventListener('pointerup', up, options);
    document.addEventListener(
        'pointercancel',
        (event) => fingers.delete(event.pointerId),
        options,
    );
    document.addEventListener('click', click, options);
}
