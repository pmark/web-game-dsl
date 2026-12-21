import {
    areas,
    encounter,
    sites,
    world,
} from '../../demos/beacon-campaign/campaign.js';
import { createSimulation } from '../gamespec/simulation.js';
import type { Point } from '../gamespec/spec.js';
import { createWorldAreas } from '../gamespec/worldAreas.js';
import { createWorldMap } from '../gamespec/worldMap.js';

function defend(site: (typeof sites)[number], x?: number) {
    const sim = createSimulation(encounter(site));
    const target: Point | undefined =
        x === undefined ? undefined : { x, y: 216 };
    let state = sim.snapshot();
    for (let tick = 0; tick < 1_500 && state.status === 'running'; tick++)
        state = sim.step(target);
    return state;
}

test.each([
    { branch: sites[1], x: 90 },
    { branch: sites[2], x: 270 },
])(
    'finishes either route and needs a different position at $branch.name',
    ({ branch, x }) => {
        const map = createWorldMap(world);
        const areaView = createWorldAreas(world, areas);
        const harbor = sites[0];
        const final = sites[3];
        const original = defend(harbor, 180);
        const failedBranch = defend(branch, 180);
        const route = defend(branch, x);
        const ending = defend(final, 180);

        expect(original).toMatchObject({
            status: 'won',
            tick: 1_200,
            counters: { charge: 3, deflected: 12 },
        });
        expect(defend(harbor).status).toBe('lost');
        expect(failedBranch.status).toBe('lost');
        expect(route.status).toBe('won');
        expect(route).toEqual(defend(branch, x));
        expect(ending.status).toBe('won');

        expect(map.enter(harbor.id)).toBe(true);
        map.finish('won');
        const coastOpen = areaView(map.snapshot());
        expect(coastOpen).toEqual([
            {
                id: 'coast',
                available: ['shoals', 'breakwater'],
                cleared: ['harbor'],
            },
            { id: 'outer', available: [], cleared: [] },
        ]);
        expect(map.enter(branch.id)).toBe(true);
        map.finish('lost');
        expect(areaView(map.snapshot())).toEqual(coastOpen);
        expect(map.enter(branch.id)).toBe(true);
        map.finish('won');
        expect(areaView(map.snapshot())).toEqual([
            { id: 'coast', available: [], cleared: ['harbor', branch.id] },
            { id: 'outer', available: ['lighthouse'], cleared: [] },
        ]);
        expect(map.enter(final.id)).toBe(true);
        map.finish('won');
        expect(map.snapshot()).toMatchObject({
            cleared: [harbor.id, branch.id, final.id],
            complete: true,
        });
        map.reset();
        expect(
            areaView(map.snapshot()).map(({ available }) => available),
        ).toEqual([['harbor'], []]);
    },
);

test('rejects partial, duplicate, and unknown area assignments', () => {
    expect(() => createWorldAreas(world, areas.slice(0, 1))).toThrow(
        'cover every node',
    );
    expect(() =>
        createWorldAreas(world, [areas[0], { id: 'outer', nodes: ['harbor'] }]),
    ).toThrow('Unknown or repeated');
    expect(() =>
        createWorldAreas(world, [
            areas[0],
            { id: 'outer', nodes: ['unknown'] },
        ]),
    ).toThrow('Unknown or repeated');
});
