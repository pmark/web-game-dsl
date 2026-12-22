# Authoring a GameSpec

Use the optional [world map](../src/gamespec/worldMap.ts) to connect multiple
encounters into one campaign. Declare a starting node and the next node IDs for
each encounter. Start only a currently available node, then report its outcome
to the map. A win opens the node's exits. A loss leaves the cleared route
unchanged. An encounter with no exits ends the campaign when won. The map reads
no input or clock. Each encounter still owns its own GameSpec simulation.

[Beacon Defense](../demos/beacon-campaign/README.md) shows a two-route map and a
complete campaign built from one defense encounter shape.

The spec describes rules as plain data. The renderer draws snapshots and supplies pointer input. Keep rules out of the renderer. Each step advances one fixed logical tick; reset restores the initial run. See [the examples](../src/gamespec/examples.ts) and [the types](../src/gamespec/spec.ts).

| Family | Runnable example to inspect |
| --- | --- |
| Movement and steering | collectionExample |
| Contact and proximity | collectionExample |
| Effects and health | defenseExample |
| Timers and cooldowns | defenseExample |
| Spawning and expiry | defenseExample |
| Drops: loot, splitting and chain reactions | chainReactionExample |
| Counters, states and transitions | courierExample |
| Target selection | defenseExample |

The upstream repository runs the examples and traces with `npm test -- --runInBand src/__tests__/gamespec-families.test.ts`. The starter uses collectionExample. Change its data in the upstream checkout, validate with createSimulation, and replay the same pointer inputs twice. A copied Lab experiment is static output. Regenerate it from the source checkout after changes.

## Stage a Lab experiment

In a clean Web Game DSL checkout at the reviewed commit, run `npm ci`, then
`npm run scaffold:stage -- /path/to/new-experiment`. Copy the resulting directory
into the Lab's experiments directory using a lowercase hyphenated name. It
contains a self-contained index.html and experiment.json and needs no network
or build step to play. The command refuses to overwrite an existing directory.

Record `git rev-parse HEAD` with the handoff. To reproduce, extract that exact
revision with `git archive <commit> | tar -x -C <empty-directory>`, run
`npm ci` there and repeat the staging command. Edit scaffold/main.ts to select
or adapt a spec in the source checkout, then generate a new directory. Keep the
renderer limited to snapshot drawing and input.

## Change the game

Edit `scaffold/game.ts` in the source checkout to change the spec, title,
instructions and colors. Press Start to begin, or Restart to reset the run.
The renderer reads arena dimensions and displays all snapshot counters.
Rules advance 12 times a second. The renderer draws every display frame and
glides entities between ticks with [interpolate](../src/gamespec/interpolate.ts),
which never changes the simulation.
To stage a different definition without changing the renderer, export
`game` with the same shape from a TypeScript file and run
`npm run scaffold:stage -- /path/to/new-experiment /path/to/game.ts`.
The definition may import the existing examples and GameSpec types from the
source checkout. Staging validates the spec before creating output.

For the default definition, check the renderer and game types with
`npx tsc -p scaffold/tsconfig.json`. This configuration resolves
`#game-definition` to `scaffold/game.ts`, matching the default staging alias.
