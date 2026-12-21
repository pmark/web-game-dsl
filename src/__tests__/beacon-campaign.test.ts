import {
    encounter,
    sites,
    world,
} from '../../demos/beacon-campaign/campaign.js';
import { createSimulation } from '../gamespec/simulation.js';
import type { Point } from '../gamespec/spec.js';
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
        expect(map.enter(branch.id)).toBe(true);
        map.finish('lost');
        expect(map.snapshot().available).toEqual(['shoals', 'breakwater']);
        expect(map.enter(branch.id)).toBe(true);
        map.finish('won');
        expect(map.enter(final.id)).toBe(true);
        map.finish('won');
        expect(map.snapshot()).toMatchObject({
            cleared: [harbor.id, branch.id, final.id],
            complete: true,
        });
    },
);
