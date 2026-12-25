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
