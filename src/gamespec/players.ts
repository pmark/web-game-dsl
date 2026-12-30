/**
 * Who plays on this device, and what each of them has saved. Nothing else stores a
 * player's progress, so a game that saves with the functions built on this file works
 * for one player or many without knowing which.
 */

/**
 * A picture from `ANIMALS`, which is also the player's name: `fox`, `panda`, `frog`,
 * `lion`, `octopus`, `unicorn`, `turtle`, `bee`, `penguin`, `dinosaur`, `rabbit`, `whale`.
 */
export type Animal =
    | 'fox'
    | 'panda'
    | 'frog'
    | 'lion'
    | 'octopus'
    | 'unicorn'
    | 'turtle'
    | 'bee'
    | 'penguin'
    | 'dinosaur'
    | 'rabbit'
    | 'whale';

/**
 * The animals that players choose from. A player is an animal on a color, with a
 * sticker, so nobody has to type or read.
 *
 * @ideas avatars; pick your animal
 */
export const ANIMALS = {
    fox: '🦊',
    panda: '🐼',
    frog: '🐸',
    lion: '🦁',
    octopus: '🐙',
    unicorn: '🦄',
    turtle: '🐢',
    bee: '🐝',
    penguin: '🐧',
    dinosaur: '🦖',
    rabbit: '🐰',
    whale: '🐳',
} satisfies Record<Animal, string>;

/**
 * A color from `COLORS`: `yellow`, `orange`, `red`, `pink`, `purple`, `blue`,
 * `teal`, `green`.
 */
export type Color =
    | 'yellow'
    | 'orange'
    | 'red'
    | 'pink'
    | 'purple'
    | 'blue'
    | 'teal'
    | 'green';

/** The colors behind a player's animal. */
export const COLORS = {
    yellow: '#ffd23f',
    orange: '#ff9a4d',
    red: '#ff7b7b',
    pink: '#ffa6d3',
    purple: '#c3a2ff',
    blue: '#7cb8ff',
    teal: '#5fdcc8',
    green: '#9be072',
} satisfies Record<Color, string>;

/**
 * A sticker from `EXTRAS`: `crown`, `bow`, `hat`, `flower`, `star`, `heart`,
 * `lightning`. Nobody chooses `none`: a player saved with it gets a sticker when the
 * list is read.
 */
export type Extra =
    | 'none'
    | 'crown'
    | 'bow'
    | 'hat'
    | 'flower'
    | 'star'
    | 'heart'
    | 'lightning';

/** The stickers that players choose from. */
export const EXTRAS = {
    none: '',
    crown: '👑',
    bow: '🎀',
    hat: '🎩',
    flower: '🌸',
    star: '⭐',
    heart: '💜',
    lightning: '⚡',
} satisfies Record<Extra, string>;

/**
 * How a player looks. No two players on a device look the same.
 *
 * @plain
 */
export type Look = Readonly<{
    /** Also the player's name. */
    animal: Animal;
    /** What is behind the animal. */
    color: Color;
    /** The player's sticker. */
    extra: Extra;
}>;

/**
 * Someone who plays on this device.
 *
 * @plain
 */
export type Player = Readonly<{
    /** Tells players apart in storage. It means nothing else. */
    id: string;
    /** The player's picture. */
    look: Look;
}>;

/**
 * Everyone who plays on a device.
 *
 * @plain
 */
export type Players = Readonly<{
    /** Everyone, in the order they joined. */
    players: readonly Player[];
    /** Who plays on this page. */
    now: Player;
}>;

/** What can be saved. Removing a player removes all of these. */
type Kind = 'best' | 'ghost' | 'record';

const LIST = 'gamespec-players';
/**
 * The player that a device has before anybody chooses one. What they save has no
 * player in its name, so what was saved before there were players is theirs.
 */
const FIRST: Player = {
    id: 'first',
    look: { animal: 'fox', color: 'yellow', extra: 'none' },
};

/** What couldn't be stored, for as long as the page is open. */
const unsaved = new Map<string, string>();
/** Who plays on this page. Another page can't change it, or it would save for the wrong one. */
let playing: string | undefined;

function lookOf(look: Partial<Look> | undefined): Look {
    const { animal = '', color = '', extra = '' } = look ?? {};
    return {
        animal: Object.hasOwn(ANIMALS, animal)
            ? (animal as Look['animal'])
            : 'fox',
        color: Object.hasOwn(COLORS, color)
            ? (color as Look['color'])
            : 'yellow',
        extra: Object.hasOwn(EXTRAS, extra) ? (extra as Look['extra']) : 'none',
    };
}

/**
 * Gives a sticker to everyone who was made before each player had one, without making
 * two players look the same. It is stored with the next change to the list.
 */
function withStickers(players: readonly Player[]): Player[] {
    const all = [...players];
    all.forEach(({ id, look }, at) => {
        if (look.extra !== 'none') return;
        const extra = (Object.keys(EXTRAS) as Extra[]).find(
            (one) =>
                one !== 'none' &&
                !all.some((other) =>
                    isSameLook(other.look, { ...look, extra: one }),
                ),
        );
        if (extra) all[at] = { id, look: { ...look, extra } };
    });
    return all;
}

/** The list as it is stored, also by another page. A damaged one counts as none. */
function stored(): { players: Player[]; now: string } {
    try {
        const text = unsaved.get(LIST) ?? localStorage.getItem(LIST);
        const { players, now } = JSON.parse(text ?? '');
        // A picture that this version doesn't have must not cost anyone their progress.
        const known = (players as Player[])
            .filter(
                (one) => typeof one?.id === 'string' && /^\w+$/.test(one.id),
            )
            .map(({ id, look }) => ({ id, look: lookOf(look) }));
        if (known.length > 0)
            return {
                players: withStickers(known),
                now: known.some(({ id }) => id === now) ? now : known[0].id,
            };
    } catch {
        // Nothing yet, or a page that may not store anything.
    }
    return { players: withStickers([FIRST]), now: FIRST.id };
}

function put(key: string, text: string) {
    try {
        localStorage.setItem(key, text);
        unsaved.delete(key);
    } catch {
        // Some embedded pages may not store anything.
        unsaved.set(key, text);
    }
}

/** Who plays on this page. */
function current(): string {
    playing ??= stored().now;
    return playing;
}

const prefixOf = (id: string, kind: Kind) =>
    `gamespec-${id === FIRST.id ? '' : `player-${id}-`}${kind}-`;

function write(players: readonly Player[], now: string) {
    put(LIST, JSON.stringify({ v: 1, players, now }));
}

/**
 * Everyone who plays on this device, and who plays now. There is always at least one,
 * whom nobody had to make.
 *
 * @ideas player profiles; family arcade; several people on one device
 */
export function readPlayers(): Players {
    const { players, now } = stored();
    const id = current();
    const find = (wanted: string) => players.find((one) => one.id === wanted);
    return { players, now: find(id) ?? find(now) ?? players[0] };
}

/**
 * Changes who plays, here and on every page that is opened from now on. A game that is
 * already running keeps what it has read, so reload its page.
 */
export function choosePlayer(id: string) {
    const { players } = stored();
    if (!players.some((one) => one.id === id)) return;
    playing = id;
    write(players, id);
}

/** Whether two looks are the same. */
export function isSameLook(a: Look, b: Look): boolean {
    return a.animal === b.animal && a.color === b.color && a.extra === b.extra;
}

/** Adds a player who has saved nothing yet, and lets them play. Does nothing if someone looks like that. */
export function addPlayer(look: Look) {
    const { players } = stored();
    if (players.some((one) => isSameLook(one.look, look))) return;
    const id = Math.random().toString(36).slice(2, 10);
    playing = id;
    write([...players, { id, look }], id);
}

/**
 * Gives a player another look. What they saved stays theirs. Does nothing if someone
 * else looks like that.
 */
export function changeLook(id: string, look: Look) {
    const { players, now } = stored();
    if (players.some((one) => one.id !== id && isSameLook(one.look, look)))
        return;
    write(
        players.map((one) => (one.id === id ? { id, look } : one)),
        now,
    );
}

/** Removes a player and everything they saved, for good. The last one always stays. */
export function removePlayer(id: string) {
    const { players, now } = stored();
    const rest = players.filter((one) => one.id !== id);
    if (rest.length === 0 || rest.length === players.length) return;
    const next = now === id ? rest[0].id : now;
    if (playing === id) playing = next;
    write(rest, next);
    const theirs = (['best', 'ghost', 'record'] as const).map((kind) =>
        prefixOf(id, kind),
    );
    const isTheirs = (key: string) =>
        theirs.some((prefix) => key.startsWith(prefix));
    for (const key of [...unsaved.keys()])
        if (isTheirs(key)) unsaved.delete(key);
    try {
        for (const key of Object.keys(localStorage))
            if (isTheirs(key)) localStorage.removeItem(key);
    } catch {
        // Then nothing of theirs was stored.
    }
}

/**
 * One saved text of whoever plays now. [createBest](#createbest),
 * [createGhosts](#createghosts) and [openRecord](#openrecord) are built on it, and a
 * game should use those. Where a page may not store anything, it lasts until the page closes.
 */
export function openSave(
    /** What it is. */
    kind: 'best' | 'ghost' | 'record',
    /** A name that no other game uses. */
    name: string,
) {
    const player = current();
    const key = prefixOf(player, kind) + name;
    return {
        /** What was written last, also by another page, or null. */
        read(): string | null {
            try {
                return unsaved.get(key) ?? localStorage.getItem(key);
            } catch {
                return null;
            }
        },
        /** Replaces it. */
        write(text: string) {
            // Someone who was removed on another page must not leave anything behind.
            if (stored().players.some(({ id }) => id === player))
                put(key, text);
            else unsaved.set(key, text);
        },
    };
}

/**
 * Moves what a game stored by itself, before it saved for each player, to the device's first
 * player. Call it before the game reads anything. It does nothing the next time.
 */
export function adoptSave(
    /** The name it has in `localStorage`. */
    old: string,
    /** What it becomes. */
    kind: 'best' | 'ghost' | 'record',
    /** The name to open it by from now on. */
    name: string,
) {
    const key = prefixOf(FIRST.id, kind) + name;
    let text: string | null = null;
    try {
        text = localStorage.getItem(old);
        if (text === null) return;
        if (
            localStorage.getItem(key) === null &&
            stored().players.some(({ id }) => id === FIRST.id)
        )
            localStorage.setItem(key, text);
        localStorage.removeItem(old);
    } catch {
        // It stays where it is, and the game still starts from it.
        if (text !== null && !unsaved.has(key)) unsaved.set(key, text);
    }
}

/**
 * Reloads a page that the browser kept as it was, such as when someone goes back to it, if
 * another player was chosen meanwhile. [createScreen](#createscreen) calls it.
 */
export function followPlayer(
    /** Also reloads as soon as another page changes who plays. For a page that lists games, and never for a game. */
    atOnce = false,
) {
    const follow = () => {
        if (stored().now !== current()) location.reload();
    };
    addEventListener('pageshow', ({ persisted }) => {
        if (persisted) follow();
    });
    if (atOnce) addEventListener('storage', follow);
}

/** Whether this page may store who plays. Where it may not, nobody can take turns. */
export function canChoosePlayer(): boolean {
    try {
        localStorage.setItem(`${LIST}-try`, '1');
        localStorage.removeItem(`${LIST}-try`);
        return true;
    } catch {
        return false;
    }
}
