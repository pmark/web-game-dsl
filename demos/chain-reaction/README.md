# Chain Reaction

A small example of `drops` combined with the existing GameSpec rules. The spec
is `chainReactionExample` in [`examples.ts`](../../src/gamespec/examples.ts).
This directory adds a title, and in [`art.ts`](./art.ts) its pictures and
sounds. They are all written as data, so the game has no asset files and no
licenses to track.

- A keg has 1 health and drops a blast when defeated. A blast damages other
  kegs, so explosions spread.
- A slime seeks the hero. When defeated, it drops two slimelets, which flee.
- A slimelet drops a gem when a blast or the hero defeats it.

Collect 6 gems to win. Touching a big slime or a blast loses, and so does
reaching tick 720 (60 seconds at the scaffold's 12 Hz).

Stage into a new directory with

```sh
npm run scaffold:stage -- /tmp/chain-reaction demos/chain-reaction/game.ts
```

Open `/tmp/chain-reaction/index.html` and press Start. Hold still for the first
three seconds: your first shot sets off two kegs, and the second blast splits
the slime. Then chase the slimelets. If you never move, the round times out.
