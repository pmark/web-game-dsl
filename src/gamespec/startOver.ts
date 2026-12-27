import { tapWithAnyFinger } from './touch.js';

/** A second tap sooner than this may be the same tap, from a thumb that bounced. */
const BOUNCE_MS = 300;
/** How long it waits for the second tap. */
const WAIT_MS = 3000;

/**
 * Makes the button that every game needs: it ends a run that is under way and
 * starts a new one, without losing first. It goes at the end of `place`, which
 * should be beside the Pause or sound button and never over the game.
 *
 * It takes two taps, so that a stray thumb can't end a good run. The first one
 * asks for another, and the game goes on meanwhile. It also works while another
 * finger steers. The page's own CSS says how it looks.
 *
 * `begin` runs after the second tap. It should do what Play again does: go back
 * to the first level with a score of 0, stop any timer that would start the
 * next level, and keep best scores and unlocks.
 *
 * The scaffold has this button already. Every other page needs it, or a Start
 * over in the menu that its Pause button opens.
 *
 * @ideas restart button; reset the game; start over; new game; give up a run; quit without losing
 */
export function createStartOver(place: Element, begin: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'start-over';
    let askedAt: number | undefined;
    let calm: ReturnType<typeof setTimeout> | undefined;

    function ask(asks: boolean) {
        clearTimeout(calm);
        askedAt = asks ? performance.now() : undefined;
        // The shorter words must not make the buttons beside it move.
        button.style.minWidth = asks ? `${button.offsetWidth}px` : '';
        button.style.boxShadow = asks ? 'inset 0 0 0 3px currentColor' : '';
        button.textContent = asks ? 'Tap again' : 'Start over';
        button.setAttribute(
            'aria-label',
            asks ? 'Press again to start over' : 'Start over',
        );
        if (asks) calm = setTimeout(() => ask(false), WAIT_MS);
    }

    button.addEventListener('click', () => {
        if (askedAt === undefined) {
            ask(true);
            return;
        }
        if (performance.now() - askedAt < BOUNCE_MS) return;
        ask(false);
        // Or the space bar, which some games use, would press it again.
        button.blur();
        begin();
    });
    tapWithAnyFinger((pressed) => pressed === button);
    ask(false);
    button.style.display = 'none';
    place.append(button);

    return {
        /**
         * Shows it while there is a run to give up, also while that is paused
         * or between two levels. Before and after a run, Start and Play again
         * do the same. It starts out hidden.
         */
        show(shows: boolean) {
            button.style.display = shows ? '' : 'none';
            if (!shows) ask(false);
        },
    };
}
