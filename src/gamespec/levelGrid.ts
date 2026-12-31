/** A page of numbered tiles to choose a level on. */

/** Tiles on one page. More of them would be too small for a thumb. */
const PAGE = 20;
/** Up to this many, the tiles are large. */
const FEW = 6;

const STYLE = `
[data-levels] { position: absolute; inset: 0; container-type: size; display: grid; grid-template-rows: minmax(0, 1fr) auto; box-sizing: border-box; padding: 6px; border-radius: inherit; background: #06080fe6; color: #fff; }
[data-levels] > div { --tile: min(21cqw, 15cqh); --gap: min(2.4cqw, 1.6cqh); display: flex; flex-wrap: wrap; gap: var(--gap); place-content: center; justify-self: center; width: calc(4 * var(--tile) + 3 * var(--gap)); }
[data-levels] > div[data-few] { --tile: min(29cqw, 28cqh); width: calc(3 * var(--tile) + 2 * var(--gap)); }
[data-levels] > div[data-paged] { align-content: start; justify-content: start; align-self: center; }
[data-levels] button { margin: 0; padding: 0; border: 0; background: #ffffff2b; color: #fff; font: 800 calc(var(--tile, 60px) * .42)/1 ui-rounded, system-ui, sans-serif; font-variant-numeric: tabular-nums; cursor: pointer; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
[data-levels] > div button { width: var(--tile); height: var(--tile); border-radius: 22%; }
[data-levels] button[aria-current] { background: #fff; color: #10151f; }
[data-levels] button:active { transform: scale(.94); }
[data-levels] button:focus-visible { outline: 3px solid #ffd23f; outline-offset: 2px; }
[data-levels] nav { display: flex; justify-content: center; align-items: center; gap: 8px; padding-top: 4px; font: 700 15px/1 system-ui, sans-serif; font-variant-numeric: tabular-nums; }
[data-levels] nav button { width: 52px; height: 44px; border-radius: 22px; font-size: 26px; }
[data-levels] nav button:disabled { opacity: .25; cursor: default; }
[data-levels] nav span { min-width: 5em; text-align: center; }`;

/**
 * Makes the tiles for the `cover` of a menu, one for every level that was reached, with twenty on a
 * page. The scaffold shows them for a game with `levels` or `next`, so only a page of your own needs this.
 *
 * @ideas level select; choose a level; play an old level again
 */
export function createLevelGrid(
    /** Plays the level that was tapped. */
    pick: (level: number) => void,
    /** What a level is called, for whoever has it read aloud. */
    called?: (level: number) => string | undefined,
) {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    const root = document.createElement('div');
    root.dataset.levels = '';

    function button(text: string, name: string, press: () => void) {
        const made = document.createElement('button');
        made.type = 'button';
        made.textContent = text;
        made.setAttribute('aria-label', name);
        made.addEventListener('click', press);
        return made;
    }

    return {
        /** The tiles from level 1 to `reached`, on the page that has `now`, which is lit. */
        show(reached: number, now = reached): Element {
            const pages = Math.ceil(reached / PAGE);
            function turn(page: number) {
                const from = page * PAGE + 1;
                const to = Math.min(reached, from + PAGE - 1);
                const tiles = document.createElement('div');
                tiles.toggleAttribute('data-few', reached <= FEW);
                tiles.toggleAttribute('data-paged', pages > 1);
                for (let level = from; level <= to; level++) {
                    const name = called?.(level);
                    const tile = button(
                        String(level),
                        `Level ${level}${name ? `, ${name}` : ''}`,
                        () => pick(level),
                    );
                    if (level === now)
                        tile.setAttribute('aria-current', 'true');
                    tiles.append(tile);
                }
                root.replaceChildren(tiles);
                if (pages < 2) return;
                const row = document.createElement('nav');
                const back = button('‹', 'Earlier levels', () =>
                    turn(page - 1),
                );
                const on = button('›', 'Later levels', () => turn(page + 1));
                back.disabled = page === 0;
                on.disabled = page === pages - 1;
                const where = document.createElement('span');
                where.textContent = `${from}–${to}`;
                row.append(back, where, on);
                root.append(row);
            }
            turn(Math.floor((Math.min(now, reached) - 1) / PAGE));
            return root;
        },
    };
}
