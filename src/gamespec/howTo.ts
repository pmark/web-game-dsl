/** How to play, in three pictures or four, for someone who can't read yet. */
import type { Picture } from './sprites.js';

/**
 * What the thumb does: `stick`, `tap`, `slide`, `slideUp`, `flick` or `thumbs`.
 * One hand is drawn for each, the same in every game.
 *
 * @plain
 */
export type Hand =
    /** Slides a thumb, anywhere, which is the joystick. For anything that is steered. */
    | 'stick'
    /** One touch on the game. */
    | 'tap'
    /** Drags something from side to side. */
    | 'slide'
    /** Slides up, as for a take-off. */
    | 'slideUp'
    /** Pulls back and lets go. */
    | 'flick'
    /** Two thumbs, one to walk and one to aim. */
    | 'thumbs';

/**
 * One of the three pictures.
 *
 * @plain
 */
export type HowToStep = Readonly<{
    /** Names of the game's own pictures, in the order they are met. Two at most to get, three to keep away from. */
    pictures: readonly string[];
    /** Three words or fewer, for whoever sits beside the child. */
    words: string;
}>;

/**
 * How to play, told in three pictures made of the game's own art: what to do,
 * what to get and what to keep away from. Keep each to one idea. Whatever else
 * the game has can wait until the player meets it.
 *
 * The scaffold shows it on the title and Pause menus in place of the words of
 * `instructions`, which stay behind a button for a grown-up.
 *
 * @ideas instructions without words; tutorial for small children; how to play in pictures; onboarding for players who can't read; icon instructions; accessible instructions
 * @example { hand: 'stick', hero: 'queen', do: 'Slide anywhere', get: { pictures: ['flower', 'hive'], words: 'Flowers, then home' }, avoid: { pictures: ['bramble', 'cloud'], words: 'Watch out' }, say: 'Fly to the flowers. Then bring everyone home.' }
 */
export type HowTo = Readonly<{
    /** What the thumb does. */
    hand: Hand;
    /** The picture of what the player moves. */
    hero: string;
    /** Three words or fewer for the first picture, such as `Slide anywhere`. */
    do: string;
    /** What to reach or collect. Drawn after the hero, with arrows between and a green tick. */
    get: HowToStep;
    /**
     * How many seconds there are, when the clock is what the game is about.
     * Drawn as a stopwatch with the number, beside what to get.
     */
    seconds?: number;
    /**
     * One button worth knowing from the start, and what pressing it does, such
     * as a quack and the fox it scares. Drawn as a push button under a finger,
     * then the pictures, with a green tick. The button has the color of the
     * game's first one. Leave it out unless the game is
     * unfair without it, because four pictures are harder than three.
     */
    press?: HowToStep;
    /** What ends the fun. Drawn with a red cross. */
    avoid: HowToStep;
    /** One or two short sentences that a Listen button reads aloud. */
    say: string;
}>;

const INK = '#1b1b1f';
const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
/** The one hand: a pointing finger, with its tip at 0,0. */
const FINGER = `<path d="M-8 4a8 8 0 0 1 16 0v22l12 3a8 8 0 0 1 6 9l-3 20a10 10 0 0 1-10 8h-17a10 10 0 0 1-8-5l-13-22a7 7 0 0 1 11-8l6 6z" fill="#fff" ${LINE}/>`;
const RIPPLE =
    '<circle r="13" fill="none" stroke="#fff" stroke-width="3"/><circle r="22" fill="none" stroke="#fff" stroke-width="2.5" opacity=".55"/>';
const arrow = (x1: number, y1: number, x2: number, y2: number) => {
    const way = Math.atan2(y2 - y1, x2 - x1);
    const barb = (turn: number) =>
        `${(x2 - 13 * Math.cos(way + turn)).toFixed(1)} ${(
            y2 -
            13 * Math.sin(way + turn)
        ).toFixed(1)}`;
    const d = `M${x1} ${y1}L${x2} ${y2}M${barb(0.5)}L${x2} ${y2}L${barb(-0.5)}`;
    return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
};
/** The ring that appears under a thumb, with a sign on each side for the ways to slide. */
const RING = [
    ['#1b1b1f', 9],
    ['#fff', 4],
]
    .map(
        ([color, width]) =>
            `<g fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="44" r="27"/><path d="M44 9l6-5 6 5M44 79l6 5 6-5M15 38l-5 6 5 6M85 38l5 6-5 6"/></g>`,
    )
    .join('');
const finger = (x: number, y: number, scale = 1) =>
    `<g data-moves><g transform="translate(${x} ${y}) scale(${scale})">${FINGER}</g></g>`;
/** Each hand on a page of 100 by 100. What is in `data-moves` shows the gesture. */
const HANDS: Readonly<Record<Hand, string>> = {
    stick: `${RING}${finger(50, 44, 0.7)}`,
    tap: `<g transform="translate(50 34)">${RIPPLE}</g>${finger(50, 36, 0.85)}`,
    slide: `${arrow(34, 22, 10, 22)}${arrow(66, 22, 90, 22)}${finger(
        50,
        34,
        0.85,
    )}`,
    slideUp: `${arrow(22, 84, 22, 16)}${finger(60, 34, 0.85)}`,
    flick: `<path d="M78 22L38 50" stroke="#fff" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round"/>${arrow(
        80,
        20,
        96,
        9,
    )}${finger(36, 48, 0.8)}`,
    thumbs: `<g transform="translate(28 30)">${RIPPLE}</g><g transform="translate(72 30)">${RIPPLE}</g>${finger(
        28,
        32,
        0.68,
    )}${finger(72, 32, 0.68)}`,
};
const TICK = `<svg viewBox="-25 -25 50 50" data-mark aria-hidden="true"><circle r="22" fill="#1e9a4c" ${LINE}/><path d="M-10 1l7 8 13-16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CROSS = `<svg viewBox="-25 -25 50 50" data-mark aria-hidden="true"><rect x="-21" y="-21" width="42" height="42" rx="8" fill="#c62f25" ${LINE}/><path d="M-9-9l18 18M9-9L-9 9" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`;
/** A push button of the cabinet, under a finger. */
const BUTTON = `<ellipse cx="50" cy="72" rx="36" ry="14" fill="${INK}"/><ellipse cx="50" cy="68" rx="30" ry="11" fill="#c9c9d1"/><path d="M26 60a24 10 0 0 0 48 0v-8h-48z" style="fill: var(--how-to-button, #e5281f)" ${LINE}/><ellipse cx="50" cy="52" rx="24" ry="10" style="fill: var(--how-to-button, #e5281f)" ${LINE}/><ellipse cx="46" cy="50" rx="12" ry="4" fill="#fff" opacity=".45"/>${finger(
    64,
    54,
    0.58,
)}`;
/** A stopwatch on a page of 100 by 100, with room for the number. */
const CLOCK = `<path d="M43 6h14M50 6v10M76 22l7-7" fill="none" ${LINE} stroke-width="7"/><circle cx="50" cy="56" r="38" fill="#fff" ${LINE} stroke-width="5"/><g transform="translate(50 56)"><path data-sweep d="M0 0V-32" fill="none" stroke="#c62f25" stroke-width="5" stroke-linecap="round"/></g>`;
const NEXT = `<svg viewBox="0 0 36 24" data-next aria-hidden="true">${arrow(
    4,
    12,
    30,
    12,
)}</svg>`;

const STYLE = `
[data-how-to] { flex: none; box-sizing: border-box; width: 100%; container-type: inline-size; display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
[data-how-to][hidden] { display: none; }
/* The cabinet's sign has the name already, and the pictures need the room. */
[data-said]:has(ol[data-how-to]:not([hidden])) > h2 { display: none; }
[data-how-to] li { --pic: min(15cqw, 8.5dvh, 72px); position: relative; overflow: hidden; display: grid; gap: 4px; padding: 8px 10px; border-radius: 16px; background: var(--how-to-floor, #22304f); box-shadow: inset 0 0 0 2px #ffffff26; }
/* Four pictures, or a clock in the row, need each to be smaller. */
[data-how-to][data-steps="4"] li { --pic: min(15cqw, 6.2dvh, 72px); }
[data-how-to] li[data-timed] { --pic: min(12.5cqw, 8.5dvh, 72px); }
[data-how-to][data-steps="4"] li[data-timed] { --pic: min(12.5cqw, 6.2dvh, 72px); }
[data-how-to] [data-row] { display: flex; flex-direction: row; align-items: center; justify-content: center; gap: calc(var(--pic) / 8); padding: 0 calc(var(--pic) * .62); }
[data-how-to] [data-row] > * { flex: none; width: var(--pic); height: var(--pic); object-fit: contain; }
[data-how-to] [data-row] > [data-hand] { width: calc(var(--pic) * 1.25); height: calc(var(--pic) * 1.25); margin: calc(var(--pic) * -.125) 0; }
[data-how-to] [data-row] > [data-clock] { width: calc(var(--pic) * 1.15); height: calc(var(--pic) * 1.15); margin: calc(var(--pic) * -.075) 0 calc(var(--pic) * -.075) calc(var(--pic) / 8); }
[data-how-to] [data-clock] text { font: 900 46px system-ui, sans-serif; fill: #1b1b1f; paint-order: stroke; stroke: #fff; stroke-width: 9px; stroke-linejoin: round; }
[data-how-to] [data-sweep] { animation: how-to-sweep 4s linear infinite; }
[data-how-to] [data-row] > [data-next] { width: calc(var(--pic) * .42); height: calc(var(--pic) * .28); }
[data-how-to] [data-disc] { box-sizing: border-box; border-radius: 50%; width: calc(var(--pic) * .8); height: calc(var(--pic) * .8); }
[data-how-to] [data-pixels] { image-rendering: pixelated; }
[data-how-to] [data-mark] { position: absolute; top: 8px; right: 8px; width: calc(var(--pic) * .56); }
[data-how-to] b { font-size: 1.3em; font-weight: 900; line-height: 1.1; text-wrap: balance; text-shadow: 0 1px 3px #000c, 0 0 10px #0009; }
[data-how-to] [data-moves] { animation: how-to-hand 1.5s ease-in-out infinite alternate; }
[data-how-to] [data-hand=stick] [data-moves] { --far: 24px; animation: how-to-stick 4s ease-in-out infinite; }
[data-how-to] [data-hand=tap] [data-moves], [data-how-to] [data-hand=thumbs] [data-moves] { animation-name: how-to-tap; }
[data-how-to] [data-hand=slide] [data-moves] { animation-name: how-to-slide; }
[data-how-to] [data-hand=slideUp] [data-moves] { animation-name: how-to-up; }
[data-how-to] [data-hand=flick] [data-moves] { animation-name: how-to-pull; }
[data-how-to-more] { margin: 0; font-size: 1.05em; line-height: 1.4; text-wrap: pretty; }
@keyframes how-to-hand { to { transform: translate(7px, -3px); } }
/* The joystick on the panel leans the same way at the same time. */
@keyframes how-to-stick { 0%, 12%, 100% { transform: none; } 30%, 45% { transform: translate(var(--far), 0); } 65%, 80% { transform: translate(calc(var(--far) * -.7), calc(var(--far) * -.7)); } }
@keyframes how-to-tap { 0%, 55% { transform: none; } 100% { transform: translateY(-10px); } }
@keyframes how-to-slide { from { transform: translateX(-12px); } to { transform: translateX(12px); } }
@keyframes how-to-up { from { transform: translateY(14px); } to { transform: translateY(-14px); } }
@keyframes how-to-sweep { to { transform: rotate(360deg); } }
@keyframes how-to-pull { from { transform: translate(8px, -6px); } to { transform: translate(-6px, 4px); } }
/* A phone on its side has little height, which then sets the size. */
@media (orientation: landscape) and (max-height: 500px) {
[data-how-to] { gap: 5px; }
[data-how-to] li { --pic: min(15cqw, 11dvh); gap: 2px; padding: 5px 8px; }
[data-how-to][data-steps="4"] li { --pic: min(15cqw, 7.5dvh); padding: 3px 8px; }
[data-how-to] li[data-timed] { --pic: min(12.5cqw, 11dvh); }
[data-how-to][data-steps="4"] li[data-timed] { --pic: min(12.5cqw, 7.5dvh); }
[data-how-to] b { font-size: 1em; }
}
/* A browser without container units gets a size that fits a small phone. */
@supports not (width: 1cqw) { [data-how-to] li { --pic: 44px; } [data-how-to] li[data-timed] { --pic: 36px; } [data-how-to][data-steps="4"] li { --pic: 32px; } }
[data-how-to] > [data-says] { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); padding: 6px 14px; border-radius: 99px; background: #000000b8; color: #fff; font: 800 17px/1.2 ui-rounded, system-ui, sans-serif; white-space: nowrap; text-shadow: none; }
[data-how-to-read] { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { [data-how-to] [data-moves], [data-how-to] [data-sweep] { animation: none !important; } }`;

const fail = (what: string): never => {
    throw new Error(`howTo: ${what}`);
};
const count = (words: string) => words.trim().split(/\s+/).length;

/**
 * Throws if a how-to names a picture that the game doesn't have, or says more
 * than a child's helper can read at a glance.
 */
export function checkHowTo(
    howTo: HowTo,
    pictures: Readonly<Record<string, Picture>>,
) {
    const { hand, hero, get, avoid, say, press, seconds } = howTo;
    if (!(hand in HANDS))
        fail(`hand must be one of ${Object.keys(HANDS).join(', ')}`);
    const steps = [
        { name: 'do', pictures: [hero], words: howTo.do },
        { name: 'get', ...get },
        ...(press ? [{ name: 'press', ...press }] : []),
        { name: 'avoid', ...avoid },
    ];
    if (
        seconds !== undefined &&
        !(Number.isInteger(seconds) && seconds > 0 && seconds < 100)
    )
        fail('seconds must be a whole number from 1 to 99');
    for (const { name, pictures: names, words } of steps) {
        const most = name === 'get' || name === 'press' ? 2 : 3;
        if (!Array.isArray(names) || names.length < 1 || names.length > most)
            fail(`${name} needs one to ${most} pictures`);
        for (const picture of names)
            if (!pictures[picture])
                fail(`${name} names the picture ${picture}, which is missing`);
        if (typeof words !== 'string' || !words.trim() || count(words) > 4)
            fail(`${name} needs one to four words, and three are better`);
    }
    if (typeof say !== 'string' || !say.trim() || count(say) > 16)
        fail('say needs one or two short sentences, 16 words at most');
}

/** One of the game's pictures as an element of a page. */
function show(picture: Picture): HTMLElement {
    if ('file' in picture && !picture.tile) {
        const image = document.createElement('img');
        image.src = picture.file;
        image.alt = '';
        image.draggable = false;
        return image;
    }
    if ('circle' in picture || 'ring' in picture) {
        const disc = document.createElement('i');
        disc.dataset.disc = '';
        if ('circle' in picture) disc.style.background = picture.circle;
        else disc.style.border = `4px solid ${picture.ring}`;
        return disc;
    }
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d');
    if ('file' in picture) {
        const { tile } = picture;
        const image = new Image();
        if (tile) {
            canvas.width = tile.width;
            canvas.height = tile.height;
            image.onload = () => g?.drawImage(image, -tile.x, -tile.y);
        }
        image.src = picture.file;
        if (!picture.smooth) canvas.dataset.pixels = '';
        return canvas;
    }
    const { pixels, colors } = picture;
    canvas.width = [...pixels[0]].length;
    canvas.height = pixels.length;
    canvas.dataset.pixels = '';
    pixels.forEach((row, y) => {
        [...row].forEach((key, x) => {
            if (!g || key === '.' || key === ' ') return;
            g.fillStyle = colors[key];
            g.fillRect(x, y, 1, 1);
        });
    });
    return canvas;
}

function markup(html: string): Element {
    const holder = document.createElement('template');
    holder.innerHTML = html;
    return holder.content.firstElementChild as Element;
}

/**
 * Draws a how-to as three pictures, to put in a menu as its `content`. `floor`
 * is the color behind them, usually the game's own floor, so the pictures look
 * as they do in play. `button` is the color of the push button of `press`.
 *
 * `more` shows `words` under the pictures, or hides them again, and returns
 * whether they show. It is for the button that a grown-up presses.
 *
 * @ideas picture instructions on a page of its own; how to play in a custom menu
 */
export function createHowTo(
    howTo: HowTo,
    pictures: Readonly<Record<string, Picture>>,
    options: Readonly<{ floor?: string; words?: string; button?: string }> = {},
) {
    checkHowTo(howTo, pictures);
    /** The pictures, and under them the words while they show. */
    const element = document.createElement('div');
    element.style.display = 'contents';
    const style = document.createElement('style');
    style.textContent = STYLE;
    const list = document.createElement('ol');
    list.dataset.howTo = '';
    if (options.floor) list.style.setProperty('--how-to-floor', options.floor);
    if (options.button)
        list.style.setProperty('--how-to-button', options.button);
    const add = (parts: readonly Element[], words: string, mark?: string) => {
        const item = document.createElement('li');
        if (parts.some((part) => part.hasAttribute('data-clock')))
            item.dataset.timed = '';
        const row = document.createElement('div');
        row.dataset.row = '';
        row.append(...parts);
        const said = document.createElement('b');
        said.textContent = words;
        item.append(row, said);
        if (mark) item.append(markup(mark));
        list.append(item);
    };
    const chain = (names: readonly string[]) =>
        names.flatMap((name, at) =>
            at > 0
                ? [markup(NEXT), show(pictures[name])]
                : [show(pictures[name])],
        );
    const hand = markup(
        `<svg viewBox="0 0 100 100" data-hand="${
            howTo.hand
        }" aria-hidden="true">${HANDS[howTo.hand]}</svg>`,
    );
    add([hand, markup(NEXT), show(pictures[howTo.hero])], howTo.do);
    const reached = chain([howTo.hero, ...howTo.get.pictures]);
    if (howTo.seconds !== undefined)
        reached.push(
            markup(
                `<svg viewBox="0 0 100 100" data-clock aria-hidden="true">${CLOCK}<text x="50" y="73" text-anchor="middle">${howTo.seconds}</text></svg>`,
            ),
        );
    add(reached, howTo.get.words, TICK);
    if (howTo.press)
        add(
            [
                markup(
                    `<svg viewBox="0 0 100 100" data-hand="tap" data-press aria-hidden="true">${BUTTON}</svg>`,
                ),
                ...howTo.press.pictures.flatMap((name) => [
                    markup(NEXT),
                    show(pictures[name]),
                ]),
            ],
            howTo.press.words,
            TICK,
        );
    list.dataset.steps = howTo.press ? '4' : '3';
    add(
        howTo.avoid.pictures.map((name) => show(pictures[name])),
        howTo.avoid.words,
        CROSS,
    );
    const words = document.createElement('p');
    words.dataset.howToMore = '';
    words.textContent = options.words ?? '';
    words.hidden = true;
    // Whoever hears the page gets every word, because the pictures say nothing aloud.
    const read = document.createElement('p');
    read.dataset.howToRead = '';
    read.textContent = options.words || howTo.say;
    list.setAttribute('aria-hidden', 'true');
    element.append(style, read, list, words);
    return {
        element,
        /** Shows the words in place of the pictures, or the pictures again. */
        more() {
            words.hidden = !words.hidden;
            list.hidden = !words.hidden;
            read.hidden = !words.hidden;
            return !words.hidden;
        },
    };
}

/**
 * Reads a sentence aloud in the voice of the device, where it has one. Call it
 * from a press, because phones allow no sound before one. Returns whether it could,
 * so a page can leave the button out where nothing would be heard. An empty text
 * stops what is being said.
 *
 * @ideas read instructions aloud; spoken instructions; voice for players who can't read
 */
export function sayAloud(text: string): boolean {
    const voice = globalThis.speechSynthesis;
    if (!voice || typeof SpeechSynthesisUtterance === 'undefined') return false;
    voice.cancel();
    // Nothing to say stops what is being said, as when play begins.
    if (!text) return true;
    const said = new SpeechSynthesisUtterance(text);
    said.rate = 0.9;
    voice.speak(said);
    return true;
}

/**
 * Shows the hand over a control of the real game, until the player touches the
 * screen or presses a key. `over` is the control, such as the joystick or the
 * stage. A hand that slides or has two thumbs is low on it, where thumbs are. `words` go under the hand,
 * and `gone` runs once when it is taken away. Returns a function that takes it away.
 *
 * @ideas show the gesture on the real control; first seconds tutorial; ghost hand; coach mark
 */
export function showHand(
    hand: Hand,
    over: Element,
    words = '',
    gone: () => void = () => {},
): () => void {
    const holder = document.createElement('div');
    holder.dataset.howTo = '';
    const style = document.createElement('style');
    style.textContent = STYLE;
    const picture = markup(
        `<svg viewBox="0 0 100 100" data-hand="${hand}" aria-hidden="true">${HANDS[hand]}</svg>`,
    );
    holder.append(style, picture);
    if (words) {
        const said = document.createElement('span');
        said.dataset.says = '';
        said.textContent = words;
        holder.append(said);
    }
    const down = hand === 'stick' || hand === 'thumbs' ? 0.64 : 0.5;
    /** Puts it over the control, also after the phone is turned. */
    const place = () => {
        const box = over.getBoundingClientRect();
        const size = Math.max(
            84,
            Math.min(150, Math.min(box.width, box.height)),
        );
        holder.style.cssText = `container-type: normal; position: fixed; z-index: 9; display: block; pointer-events: none; left: ${
            box.left + box.width / 2 - size / 2
        }px; top: ${
            box.top + box.height * down - size / 2
        }px; width: ${size}px; height: ${size}px;`;
        picture.setAttribute('width', String(size));
        picture.setAttribute('height', String(size));
    };
    place();
    document.body.append(holder);
    const done = () => {
        if (!holder.isConnected) return;
        holder.remove();
        gone();
        removeEventListener('pointerdown', done, true);
        removeEventListener('keydown', done, true);
        removeEventListener('resize', place);
    };
    addEventListener('pointerdown', done, true);
    addEventListener('keydown', done, true);
    addEventListener('resize', place);
    return done;
}
