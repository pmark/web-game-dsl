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
    /** Only what couldn't be stored. */
    let kept: string | null = null;
    return {
        /** What was written last, also by another tab, or undefined if there is nothing that can be read. */
        read(): unknown {
            try {
                const text = kept ?? localStorage.getItem(keyOf(game));
                return text === null ? undefined : JSON.parse(text);
            } catch {
                return undefined;
            }
        },
        /** Replaces the whole record. */
        write(value: unknown) {
            const text = JSON.stringify(value);
            try {
                localStorage.setItem(keyOf(game), text);
                kept = null;
            } catch {
                // Some embedded pages may not store anything.
                kept = text;
            }
        },
    };
}
