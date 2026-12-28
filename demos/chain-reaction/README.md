# Chain Reaction

You get one match. A tap lights a fire, and whatever drifts into a fire goes off
with a fire of its own. Wait for a crowd, then tap before the 20-second fuse runs
out, and set off as many as the level asks for. Nothing in the rules says how long a chain gets.

| What drifts | What it does when it goes off |
| --- | --- |
| Red keg | Lights a fire |
| Slime | Splits into two small slimes, which can go off too |
| Blue sparkler | Throws six sparks, and each can set off one thing far away |
| Dark tar keg | Burns low for a long time |
| Purple magnet | Pulls everything near it toward its fire |

The first level teaches this without words, for a child who can't read yet. A
hand points at a curl of kegs that lie still, and a tap nearly anywhere sets
them all off one after another. The match goes to the tap and burns up. Every
tap after that gets only smoke, and changes nothing.

Each thing in a chain scores 10 more than the one before it. A level is won
when the chain burns out, so a long chain keeps paying after the goal. A level
you lose starts again with the same layout, so you can learn it.

- [`spec.ts`](./spec.ts) has the rules, the first level and the ten written levels. After
  those, new layouts go on for ever.
- [`art.ts`](./art.ts) has the pictures and sounds, all written as data, so the
  game has no asset files and no licenses to track.
- [`bot.ts`](./bot.ts) has three players: one taps anywhere, one taps the
  biggest crowd at once, and one waits for a better crowd.

The level seeds and goals were picked by playing each level with many taps.
Pick them again after changing a number in `spec.ts`. On layouts nobody
picked, waiting helps less.

Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/chain-reaction demos/chain-reaction/game.ts
```

The older game of the same name, with a hero who shoots and collects gems, is
still `chainReactionExample` in
[`examples.ts`](../../src/gamespec/examples.ts), because the guides use it.
