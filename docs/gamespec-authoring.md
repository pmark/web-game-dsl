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
| Power-ups that grant shooting, equipment or new movement | [Tinderbox](../demos/tinderbox/README.md) |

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
