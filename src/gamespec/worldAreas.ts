import type { WorldMap, createWorldMap } from './worldMap.js';

export type WorldArea = Readonly<{ id: string; nodes: readonly string[] }>;
type MapSnapshot = ReturnType<ReturnType<typeof createWorldMap>['snapshot']>;

/** Groups a route graph into areas without changing its progression rules. */
export function createWorldAreas(world: WorldMap, areas: readonly WorldArea[]) {
    const unassigned = new Set(world.nodes.map(({ id }) => id));
    const ids = new Set<string>();
    const groups = areas.map(({ id, nodes }) => {
        if (!id.trim() || ids.has(id) || nodes.length === 0)
            throw new Error(`Invalid world area: ${id}`);
        ids.add(id);
        for (const node of nodes) {
            if (!unassigned.delete(node))
                throw new Error(
                    `Unknown or repeated node in world areas: ${node}`,
                );
        }
        return { id, nodes: [...nodes] };
    });
    if (unassigned.size) throw new Error('World areas must cover every node');

    return (map: MapSnapshot) =>
        groups.map(({ id, nodes }) => ({
            id,
            available: nodes.filter((node) => map.available.includes(node)),
            cleared: nodes.filter((node) => map.cleared.includes(node)),
        }));
}
