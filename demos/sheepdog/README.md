# Sheepdog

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
herder       won 11, lost 29, stuck 0
guard        won 37, lost 3, stuck 0
```

The chaser runs at the nearest sheep. The herder gets behind them but ignores
wolves, and the guard minds both.
