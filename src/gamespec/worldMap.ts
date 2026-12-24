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
 * A campaign's places and the routes between them. Every place must be
 * reachable from the start, and a route can't lead back to an earlier place. Only
 * the exits of the last place won are open, so a won place can't be replayed and
 * a branch that wasn't chosen closes.
 *
 * @ideas branching paths; campaign; choose the next room
 * @example { start: 'gate', nodes: [{ id: 'gate', next: ['keep'] }, { id: 'keep', next: [] }] }
 */
export type WorldMap = Readonly<{
    /** The place that is open first. */
    start: string;
    /** Every place on the map. */
    nodes: readonly MapNode[];
}>;

/**
 * Tracks one route through a world map. It doesn't run anything itself: play
 * each place as its own simulation, then report how it ended. Throws an `Error`
 * if the map isn't valid.
 */
export function createWorldMap(spec: WorldMap) {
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

    let cleared: string[] = [];
    let current: string | null = null;

    function available(): readonly string[] {
        if (current !== null) return [];
        const last = cleared[cleared.length - 1];
        return last === undefined ? [start] : nodes.get(last) ?? [];
    }

    return {
        /** What is `cleared`, the place being played now, what is open, and whether the campaign is over. */
        snapshot() {
            const unlocked = available();
            return {
                cleared: [...cleared],
                current,
                available: [...unlocked],
                complete: current === null && unlocked.length === 0,
            };
        },
        /** Starts an open place. Returns false, and does nothing, if it isn't open. */
        enter(id: string) {
            if (!available().includes(id)) return false;
            current = id;
            return true;
        },
        /** Ends the place being played. A win opens its exits. A loss leaves the route as it was. Returns false if nothing was being played. */
        finish(result: 'won' | 'lost') {
            if (current === null) return false;
            if (result === 'won') cleared.push(current);
            current = null;
            return true;
        },
        /** Clears the route and goes back to the start. */
        reset() {
            cleared = [];
            current = null;
        },
    };
}
