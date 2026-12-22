import { interpolate } from '../../src/gamespec/interpolate.js';
import { createSimulation } from '../../src/gamespec/simulation.js';
import { encounter, freshProfile, startRun } from './controller.js';

const ship = (entities: ReturnType<typeof interpolate>) =>
    entities.find((entity) => entity.kind === 'player');

test('moves the ship evenly between ticks and lands exactly on each snapshot', () => {
    const sim = createSimulation(encounter(startRun(freshProfile)));
    const previous = sim.reset();
    const current = sim.step({ x: 8, y: 8 });
    expect(interpolate(previous, current, -0.1)).toEqual(previous.entities);
    expect(interpolate(previous, current, 0)).toEqual(previous.entities);
    expect(ship(interpolate(previous, current, 0.25))?.at).toEqual({
        x: 2.5,
        y: 8,
    });
    expect(interpolate(previous, current, 1)).toBe(current.entities);
    expect(interpolate(previous, current, 1.4)).toBe(current.entities);
});

test('keeps a collected core beneath the ship until the ship arrives', () => {
    const sim = createSimulation(encounter(startRun(freshProfile)));
    let previous = sim.reset();
    let current = sim.step({ x: 8, y: 8 });
    while (current.counters.cores === 0) {
        previous = current;
        current = sim.step();
    }
    const kinds = (progress: number) =>
        interpolate(previous, current, progress).map((entity) => entity.kind);
    expect(kinds(0.99)).toEqual(['core', 'player', 'core']);
    expect(kinds(1)).toEqual(['player', 'core']);
});

test('shows an entity that just appeared at its own position', () => {
    const sim = createSimulation(encounter(startRun(freshProfile)));
    const current = sim.reset();
    const empty = { ...current, entities: [] };
    expect(interpolate(empty, current, 0.5)).toEqual(current.entities);
});

test('drawing between ticks does not change a replay', () => {
    const inputs = [{ x: 8, y: 8 }, undefined, undefined, { x: 3, y: 14 }];
    function replay(draw: boolean) {
        const sim = createSimulation(encounter(startRun(freshProfile)));
        const frames = [sim.reset()];
        for (const input of inputs) {
            const previous = frames[frames.length - 1];
            const current = sim.step(input);
            if (draw)
                for (const progress of [0, 0.3, 0.6, 1])
                    interpolate(previous, current, progress);
            frames.push(current);
        }
        return frames;
    }
    expect(replay(true)).toEqual(replay(false));
});
