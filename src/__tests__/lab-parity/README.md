# Lab parity: Lantern Run and Beacon Defense on one runtime

Two draft experiments in [pmark/arcadia-lab](https://github.com/pmark/arcadia-lab),
`experiments/lantern-run-fleeing/` and `experiments/beacon-defense/`, run on
one copy of this runtime: `experiments/_lab/gamespec-runtime.mjs`, built from
commit `7648a30` of this repository. Each page is plain HTML with a
`<script type="module">` that imports `./spec.mjs` and `../_lab/`, so a phone
preview needs no build step.

This folder holds copies of the two specs (Lab commit `2eadf24`), the Lab's
spec adapter as TypeScript, and one benchmark input per game
(`traces.json`, `[ticks, x, y]` pointer runs at 60 ticks a second).

| Check | Runtime | Command |
| --- | --- | --- |
| Benchmark input, restart, two spec edits | this repository's | `npx jest src/__tests__/lab-parity` |
| The same, plus "the copies match the Lab" and "both pages load one runtime with no build" | the Lab's pinned copy | `node scripts/lab-parity.mjs <arcadia-lab checkout>` |
| Both pages in Chrome at 390×844 with touch, then Play again | the Lab's pinned copy | `node scripts/lab-touch.mjs <arcadia-lab checkout> [--base <Operator address>]` |

What the benchmark input gives on both runtimes:

| Game | Result | Tick | Counters | After Play again |
| --- | --- | --- | --- | --- |
| Lantern Run | won | 212 | lights 5, approaches 5 | tick 0, lights 0; the same input wins the same way |
| Beacon Defense | won | 1,200 | charge 3, deflected 12 | tick 0, charge 3, deflected 0; the same again |

## An editable example: one number in the spec changes the game

Lantern Run's lanterns start fleeing when the keeper comes within 108 pixels.
In `experiments/lantern-run-fleeing/spec.mjs`, change:

```js
{ kind: "flee", target: "keeper", within: 108, speed: 94 },
```

to

```js
{ kind: "flee", target: "keeper", within: 160, speed: 94 },
```

Lanterns now run sooner. The benchmark input that won at tick 212 catches only
two before time runs out (lost at tick 1,080). A player who keeps chasing still
wins, but takes 263 ticks instead of 212.

Beacon Defense's equivalent is its firing cooldown. In
`experiments/beacon-defense/spec.mjs`, change `cooldown: 0.95` to
`cooldown: 1.6`. The beacon fires less often, deflects 9 instead of 12, and the
gate goes dark at tick 1,105.

Nothing else changes: not the runtime, the adapter or the page. Reload the
preview to play the edited game. Both edits are checked in
`lab-parity.test.ts` and `scripts/lab-parity.mjs`; neither is committed to the
Lab, where both games keep their original numbers.
