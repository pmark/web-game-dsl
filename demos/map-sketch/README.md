# Map Sketch

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/map-sketch/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/map-sketch.md).

**A case study in maps as text.** Each letter is a thing in the game, so a person or an agent
can read a map, change it and see what is wrong with it.

A small game beside the text that draws its map. Change a letter and the game
changes with it. Collect every gem, and lure beetles through fire or into the bog.

```sh
npm ci
npx vite --open /demos/map-sketch/              # play it
node demos/map-sketch/build.mjs <new-directory> # one self-contained file
```

Slide your thumb anywhere on the screen, or use the arrow keys or WASD.

## What to look for

- [`game.ts`](game.ts) has the first map, the legend and the rules. The rules
  never mention a place, so they work on any map.
- Bog slows and fire burns any `walker`, which is you and the beetles alike.
- The box under the map shows what `describeMap` tells an agent. Wall in a gem to
  see it reported, or make a row too long to see the error.

[Draw a map](../../docs/gamespec-authoring.md#draw-a-map) explains the format.
