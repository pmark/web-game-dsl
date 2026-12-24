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
| Tags, statuses and limits | [Tinderbox](../demos/tinderbox/README.md) |
| Companions and orbiting equipment | [Tinderbox](../demos/tinderbox/README.md) |
| Power-ups that grant shooting, equipment or new movement | [Tinderbox](../demos/tinderbox/README.md) |
| A 3D scene behind the game, with a camera that directs itself | [3D background](#3d-background) |

[Kitchen Sink](../demos/kitchen-sink/README.md) combines every family in one
finished game. Its tests fail when GameSpec gains an option that the game
doesn't use, so add new behaviors there too.

## Rules that combine

Emergent play comes from rules that feed each other, not from rules for pairs.
[Tinderbox](../demos/tinderbox/README.md) shows how:

- Name a tag such as `flammable`, not a kind. A new enemy then joins every rule
  that fits it.
- Let a status grant a tag. Burning things are `hot`, and one rule says hot
  things light flammable ones, so fire spreads by itself.
- Apply the same rules to the player and the enemies.
- If two upgrades need a rule of their own to work together, look for the tag
  that is missing.
- Set `limits` in any game where entities can create entities.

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

## 3D background

Any game can have a ThreeJS scene behind it, with a camera that directs
itself. It is optional: a game that doesn't ask for it never loads ThreeJS.
Describe the scene as data in a file of its own, and load that file with
`import()`, so the game starts first:

```ts
// backdrop.ts
import { type Look, createBackdrop } from '../../src/gamespec/backdrop.js';

const look: Look = {
    haze: '#0b1030',
    light: '#cdd8ff',
    glows: [{ from: 'hot', color: '#ff8430', reach: 8 }],
    scenery: [
        { shape: 'rock', count: 80, color: '#444a66', size: [1, 4], depth: [6, 20], where: 'anywhere' },
    ],
};
export const open = (canvas: HTMLCanvasElement) => createBackdrop(canvas, { look });

// main.ts
play(spec, {
    canvas,
    ticksPerSecond: 12,
    draw,
    backdrop: import('./backdrop.js').then(({ open }) => open(backdropCanvas)),
});
```

Put `<canvas id="backdrop" aria-hidden="true" hidden></canvas>` first in the
body, then the game, then any HUD:

```css
#backdrop { position: absolute; top: 0; left: 0; width: 100%; height: 100dvh; pointer-events: none; }
#backdrop[hidden] { display: none; }
main { position: relative; }
```

- **Clear the game canvas** with `clearRect`, not a fill, or it covers the
  scene. If the game paints its own floor, use `shown` to paint it only while
  the backdrop is hidden.
- **The camera needs no code.** It follows the kind with `pointer` movement,
  leans towards a boss and drops lower, shakes when the player is hurt, rises
  on a win and sinks on a loss. With no player it drifts slowly. The boss is
  the kind with three times the health of any other, or name one with
  `camera: { boss: 'king' }`. The whole scene holds still for people who ask
  for reduced motion.
- **The floor stays put.** The camera moves but never turns, so the arena is
  always exactly under the game's own drawing. What is deeper shifts more. For a
  sense of depth, leave out `ground` or give it `grates`.
- **`glows` ties the scene to the rules.** Name a tag such as `hot`, and
  everything that has it, or catches it from a status, lights the scene. Four
  lights at most shine at once.
- **`build`** adds your own ThreeJS objects when shapes aren't enough.
- **Phones that can't keep up** get a less sharp scene, then none, and the game
  goes on without it. Browsers without a graphics processor never show it, so
  `npm run check:fps` measures the game without its backdrop on such a machine.
  Try a real phone before you hand over a game that has one.

## Frame rate

A game must move at the display's frame rate, normally 60 frames per second.
Under 50 is a defect. Measure it before handing a game over, and report the
number:

```sh
npm run check:fps                       # every demo and the scaffold
npm run check:fps -- /path/to/index.html   # a staged experiment
```

The check plays each game in Chrome at phone size with the CPU slowed four
times. It counts frames in which the drawn shapes changed, so a page that
redraws the same picture between slow ticks still fails. It supports 2D canvas
only. Set `CHROME_PATH` to use another Chrome or Chromium. A desktop result
doesn't replace trying a real phone.

The scaffold already follows these rules. Keep to them in a custom page:

- Step rules on a fixed tick and draw from one `requestAnimationFrame` loop.
  [play](../src/gamespec/play.ts) does this, with steering, pausing and a canvas
  that fits the screen. Tinderbox and Kitchen Sink show how to use it.
  Never draw only when the rules tick, or from `setInterval`.
- Glide between ticks with [interpolate](../src/gamespec/interpolate.ts). Don't
  raise the tick rate to hide choppy drawing, because that changes the rules.
- Cap how much time one frame can catch up on, so a hidden tab doesn't race
  ahead when it returns.
- Update text once per tick, not once per frame. Read element sizes on input or
  resize, not while drawing.
- Draw layers that don't move once and reuse them. Avoid `shadowBlur`, filters
  and new gradients in every frame, and cap a canvas's pixel ratio at 2.
- Stop the loop when nothing can move.
