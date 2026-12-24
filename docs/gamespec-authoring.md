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
| Pictures and sound | [Chain Reaction](../demos/chain-reaction/art.ts) |
| Counters, states and transitions | courierExample |
| Target selection | defenseExample |
| Tags, statuses and limits | [Tinderbox](../demos/tinderbox/README.md) |
| Companions and orbiting equipment | [Tinderbox](../demos/tinderbox/README.md) |
| Solid things, crowds, knockback and pulling | [Ring Out](../demos/ring-out/README.md) |
| Maps drawn as text | [Map Sketch](../demos/map-sketch/README.md) |
| Repeatable luck: loot, critical hits, random places | [Huddle](../demos/huddle/README.md) |
| Merging two into one | [Huddle](../demos/huddle/README.md) |
| Power-ups that grant shooting, equipment or new movement | [Tinderbox](../demos/tinderbox/README.md) |
| A 3D scene behind the game, with a camera that directs itself | [3D background](#3d-background) |
| Rewards for a defeat, and waves that wait for the last | [Kitchen Sink](../demos/kitchen-sink/README.md) |
| Orders such as build, upgrade and sell | [Kitchen Sink](../demos/kitchen-sink/README.md) |

[Kitchen Sink](../demos/kitchen-sink/README.md) combines every family in one
finished game. Its tests fail when GameSpec gains an option that the game
doesn't use, so add new behaviors there too.

## Draw a map

Don't type coordinates for a room, maze or level. Draw it, and let
[readMap](../src/gamespec/map.ts) make the `arena` and `spawns`:

```ts
const map: MapSpec = {
    rows: [
        '########',
        '#P..~~g#',
        '#..##..#',
        '#...b..#',
        '########',
    ],
    legend: { '#': 'wall', '.': null, '~': 'bog', P: 'hero', b: 'bat', g: 'gem' },
};
const { arena, spawns, at } = readMap(map);
const spec: GameSpec = { version: 1, arena, spawns, counters: { gems: at.g.length }, /* kinds, contacts, … */ };
```

- A letter only says where a thing is. Its kind, tags and contacts say what it
  does, so one `walker` and `bog` rule covers every bog on every map.
- `cell` sets the size of a cell in arena units. A wall's `radius` should be half
  of it. Make walls solid with a `push` contact.
- Use an object in the legend to say more: `{ kind: 'bat', tick: 120 }` starts
  later, `state` puts it in a wave and `health` starts it wounded.
- Use a list for a gate that every wave comes through:
  `G: [{ kind: 'imp', state: 'one' }, { kind: 'bat', state: 'two', tick: 24 }]`.
- To draw a road, add `paths: [{ id: 'road', from: 'S', to: 'K', along: '=' }]`.
  `readMap` returns its corners as points. No rule follows them yet. The road
  must be one cell wide and can't run beside itself.
- Check your work without seeing it. A bad drawing throws an error that lists
  every wrong row and letter. Then print
  `describeMap(map, { from: 'P', blocks: ['#'] })`, which counts each letter and
  names whatever can't be walked to.
- Count letters with care in wide rows. That is where models slip.

One limit: `seek` walks straight and gets stuck behind walls.
[Map Sketch](../demos/map-sketch/README.md) is a game with a map you can edit
while it runs.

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
instructions and colors, or its [pictures and sound](#pictures-and-sound). Press Start to begin, or Restart to reset the run.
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

## Pictures and sound

A game names its pictures and sounds in two tables, next to its spec. Give them
to the scaffold as `sprites` and `sound` in place of `colors`.
[Chain Reaction](../demos/chain-reaction/art.ts) is a complete example to copy.
The spec stays free of both, so the rules run the same without them.

```ts
const sprites: SpriteTable = {
    pictures: {
        slime: {
            pixels: ['.ggg.', 'gwgwg', 'ggggg'],
            colors: { g: '#36a76e', w: '#fff' },
        },
        flame: { circle: '#ff7a2f88' },
    },
    // Every kind needs a line. Later kinds are drawn on top. null hides one.
    kinds: { slime: { pictures: ['slime'], faces: 'right' }, tally: null },
    // Drawn over whoever has the status.
    statuses: { burning: 'flame' },
};
const sound: SoundTable = {
    sounds: {
        thud: { wave: 'triangle', notes: [240], slide: 0.5, seconds: 0.1 },
        jingle: { wave: 'square', notes: [523, 659, 784], seconds: 0.6, volume: 0.25 },
    },
    cues: [
        { on: 'hurt', who: 'enemy', sound: 'thud' },
        { on: 'won', sound: 'jingle' },
    ],
};
```

- **Name tags in cues**, as in rules. A new kind tagged `enemy` then has every
  sound that names `enemy`.
- **A cue's `on`** is `spawn`, `hurt`, `heal`, `defeat`, `expire`, `remove`,
  `status`, `counter` (it went up), `state`, `won` or `lost`. A lethal hit is a
  `defeat` and not also `hurt`.
- **Make assets in code first.** Pixel pictures and tones need no download and
  no license. Shots repeat most, so keep them short and near 0.15 in volume.
- **Files work too.** Put one beside the game, `import slime from './slime.png'`
  and use `{ file: slime }`. For a sheet, add a `tile`. Staging packs the file
  into the page. Before you add one, check its license, and record its source and
  license in the game's README. [Kenney](https://kenney.nl/support) packs are
  public domain (CC0). OpenGameArt and Freesound mix licenses, so check each
  file there.
- **Mistakes stop the game at once.** Staging refuses a missing picture, an
  unknown tag or field, a row of the wrong length or a file it can't pack, and
  says where. It can't check that a color's name is spelled right.
- **Test cues without a browser.** `soundsFor(spec, cues, before, after)` lists
  what one tick plays.

A custom page calls [createSprites](../src/gamespec/sprites.ts) and
[createSounds](../src/gamespec/sound.ts), and passes `resize` and `ticked` on
from `play`. [scaffold/main.ts](../scaffold/main.ts) shows both, with a button
that turns sound off. Tinderbox draws its own art and uses only `createSounds`.

Phones allow sound only after a tap, which the Start button provides. An iPhone's
silent switch can also mute it. There is no music or looping yet.

## Add a HUD or menus with React

Counters, hearts, buttons, upgrade choices and menus can be React components in
a layer over the game. It is optional: only
[`overlay.ts`](../src/gamespec/overlay.ts) imports React, so a game that doesn't
import that file doesn't load it. React adds about 70 KB, compressed, to a page.

```tsx
/** @jsxRuntime automatic */
/** @jsxImportSource react */
import { mountOverlay, useGame, useGameValue } from '../../src/gamespec/overlay.js';
import { play } from '../../src/gamespec/play.js';

function Hud() {
    const { start, togglePause } = useGame();
    const { gold, phase } = useGameValue((game) => ({
        gold: game.snapshot().counters.gold,
        phase: game.phase(),
    }));
    if (phase === 'ready' || phase === 'over')
        return (
            <div className='menu' data-touch>
                <button type='button' onClick={() => start()}>Play</button>
            </div>
        );
    return (
        <>
            <p>{gold} gold</p>
            <button type='button' onClick={togglePause}>Pause</button>
        </>
    );
}

const game = play(spec, { canvas, ticksPerSecond: 12, draw });
mountOverlay(game, stage, <Hud />);
```

`stage` is the element around the canvas. Give it `position: relative`. The
layers stack in the order they are in it: a background, the canvas, then the
overlay, which `mountOverlay` always puts last.

- **Read small values.** `useGameValue` runs its function after every tick, but
  the component renders only when the answer changes. Return `gold`, not the
  whole snapshot, which changes every tick. Give parts that change at different
  times their own component.
- **Keep movement on the canvas.** Anything that moves every frame, such as a
  health bar over an enemy, belongs in `draw`. React here updates at most once a
  tick.
- **Touches go through** the overlay to the game, except on buttons, links, form
  fields and anything marked `data-touch`. Mark a menu that covers the game. A
  button also works while another finger is steering.
- **Keep rules out.** A button may start, pause or load a run. The spec decides
  everything that happens in it.
- **The page's own state**, such as a run's upgrades, can be read in
  `useGameValue` too. Change it in `ticked` or `changed`, which run first.
  Replace a list instead of adding to it, as in `upgrades = [...upgrades, id]`.
  A list changed in place looks the same to React, so nothing updates.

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
