/** A box for the number that a random game is made from, with a die to roll a new one. */

const STYLE = `
[data-dice] { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 10px; margin: .8em 0 0; }
[data-dice] :is(div, label) { display: flex; align-items: center; justify-content: center; gap: 8px; font-weight: 700; line-height: 1.15; }
[data-dice] input { box-sizing: border-box; flex: none; width: 96px; height: 48px; padding: 0 4px; border: 2px solid #ffffff59; border-radius: 12px; background: #0006; color: inherit; font: 700 18px ui-monospace, Menlo, monospace; text-align: center; -webkit-user-select: text; user-select: text; }
[data-dice] button { height: 48px; margin: 0; border: 0; border-radius: 12px; font: inherit; font-weight: 700; touch-action: manipulation; cursor: pointer; }
[data-dice] button[type=button] { flex: none; width: 48px; padding: 0; background: #f8f3e6; box-shadow: inset 0 -4px 0 #0003; }
[data-dice] button[type=submit] { padding: 0 16px; background: #ffffff2e; color: inherit; }
[data-dice] svg { display: block; width: 100%; height: 100%; fill: #1a1420; }
[data-dice] small { flex: 1 0 100%; margin: 0; font-size: .9em; line-height: 1.3; }
@media (max-height: 340px) { [data-dice] { gap: 4px 8px; margin-top: 4px; } [data-dice] input { width: 84px; height: 44px; } [data-dice] button { height: 44px; } [data-dice] small { font-size: .8em; line-height: 1.2; } }
[data-dice] :focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }`;

/** The dots of each side of a die, as x and y from 0 to 2. */
const SIDES = [
    '11',
    '0022',
    '001122',
    '00022022',
    '0002112022',
    '000102202122',
];
const FACES = 1_000_000;

/** A whole number from 0 to 999999, small enough to read out to a friend. */
const roll = () => Math.floor(Math.random() * FACES);

/** What someone typed, without anything but its digits. */
const read = (typed: string) => Number(typed.replace(/\D/g, '')) % FACES;

/**
 * What to say beside the die, and what to do with the number.
 *
 * @plain
 */
export type DiceOptions = Readonly<{
    /** What the number is, in the game's own words, such as `Keep number`. Players don't know the word "seed". */
    label: string;
    /** What it does, in a sentence or two, such as `Every number builds a different keep.` */
    about: string;
    /** The number to show first. */
    seed: number;
    /** Starts the game made from the number, when Enter or the `go` button is pressed. */
    start: (seed: number) => void;
    /** The name of a button that calls `start`. Leave it out if the menu has a button that starts the number in `seed()`. */
    go?: string;
}>;

/**
 * What `createDice` makes.
 *
 * @plain
 */
export type Dice = Readonly<{
    /** Goes in a menu, as its `content` or in React. */
    element: HTMLFormElement;
    /** The number that is showing now. */
    seed: () => number;
}>;

/**
 * Lets a player choose the number that a random level or run is made from: type
 * one that a friend gave them, or roll the die for a surprise. Any game that
 * shows its seed should use this, so that nobody has to think of a number.
 *
 * Rolling only changes the number, so it never ends the game being played.
 *
 * @ideas roll the dice; random seed; type a seed; share a level with a friend; play the same run again; new random level
 */
export function createDice(options: DiceOptions): Dice {
    const { label, about, seed, start, go } = options;
    const element = document.createElement('form');
    element.dataset.dice = '';
    const style = document.createElement('style');
    style.textContent = STYLE;

    const box = document.createElement('input');
    box.inputMode = 'numeric';
    box.autocomplete = 'off';
    box.maxLength = String(FACES - 1).length;
    box.value = String(seed);
    const name = document.createElement('label');
    name.append(label, box);

    const die = document.createElement('button');
    die.type = 'button';
    die.setAttribute('aria-label', `Roll a new ${label.toLowerCase()}`);
    const turnUp = (side: number) => {
        const dots = SIDES[side].match(/../g) ?? [];
        const drawn = dots.map(
            ([x, y]) =>
                `<circle cx="${12 + 12 * Number(x)}" cy="${
                    12 + 12 * Number(y)
                }" r="4"/>`,
        );
        die.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${drawn.join(
            '',
        )}</svg>`;
    };
    turnUp(4);
    die.addEventListener('click', () => {
        box.value = String(roll());
        turnUp(Math.floor(Math.random() * SIDES.length));
        if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
            return;
        die.animate?.(
            [
                { transform: 'rotate(-360deg) scale(.7)' },
                { transform: 'rotate(20deg) scale(1.15)', offset: 0.75 },
                { transform: 'none' },
            ],
            { duration: 380, easing: 'ease-out' },
        );
    });

    const said = document.createElement('small');
    said.textContent = about;
    const row = document.createElement('div');
    row.append(name, die);
    element.append(style, row);
    if (go) {
        const button = document.createElement('button');
        button.type = 'submit';
        button.textContent = go;
        element.append(button);
    }
    element.append(said);
    element.addEventListener('submit', (event) => {
        event.preventDefault();
        start(read(box.value));
    });
    return { element, seed: () => read(box.value) };
}
