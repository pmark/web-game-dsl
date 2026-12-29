/** Keeps a game's progress on this device. Nothing else needs to know where it is. */

/** Every game's progress has a name made here, and only here. */
const keyOf = (game: string) => `gamespec-record-${game}`;

/**
 * Opens the one record that a game keeps between visits, such as the places
 * that were won. It holds anything that JSON can. Where a page may not store
 * anything, it lasts until the page closes.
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
    let kept: string | null = null;
    try {
        kept = localStorage.getItem(keyOf(game));
    } catch {
        // Some embedded pages may not store anything.
    }
    return {
        /** What was written last, or undefined if there is nothing that can be read. */
        read(): unknown {
            try {
                return kept === null ? undefined : JSON.parse(kept);
            } catch {
                return undefined;
            }
        },
        /** Replaces the whole record. */
        write(value: unknown) {
            kept = JSON.stringify(value);
            try {
                localStorage.setItem(keyOf(game), kept);
            } catch {
                // The page still has it.
            }
        },
    };
}
