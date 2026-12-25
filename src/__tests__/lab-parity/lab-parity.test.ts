import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
    type GameSnapshot,
    createSimulation,
} from '../../gamespec/simulation.js';
import { type LabSpec, toGameSpec } from './labSpec.js';

// Copies of the two Lab drafts and their benchmark input. The same files are
// replayed on the Lab's own pinned runtime by `scripts/lab-parity.mjs`.
const read = (file: string) =>
    JSON.parse(readFileSync(join(__dirname, file), 'utf8'));
const lantern: LabSpec = read('lantern-run-fleeing.json');
const beacon: LabSpec = read('beacon-defense.json');
const traces: Record<string, [number, number, number][]> = read('traces.json');

type Game = ReturnType<typeof createSimulation>;

function replay(game: Game, runs: [number, number, number][]) {
    let state = game.snapshot();
    for (const [count, x, y] of runs)
        for (let i = 0; i < count && state.status === 'running'; i++)
            state = game.step({ x, y });
    // After the last run, the finger stays where it was until the round ends.
    const [, x, y] = runs[runs.length - 1];
    for (let i = 0; i < 5_000 && state.status === 'running'; i++)
        state = game.step({ x, y });
    return state;
}

const result = ({ status, tick, counters }: GameSnapshot) => ({
    status,
    tick,
    counters,
});

function playTwice(spec: LabSpec, runs: [number, number, number][]) {
    const game = createSimulation(toGameSpec(spec));
    const first = replay(game, runs);
    const restarted = game.reset();
    const second = replay(game, runs);
    return { first, restarted, second };
}

// The two numbers these tests tune, as a writable view of a spec copy.
type Tunable = {
    recipes: Record<
        string,
        { motion: { within?: number }[]; emits: { cooldown: number } }
    >;
};

function edit(spec: LabSpec, change: (copy: Tunable) => void): LabSpec {
    const copy = JSON.parse(JSON.stringify(spec));
    change(copy);
    return copy;
}

test('Lantern Run lights five lanterns on the benchmark input, then restarts', () => {
    const { first, restarted, second } = playTwice(
        lantern,
        traces['lantern-run-fleeing'],
    );
    expect(result(first)).toEqual({
        status: 'won',
        tick: 212,
        counters: { lights: 5, approaches: 5 },
    });
    expect(result(restarted)).toEqual({
        status: 'running',
        tick: 0,
        counters: { lights: 0, approaches: 0 },
    });
    expect(
        restarted.entities.filter(({ kind }) => kind === 'lantern'),
    ).toHaveLength(6);
    expect(second).toEqual(first);
});

test('Beacon Defense deflects 12 with all three gate charges, then restarts', () => {
    const { first, restarted, second } = playTwice(
        beacon,
        traces['beacon-defense'],
    );
    expect(result(first)).toEqual({
        status: 'won',
        tick: 1_200,
        counters: { charge: 3, deflected: 12 },
    });
    expect(result(restarted)).toEqual({
        status: 'running',
        tick: 0,
        counters: { charge: 3, deflected: 0 },
    });
    expect(second).toEqual(first);
});

test('a wider flee radius in the spec makes the benchmark run lose', () => {
    const wider = edit(lantern, (spec) => {
        spec.recipes.lantern.motion[0].within = 160;
    });
    const { first } = playTwice(wider, traces['lantern-run-fleeing']);
    expect(result(first)).toEqual({
        status: 'lost',
        tick: 1_080,
        counters: { lights: 2, approaches: 4 },
    });
    // A player who keeps chasing the nearest lantern still wins, later.
    const chase = (spec: LabSpec) => {
        const game = createSimulation(toGameSpec(spec));
        let state = game.snapshot();
        while (state.status === 'running') {
            const keeper = state.entities.find(({ kind }) => kind === 'keeper');
            const [nearest] = state.entities
                .filter(({ kind }) => kind === 'lantern')
                .map(({ at }) => ({
                    at,
                    away: Math.hypot(
                        at.x - (keeper?.at.x ?? 0),
                        at.y - (keeper?.at.y ?? 0),
                    ),
                }))
                .sort((a, b) => a.away - b.away);
            state = game.step(nearest.at);
        }
        return result(state);
    };
    expect(chase(lantern)).toMatchObject({ status: 'won', tick: 212 });
    expect(chase(wider)).toMatchObject({ status: 'won', tick: 263 });
});

test('a slower firing cooldown in the spec lets the gate go dark', () => {
    const slower = edit(beacon, (spec) => {
        spec.recipes.beacon.emits.cooldown = 1.6;
    });
    const { first } = playTwice(slower, traces['beacon-defense']);
    expect(result(first)).toEqual({
        status: 'lost',
        tick: 1_105,
        counters: { charge: 0, deflected: 9 },
    });
});
