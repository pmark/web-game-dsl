/** Keeps a game's progress for whoever plays. Nothing else needs to know where it is. */
import { openSave } from './players.js';

/**
 * Opens the one record that a game keeps between visits, such as the places
 * that were won, the coins that are left or the hats that were found. It holds anything that
 * JSON can. Each [player](#readplayers) on the device has one of their own, and the game needn't
 * know who plays. Where a page may not store anything, it lasts until the page closes.
 *
 * Give the record a version number and check what `read` returns, because an older
 * game may have written it. [createWorldMap](#createworldmap) does both.
 *
 * @ideas save progress; continue where you left off; unlocks that stay
 */
export function openRecord(
    /** A name that no other game uses. Changing it starts everyone afresh. */
    game: string,
) {
    const save = openSave('record', game);
    return {
        /** What was written last, also by another tab, or undefined if there is nothing that can be read. */
        read(): unknown {
            const text = save.read();
            if (text === null) return undefined;
            try {
                return JSON.parse(text);
            } catch {
                return undefined;
            }
        },
        /** Replaces the whole record. */
        write(value: unknown) {
            save.write(JSON.stringify(value));
        },
    };
}
