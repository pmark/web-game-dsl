export type MapNode = Readonly<{ id: string; next: readonly string[] }>;
export type WorldMap = Readonly<{ start: string; nodes: readonly MapNode[] }>;

/** Tracks a single route. Games own encounters and report their outcomes. */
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
        snapshot() {
            const unlocked = available();
            return {
                cleared: [...cleared],
                current,
                available: [...unlocked],
                complete: current === null && unlocked.length === 0,
            };
        },
        enter(id: string) {
            if (!available().includes(id)) return false;
            current = id;
            return true;
        },
        finish(result: 'won' | 'lost') {
            if (current === null) return false;
            if (result === 'won') cleared.push(current);
            current = null;
            return true;
        },
        reset() {
            cleared = [];
            current = null;
        },
    };
}
