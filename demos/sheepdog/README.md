# Sheepdog

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/sheepdog/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/sheepdog.md).

**A case study in animals with minds of their own.** A sheep knows four things: what to run from, three
times, and where to drift back to. [Sheepdog 3D](../sheepdog-3d/README.md) draws the same rules in 3D.

You are the dog. Get behind twelve sheep, squeeze them through the gate at the top
and keep the wolves off the stragglers. Lose four and it is over.

[`spec.ts`](spec.ts) holds the rules and the field, drawn as text.
[`game.ts`](game.ts) has the pictures, sounds, button and live count, and
[`bot.ts`](bot.ts) the players that test it. The scaffold draws it. Stage it into
a new directory with

```sh
npm run scaffold:stage -- /tmp/sheepdog demos/sheepdog/game.ts
```

Open `/tmp/sheepdog/index.html` and press Start, or add `?autoplay` to watch a bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Sheep run from you, split and bunch up | `flee` from the dog, and a `push` that both sides share |
| The gate jams | Sheep are solid to each other and to the hedge |
| Wolves come around the hedges | `seek` with `route` |
| Wolves take stragglers | They go for the nearest sheep, and `flee` from the dog |
| A bark scares everything | A status with the tag `loud`, which wolves and sheep both `flee` |

## Does good herding matter?

`npm run trials -- sheepdog 40` plays 40 fields with each bot:

```text
idle         won 0, lost 40, stuck 0
chaser       won 0, lost 40, stuck 0
herder       won 6, lost 34, stuck 0
guard        won 39, lost 1, stuck 0
```

The chaser runs at the nearest sheep. The herder gets behind them but ignores
wolves, and the guard minds both.

## After a win

`next` in `game.ts` offers another level, up to the tenth, and changes one number: the
wolves come 7% sooner each time. The guard still wins 10 of 16 fields in level 10, and the
herder none.
