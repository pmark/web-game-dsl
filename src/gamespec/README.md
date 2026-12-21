# Headless GameSpec v1

Define a plain object using `satisfies GameSpec` from `spec.ts`, or supply decoded JSON directly to `createSimulation` from `simulation.ts`. The factory validates and copies the spec. It returns `step(pointer?)`, `snapshot()`, and `reset()`. The [fixtures](../__tests__/gamespec.test.ts) show complete collection and relay specs.

The caller owns the clock. Each call to `step()` advances one logical tick, using arena units per tick for speeds and ticks for cooldowns and schedules. A point sets a pointer destination, an omitted argument keeps it, and `null` clears it. Snapshots are detached copies with stable entity IDs within each run.

- Tick zero places initial entities in declaration order. Reset returns to tick zero with fresh IDs, scheduled spawns, cooldowns, counters, movement state, and pointer state.
- Each step places scheduled entities, then chooses each entity's first applicable movement rule from the same set of pre-move positions. Pointer movement uses the destination clamped to the arena. Flee and seek choose the nearest matching entity within range, breaking ties by spawn order. Coincident flee moves along positive x. Patrol reflects along one axis and always applies when reached.
- Emitters first fire one cooldown after birth and repeat at that interval, spawning after movement. An emitter with an optional `aim` stays ready until the nearest matching target is in range. A fired entity follows its launch velocity whenever no movement rule applies. Emitted entities can overlap on their birth tick and first move on the next tick. A kind's optional `lifetime` expires the entity before emission and contact processing on its deadline tick.
- Circle contact includes tangency. Rules run in spec order and visit pairs in spawn order. Same-kind pairs appear once. All effects for a contact apply in order. A removed entity is immediately ineligible for subsequent contacts. Continuing overlaps can apply again on later ticks if both entities remain.
- The first matching outcome ends the run after contacts. Calls to `step()` then return the final state until reset.

An earlier Lab comparison verified touch steering, single-use signed pickups, win and timeout, and replay. The spec-driven prototype changed the timer and added patrol through data edits. Those behaviors inform the original fixtures here. The relay fixture checks a separate timing and contact case by changing just its cooldown and replaying the same ticks.

## Repository baseline and QA

At `9d209701efc0362eb6685c25a85b06ccea483584`, dependencies were installed with `npm ci` using Node `v26.9.0` and npm `11.19.1`.

| Check | Base result |
| --- | --- |
| `npm run build:npm` | Exit 1. `src/core/audio.ts` reports TS1005 at 66:64 and 76:49. `src/core/state.ts` reports TS4033 at 7:13, TS4025 at 10:21 and 32:14, and TS1161 at 19:27. |
| `npm test -- --runInBand` | Exit 0. One suite and one test passed under the existing Jest matcher. |

From the PR branch, run `npm test -- --runInBand src/__tests__/gamespec.test.ts` for the GameSpec fixtures and `npm test -- --runInBand` for the full configured suite. Run `npm run build:npm -- --outDir node_modules/.cache/gamespec-build` to reproduce the baseline diagnostics with scratch output.
