# Core Salvage

Collect two cores in each of two sectors. Between sectors choose faster steering
or six extra ticks. Winning unlocks a reserve cell that adds four ticks per
encounter in later runs. The reserve is held in page memory and survives restarting a run.
Reloading the page clears it. Losing does not award a reserve.

## Run locally

From the repository root, run `npm run dev` and open the
`/demos/three-loop-roguelite/` route on the Vite server.

## Browser QA

The arena uses 22 × 16 logical units. Coordinates below are relative to the
canvas's top-left corner, as percentages of its displayed width and height.
Tap or drag to set a destination. The ship continues toward it.

1. Press Start run. In sector one tap (36%, 50%), wait for one core, then tap (73%, 50%).
2. At the choice screen select Thrusters. Tap (55%, 25%), wait for one core,
   then tap (82%, 75%). Verify the win and the reserve message.
3. Start the next run. Verify the reserve remains visible and no upgrade is
   selected. Clear sector one and select Battery. Verify the second sector
   can run six ticks longer than Thrusters.
4. Start another run and leave the ship idle. Verify loss, then restart.
   The reserve remains unlocked and the run starts at tick zero with no upgrade.

Arrow keys also steer in short increments. The simulation advances every
300 ms. Between ticks the view redraws on every display frame and slides
entities from the previous snapshot to the current one, so the ship on screen
trails the simulation by up to one tick. That is display only: ticks, inputs
and replay are unaffected. Sector changes, wins, losses and restarts draw the
new snapshot directly. For deterministic checks run
`npm test -- --runInBand demos/three-loop-roguelite`.
Check types with `npx tsc -p demos/three-loop-roguelite/tsconfig.json` and lint
with `npx biome lint demos/three-loop-roguelite/*.ts`.

The controller owns phase and profile transitions. Each sector uses a fresh
GameSpec simulation, so counters reset at sector boundaries. The reserve
is a boolean and cannot stack on repeated wins.
