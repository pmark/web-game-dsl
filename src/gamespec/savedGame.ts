/** Keeps a game that was left before it was over, so that whoever plays can go on with it. */
import { openRecord } from './record.js';

/**
 * How a game is saved.
 *
 * @plain
 */
export type SavedGameOptions<Game> = Readonly<{
    /** Checks what was stored, which an older version may have written. `undefined` if nobody can go on from it. */
    read: (stored: unknown) => Game | undefined;
    /** How far it got, such as its level. A new game never replaces one that got as far. */
    far: (game: Game) => number;
}>;

/**
 * Saves one game for each [player](#readplayers), from the start of a level, a room or a trip's next
 * place. Call `begin` with every game, `keep` as soon as each new part of it is reached and `end` when it is won or lost.
 * Don't `keep` the first part, where there is nothing to lose yet.
 *
 * The scaffold does this for a game with `levels`, so only a page of your own needs it.
 *
 * @ideas continue a saved game; resume a run later; leave and come back
 */
export function createSavedGame<Game>(
    /** A name that no other game uses. */
    name: string,
    { read, far }: SavedGameOptions<Game>,
) {
    const record = openRecord(`${name} game`);
    const text = () => JSON.stringify(record.read() ?? null);
    /** The saved game as this page left it, if it is the one being played. Another tab may have gone on since. */
    let mine: string | undefined;
    const isMine = () => mine !== undefined && mine === text();
    const saved = () => read(record.read());
    return {
        /** The game to go on with, if there is one. */
        read: saved,
        /** A game begins: a new one, or the saved one if it `goesOn`. A new one leaves the saved one alone for now. */
        begin(goesOn = false) {
            mine = goesOn ? text() : undefined;
        },
        /** Saves the game that is being played. Returns another one that it replaced, whose score may still count. */
        keep(game: Game): Game | undefined {
            const other = isMine() ? undefined : saved();
            if (other && far(other) >= far(game)) return undefined;
            record.write(game);
            mine = text();
            return other;
        },
        /** The game that is being played is over, so nobody can go on with it. */
        end() {
            if (isMine()) record.write(null);
            mine = undefined;
        },
    };
}
