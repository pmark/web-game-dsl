# Paint Tag

Two colors of dots repaint each other, and yours is outnumbered. You are one dot
that nobody can paint. Block a gap, raise a flag to pull your side together, or
give a friend a thick coat, and tip a battle that would otherwise be lost.

[`spec.ts`](spec.ts) holds the rules and the map, drawn as text.
[`game.ts`](game.ts) has the pictures, sounds, buttons and live count, and
[`bot.ts`](bot.ts) the players that test it. The scaffold draws it. Stage it into
a new directory with

```sh
npm run scaffold:stage -- /tmp/paint-tag demos/paint-tag/game.ts
```

Open `/tmp/paint-tag/index.html` and press Start, or add `?autoplay` to watch a bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A beaten dot changes sides | It drops a dot of the other color on `defeat` |
| Whoever is outnumbered on the spot loses | Every touch is a separate `chance` to lose a coat |
| Dots find their way around the walls | `seek` with `route` |
| New dots keep coming | Pots have an `emitter`, until they are broken |
| The flag calls your side in and mends it | A status with the tag `flag`, which coral dots `seek` first |
| A thick coat lasts a while | The `coat` command makes a dot `become` a kind with a `lifetime` |

## Does leading matter?

`npm run trials -- paint-tag 40` plays 40 battles with each bot:

```text
idle         won 6, lost 34, stuck 0
brawler      won 6, lost 34, stuck 0
spender      won 22, lost 18, stuck 0
captain      won 28, lost 12, stuck 0
```

The brawler runs at the nearest dot and never uses a spark. The spender uses every
spark at once on the first dot it has. The captain keeps its side together and
spends where the fighting is.
