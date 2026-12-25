import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createSimulation } from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { traceTicks } from '../../src/gamespec/trace';
import { courier, game } from './game';

const hold = (ticks: number, point?: Point) =>
    Array.from({ length: ticks }, () => point);

const runs: [number, number, number][] = JSON.parse(
    readFileSync(join(__dirname, 'route.json'), 'utf8'),
);
const legs = runs.map(([ticks, x, y]) => hold(ticks, { x, y }));
const firstParcel = legs[0];
const exit = legs[legs.length - 1];
const approach = legs.slice(0, -1).flat();
const route = legs.flat();

test('collects both parcels, exits, and repeats every snapshot after restart', () => {
    const simulation = createSimulation(game.spec);
    const initial = simulation.snapshot();
    const frames = route.map((input) => simulation.step(input));

    expect(frames.at(-1)).toMatchObject({
        status: 'won',
        counters: { parcels: 2, delivered: 1, hit: 0 },
    });
    expect(simulation.reset()).toEqual(initial);
    expect(route.map((input) => simulation.step(input))).toEqual(frames);
});

test('the exit cannot deliver with a parcel still on the board', () => {
    const simulation = createSimulation(game.spec);
    traceTicks(simulation, [
        ...firstParcel,
        ...hold(22, { x: 18, y: 3.5 }),
        ...exit,
    ]);

    expect(simulation.snapshot()).toMatchObject({
        status: 'running',
        state: 'pickup',
        counters: { parcels: 1, delivered: 0, hit: 0 },
        entities: expect.arrayContaining([
            expect.objectContaining({ kind: 'courier', at: { x: 18, y: 6 } }),
        ]),
    });
});

test('both hazards move and a collision ends the round', () => {
    const simulation = createSimulation(game.spec);
    const initial = simulation.snapshot();
    const moved = simulation.step();
    expect(
        moved.entities
            .filter(({ kind }) => kind === 'patrol')
            .map(({ at }) => at),
    ).toEqual([
        { x: 12, y: 6.3 },
        { x: 4, y: 1.3 },
    ]);

    expect(traceTicks(simulation, hold(60, { x: 12, y: 6 })).at(-1)).toMatch(
        /hit 0→1, lost$/,
    );
    expect(simulation.reset()).toEqual(initial);
});

test('the countdown runs without input and expires at exactly ten seconds', () => {
    const simulation = createSimulation(game.spec);
    const ticks = traceTicks(simulation, hold(119));
    expect(ticks[0]).toBe('12: seconds 10→9');
    expect(simulation.snapshot()).toMatchObject({
        tick: 119,
        status: 'running',
        counters: { seconds: 1 },
    });
    expect(traceTicks(simulation, hold(1))).toEqual(['120: seconds 1→0, lost']);
});

test('changing only steering speed changes the delivery tick on the same trace', () => {
    const faster = createSimulation({
        ...courier,
        kinds: courier.kinds.map((kind) =>
            kind.id === 'courier'
                ? { ...kind, movement: [{ type: 'pointer', speed: 0.8 }] }
                : kind,
        ),
    });
    const tuned = createSimulation(courier);
    const tunedTrace = traceTicks(tuned, route);
    const fasterTrace = traceTicks(faster, route);
    expect(tunedTrace.at(-1)).toBe('45: delivered 0→1, won');
    expect(fasterTrace.at(-1)).toBe('44: delivered 0→1, won');
});

test('changing only the timer budget determines if a late delivery succeeds', () => {
    const patientRoute = [
        ...approach,
        ...hold(84, { x: 18, y: 10.8 }),
        ...exit,
    ];
    const longer = createSimulation({
        ...courier,
        counters: { ...courier.counters, seconds: 15 },
    });
    const tuned = createSimulation(courier);
    const tunedTrace = traceTicks(tuned, patientRoute);
    const longerTrace = traceTicks(longer, patientRoute);
    expect(tunedTrace.at(-1)).toBe('120: seconds 1→0, lost');
    expect(longerTrace.at(-1)).toBe('129: delivered 0→1, won');
    expect(tuned.snapshot().counters.delivered).toBe(0);
});
