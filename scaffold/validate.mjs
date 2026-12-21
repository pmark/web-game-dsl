import { build } from 'esbuild';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
const result = await build({
    stdin: { contents: `
        import { createSimulation } from './src/gamespec/simulation';
        import { collectionExample } from './src/gamespec/examples';
        const sim = createSimulation(collectionExample);
        const inputs = [{x:6,y:10}, {x:6,y:10}, {x:6,y:16}, {x:6,y:16}];
        const replay = () => { sim.reset(); return inputs.map(p => sim.step(p)); };
        const first = JSON.stringify(replay());
        const second = JSON.stringify(replay());
        if (first !== second) throw new Error('Replay differs');
        if (JSON.parse(first).at(-1).counters.coins < 1) throw new Error('No collection');
    `, resolveDir: process.cwd() },
    bundle: true, write: false, format: 'iife', platform: 'node',
});
runInNewContext(result.outputFiles[0].text, {});
assert.ok(result.outputFiles[0].text.length);
