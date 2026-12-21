import assert from 'node:assert/strict';
import { createSimulation } from '../../src/gamespec/simulation';
import type { GameSpec, Point } from '../../src/gamespec/spec';
import { game } from './game';

function run(spec: GameSpec, route: readonly Point[]) {
    const sim = createSimulation(spec);
    const frames = [sim.snapshot()];
    for (let i = 0; i < 240; i++) {
        const state = sim.step(route[frames.at(-1)?.counters.parcel ? 1 : 0]);
        frames.push(state);
        if (state.status !== 'running') break;
    }
    return frames;
}
const route = [{ x: 7, y: 3 }, { x: 18, y: 6 }];
const baseline = run(game.spec, route);
assert.deepEqual(run(game.spec, route), baseline);
assert.equal(baseline.at(-1)?.status, 'won');
const slow: GameSpec = {
    ...game.spec,
    kinds: game.spec.kinds.map(k => k.id === 'courier'
        ? { ...k, movement: [{ type: 'pointer', speed: 0.55 }] } : k),
};
const short: GameSpec = {
    ...game.spec,
    outcomes: game.spec.outcomes.map(o => o.when.type === 'tick'
        ? { ...o, when: { type: 'tick', atLeast: 15 } } : o),
};
const slowFrames = run(slow, route);
const shortFrames = run(short, route);
assert.equal(slowFrames.at(-1)?.status, 'won');
assert.equal(shortFrames.at(-1)?.status, 'lost');
const hazard = createSimulation(game.spec);
let collision = hazard.snapshot();
for (let i = 0; i < 100 && collision.status === 'running'; i++)
    collision = hazard.step({ x: 12, y: 6 });
assert.equal(collision.status, 'lost');
assert.ok(collision.counters.hit > 0);
assert.equal(hazard.reset().tick, 0);
assert.equal(hazard.snapshot().counters.hit, 0);
for (const [name, frames] of [['baseline', baseline], ['speed 0.55', slowFrames], ['deadline 15', shortFrames]] as const) {
    const end = frames.at(-1);
    assert.ok(end);
    console.log(JSON.stringify({ name, tick: end.tick, score: end.counters.delivered, status: end.status }));
}
console.log(JSON.stringify({ collisionTick: collision.tick, reset: 'passed', replay: 'identical' }));
