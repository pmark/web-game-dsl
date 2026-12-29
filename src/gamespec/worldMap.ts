/**
 * One place on a world map, such as a level or a room.
 *
 * @plain
 */
export type MapNode = Readonly<{
    /** A unique name. */
    id: string;
    /** The places a win here opens. Leave it empty to end the campaign. */
    next: readonly string[];
}>;

/**
 * A journey's places and the routes between them. Every place must be
 * reachable from the start, and a route can't lead back to an earlier place. A win
 * opens the places after it, for good, and a place that was won can be played again.
 *
 * @ideas branching paths; campaign; world map; choose the next level; unlock levels
 * @example { start: 'gate', nodes: [{ id: 'gate', next: ['keep'] }, { id: 'keep', next: [] }] }
 */
export type WorldMap = Readonly<{
    /** The place that is open first. */
    start: string;
    /** Every place on the map. */
    nodes: readonly MapNode[];
}>;

/**
 * What a journey keeps between visits. It only grows, and says nothing that the
 * map can tell, such as which places are open.
 *
 * @plain
 */
export type JourneyRecord = Readonly<{
    /** The version of this record. */
    v: 1;
    /** The places that were won, by their `id`, with the most marks that each was won with. */
    won: Readonly<Record<string, number>>;
}>;

/** Reads a record from anywhere. One that is damaged or too new is an empty one. */
function readWon(record: unknown): Map<string, number> {
    const { v, won } = (record ?? {}) as Partial<JourneyRecord>;
    if (v !== 1 || typeof won !== 'object' || won === null) return new Map();
    return new Map(
        Object.entries(won).filter(
            ([, marks]) => Number.isFinite(marks) && marks >= 0,
        ),
    );
}

/**
 * Follows a journey through a world map. It doesn't run or store anything itself: play
 * each place as its own simulation, report how it ended, and keep its `record` with
 * [openRecord](#openrecord). Throws an `Error` if the map isn't valid.
 */
export function createWorldMap(
    spec: WorldMap,
    /** What `record` gave on an earlier visit. */
    record?: unknown,
) {
    const nodes = new Map<string, readonly string[]>();
    for (const node of spec.nodes) {
        if (!node.id.trim() || nodes.has(node.id))
            throw new Error(`Invalid world map node: ${node.id}`);
        const exits = [...new Set(node.next)];
        if (exits.length !== node.next.length)
            throw new Error(`Duplicate route from ${node.id}`);
        nodes.set(node.id, exits);
    }
    const visited = new Set<string>();
    const visiting = new Set<string>();
    function visit(id: string) {
        if (visiting.has(id)) throw new Error(`Cyclic world map at ${id}`);
        if (visited.has(id)) return;
        const exits = nodes.get(id);
        if (!exits) throw new Error(`Unknown world map node: ${id}`);
        visiting.add(id);
        for (const next of exits) visit(next);
        visiting.delete(id);
        visited.add(id);
    }
    const start = spec.start;
    visit(start);
    if (visited.size !== nodes.size)
        throw new Error('World map contains unreachable nodes');

    let won = readWon(record);
    let current: string | null = null;
    /** The place that was played last. */
    let last = start;

    const isWon = (id: string) => won.has(id);
    /** In the order of the map. A place that a newer map no longer has is left out. */
    const wonHere = () => [...nodes.keys()].filter(isWon);
    function open(): string[] {
        const all = new Set([
            start,
            ...wonHere().flatMap((id) => [id, ...(nodes.get(id) ?? [])]),
        ]);
        return [...nodes.keys()].filter((id) => all.has(id));
    }
    /** The place just played if it isn't won yet, or one that it leads to, or any other new one, or the one with the fewest marks. */
    function suggested(): string {
        const fresh = open().filter((id) => !isWon(id));
        if (fresh.includes(last)) return last;
        const after = nodes.get(last)?.find((id) => fresh.includes(id));
        const fewest = () =>
            wonHere().reduce((a, b) =>
                (won.get(b) ?? 0) < (won.get(a) ?? 0) ? b : a,
            );
        return after ?? fresh[0] ?? fewest();
    }

    return {
        /**
         * The places that are `won` and `open`, which has the won ones too, the one
         * being played now, a `suggested` one to play next, the `marks` of
         * each won place and their `total`, and whether the journey's end was `reached`.
         */
        snapshot() {
            const places = wonHere();
            const marks = Object.fromEntries(
                places.map((id) => [id, won.get(id) ?? 0]),
            );
            return {
                won: places,
                open: open(),
                current,
                suggested: suggested(),
                marks,
                total: Object.values(marks).reduce((a, b) => a + b, 0),
                reached: places.some((id) => nodes.get(id)?.length === 0),
            };
        },
        /** Starts an open place, and gives up one that is being played. Returns false, and does nothing, if it isn't open. */
        enter(id: string) {
            if (!open().includes(id)) return false;
            current = id;
            last = id;
            return true;
        },
        /**
         * Ends the place being played. A win opens the places after it and keeps
         * its `marks`, such as how much health was left, if they are the most so
         * far. A loss changes nothing. Returns false if nothing was being played.
         */
        finish(result: 'won' | 'lost', marks = 0) {
            if (current === null) return false;
            if (result === 'won')
                won.set(current, Math.max(marks, won.get(current) ?? 0));
            current = null;
            return true;
        },
        /** What to keep between visits. */
        record: (): JourneyRecord => ({ v: 1, won: Object.fromEntries(won) }),
        /** Adds what another record has, such as one from another tab. Nothing that was won is lost. */
        join(other: unknown) {
            for (const [id, marks] of readWon(other))
                won.set(id, Math.max(marks, won.get(id) ?? 0));
        },
        /** Goes on from another record, such as another player's, or starts afresh without one. */
        load(other?: unknown) {
            won = readWon(other);
            current = null;
            last = start;
        },
    };
}
