/** Lets people choose who plays, by tapping their animal. */
import {
    ANIMALS,
    COLORS,
    EXTRAS,
    type Look,
    type Player,
    addPlayer,
    canChoosePlayer,
    changeLook,
    choosePlayer,
    isSameLook,
    readPlayers,
    removePlayer,
} from './players.js';

const STYLE = `
[data-player] { display: inline-flex; align-items: center; gap: .5em; min-height: 48px; box-sizing: border-box; margin: 0; padding: 4px 18px 4px 10px; border: 3px solid #211a35; border-radius: 99px; background: #fff; color: #211a35; font: 800 18px/1 ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
[data-player][hidden] { display: none; }
[data-face] { position: relative; display: inline-grid; place-items: center; flex: none; width: 1.5em; height: 1.5em; border-radius: 50%; line-height: 1; }
[data-face] i { position: absolute; right: -.35em; bottom: -.35em; display: grid; place-items: center; box-sizing: border-box; width: 1.9em; height: 1.9em; border: .16em solid #211a35; border-radius: 50%; background: #fffaf0; font-size: .4em; font-style: normal; line-height: 1; }
[data-face] i:empty { display: none; }
[data-player] [data-face] { font-size: 25px; }
[data-menu] [data-player] { align-self: center; flex: none; margin-top: 10px; }
[data-players] { box-sizing: border-box; width: min(100% - 20px, 30rem); max-width: none; max-height: calc(100dvh - 20px); margin: auto; padding: 16px; overflow: auto; overscroll-behavior: contain; border: 0; border-radius: 26px; background: #fff; color: #211a35; font: 700 16px/1.3 ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif; text-align: center; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
[data-players]::backdrop { background: #080c14cc; }
[data-players] h2 { outline: 0; margin: 0 48px 12px; font-size: 24px; line-height: 1.1; }
[data-players] p { margin: 0 0 14px; }
[data-players] button { margin: 0; border: 0; font: inherit; color: inherit; cursor: pointer; touch-action: manipulation; }
[data-players] button:focus-visible, [data-player]:focus-visible { outline: 4px solid #2f7cf6; outline-offset: 2px; }
[data-players] [data-close] { position: absolute; top: 8px; right: 8px; width: 48px; height: 48px; border-radius: 50%; background: none; font-size: 24px; }
[data-faces] { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 6px; }
[data-faces] button { display: grid; place-items: center; min-height: 80px; padding: 4px; border-radius: 20px; background: none; }
[data-players] [data-face] { font-size: 42px; }
[data-faces=players] { grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); }
[data-players] [data-faces=players] > * { position: relative; display: grid; min-height: 104px; }
[data-faces=players] [data-face] { font-size: 50px; }
[data-players] [data-brush] { position: absolute; top: -4px; right: -4px; width: 44px; height: 44px; min-height: 0; padding: 0; border: 3px solid #211a35; border-radius: 50%; background: #fffaf0; font-size: 20px; line-height: 1; }
[data-faces] [aria-current] { background: #211a35; }
[data-players] [data-more] { font-size: 44px; line-height: 1; background: #f0ecf7; }
[data-players] [data-wide] { min-height: 48px; margin: 14px 4px 0; padding: 0 22px; border-radius: 99px; background: #f0ecf7; }
[data-players] [data-wide=danger] { background: #b3261e; color: #fff; }
@media (max-height: 420px) { [data-players] { width: min(100% - 20px, 34rem); padding: 10px; } [data-players] h2 { margin-bottom: 6px; } [data-faces] button { min-height: 70px; } [data-players] [data-face] { font-size: 36px; } [data-players] [data-faces=players] > * { min-height: 84px; } [data-players] [data-wide] { margin-top: 8px; } }`;

const keysOf = <T extends object>(table: T) =>
    Object.keys(table) as (keyof T)[];
const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
const nameOf = ({ animal }: Look) => capital(animal);
/** For someone who can't see the picture. */
const describe = ({ animal, color, extra }: Look) =>
    `${capital(color)} ${animal}${extra === 'none' ? '' : ` with ${extra}`}`;

/**
 * Draws a player: the animal on its color, with its sticker. Its size follows the font's.
 *
 * @ideas show who is playing; avatar beside a score
 */
export function createFace(look: Look): HTMLElement {
    addStyle();
    const face = document.createElement('span');
    face.dataset.face = '';
    face.setAttribute('aria-hidden', 'true');
    face.style.background = COLORS[look.color];
    const extra = document.createElement('i');
    extra.textContent = EXTRAS[look.extra];
    face.append(ANIMALS[look.animal], extra);
    return face;
}

function addStyle() {
    if (document.querySelector('style[data-players-style]')) return;
    const style = document.createElement('style');
    style.dataset.playersStyle = '';
    style.textContent = STYLE;
    document.head.append(style);
}

/**
 * A button that shows who plays, and opens the choice of players when it is pressed: a
 * tap on a player changes who plays, the brush beside one changes how they look, and the
 * plus makes a new one in three taps, from an animal, a color and a sticker. The arcade's page of games has one. The scaffold shows
 * one on the title of a game once a device has more than one player, or always with `players`.
 *
 * It is hidden where the page may not store anything. Put it where nothing is being played. Every game saves for the player who was chosen, so
 * neither the button nor a game needs to know about the other.
 *
 * @ideas player picker; who is playing; switch player; choose a profile
 */
export function createPlayerButton(
    /** Runs after another player was chosen. On the page of a game, reload it. */
    changed: () => void,
): HTMLButtonElement {
    addStyle();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.player = '';
    button.hidden = !canChoosePlayer();
    function show() {
        const { look } = readPlayers().now;
        button.replaceChildren(createFace(look), nameOf(look));
        button.setAttribute(
            'aria-label',
            `${describe(look)} is playing. Change player`,
        );
    }
    show();
    button.addEventListener('click', () => {
        const before = readPlayers().now.id;
        openPicker(() => {
            show();
            button.focus({ preventScroll: true });
            if (readPlayers().now.id !== before) changed();
        });
    });
    return button;
}

function openPicker(closed: () => void) {
    const dialog = document.createElement('dialog');
    dialog.dataset.players = '';
    // Keys and touches here are never for the game behind it.
    for (const type of ['keydown', 'keyup', 'pointerdown', 'touchstart'])
        dialog.addEventListener(type, (event) => event.stopPropagation());
    dialog.addEventListener('click', ({ target, clientX: x, clientY: y }) => {
        const { left, right, top, bottom } = dialog.getBoundingClientRect();
        const inside = x >= left && x <= right && y >= top && y <= bottom;
        if (target === dialog && !inside) dialog.close();
    });
    dialog.addEventListener('close', () => {
        dialog.remove();
        closed();
    });

    function make(text: string, press: () => void, to: Element = dialog) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.addEventListener('click', press);
        to.append(button);
        return button;
    }
    function begin(title: string) {
        const heading = document.createElement('h2');
        heading.textContent = title;
        heading.tabIndex = -1;
        dialog.setAttribute('aria-label', title);
        dialog.replaceChildren(heading);
        const close = make('✕', () => dialog.close());
        close.dataset.close = '';
        close.setAttribute('aria-label', 'Close');
        // The button that was pressed is gone, and the focus must not leave with it.
        heading.focus();
    }
    /** Pictures to tap. */
    function addGrid() {
        const grid = document.createElement('div');
        grid.dataset.faces = '';
        dialog.append(grid);
        return (look: Look, press: () => void, label = '') => {
            const button = make(label, press, grid);
            button.setAttribute('aria-label', describe(look));
            button.prepend(createFace(look));
            return button;
        };
    }

    function choose() {
        begin('Who’s playing?');
        const { players, now } = readPlayers();
        const add = addGrid();
        const grid = dialog.querySelector<HTMLElement>('[data-faces]');
        if (grid) grid.dataset.faces = 'players';
        for (const player of players) {
            const { id, look } = player;
            const button = add(look, () => {
                choosePlayer(id);
                dialog.close();
            });
            if (id === now.id) button.setAttribute('aria-current', 'true');
            const seat = document.createElement('div');
            button.replaceWith(seat);
            seat.append(button);
            const brush = make('🖌️', () => dress(player), seat);
            brush.dataset.brush = '';
            brush.setAttribute('aria-label', `Change ${describe(look)}`);
        }
        const more = make('+', () => dress());
        more.dataset.more = '';
        more.setAttribute('aria-label', 'New player');
        grid?.append(more);
        if (players.length > 1)
            make('Remove a player', remove).dataset.wide = '';
    }
    /** Asks for one thing after another, and shows the player with each choice. Someone who plays already keeps their progress. */
    function dress(player?: Player, chosen: Partial<Look> = {}) {
        const others = readPlayers().players.filter(
            ({ id }) => id !== player?.id,
        );
        const isFree = (look: Look) =>
            !others.some((one) => isSameLook(one.look, look));
        const plain: Look = {
            animal: 'fox',
            color: 'yellow',
            extra: 'none',
            ...player?.look,
            ...chosen,
        };
        /** One picture for each choice, with what the player has now marked. */
        function offer(looks: readonly Look[], press: (look: Look) => void) {
            const add = addGrid();
            for (const look of looks) {
                const button = add(look, () => press(look));
                if (player && isSameLook(look, plain))
                    button.setAttribute('aria-current', 'true');
            }
        }
        if (!chosen.animal) {
            begin('Pick an animal');
            offer(
                keysOf(ANIMALS).map((animal) => ({ ...plain, animal })),
                ({ animal }) => dress(player, { animal }),
            );
        } else if (!chosen.color) {
            begin('Pick a color');
            offer(
                keysOf(COLORS).map((color) => ({ ...plain, color })),
                ({ color }) => dress(player, { ...chosen, color }),
            );
        } else {
            begin('Pick a sticker');
            offer(
                keysOf(EXTRAS)
                    .filter((extra) => extra !== 'none')
                    .map((extra) => ({ ...plain, extra }))
                    .filter(isFree),
                (look) => {
                    if (player) {
                        changeLook(player.id, look);
                        choose();
                    } else {
                        addPlayer(look);
                        dialog.close();
                    }
                },
            );
        }
    }
    function remove() {
        begin('Remove who?');
        const add = addGrid();
        for (const player of readPlayers().players)
            add(player.look, () => confirm(player));
        make('Back', choose).dataset.wide = '';
    }
    function confirm({ id, look }: Player) {
        const name = nameOf(look);
        begin(`Remove ${name}?`);
        const text = document.createElement('p');
        text.textContent = `Everything ${name} won in every game goes too. It can’t be brought back.`;
        dialog.append(createFace(look), text);
        make(`Keep ${name}`, choose).dataset.wide = '';
        make('Remove', () => {
            removePlayer(id);
            choose();
        }).dataset.wide = 'danger';
    }

    choose();
    document.body.append(dialog);
    dialog.showModal();
}
