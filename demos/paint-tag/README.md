# Paint Tag

A game of tag. The teal ones chase you, so a crowd gathers behind you. Lead it to
a paint can, step on the can, and everyone inside its ring turns coral.

[`spec.ts`](spec.ts) holds the rules and the ten levels, drawn as text.
[`game.ts`](game.ts) has the pictures, sounds and live count, and
[`bot.ts`](bot.ts) the players that test it. The scaffold draws it. Stage it into
a new directory with

```sh
npm run scaffold:stage -- /tmp/paint-tag demos/paint-tag/game.ts
```

Open `/tmp/paint-tag/index.html` and press Play, or add `?autoplay` to watch a bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A crowd gathers behind you | Each teal dot `seek`s whoever is nearest, with `route` around the walls |
| You see whom a can will catch | A can `carries` a ring as wide as its splash, which marks each teal dot in it |
| One can sets off the next | A `splash` that touches a can bursts it, as you do |
| Coral dots are decoys, and can be lost again | A teal dot that touches one makes it `become` teal |
| A touch costs one heart, however long it lasts | It takes an unseen `skin`, and you can't be hurt until it is back, after `return` ticks |

## Does waiting for a crowd matter?

`npm run trials -- paint-tag 40` plays the ten levels four times, the last three
times with other luck:

```text
idle         won 0, lost 40, stuck 0
runner       won 1, lost 39, stuck 0
wanderer     won 1, lost 39, stuck 0
hasty        won 9, lost 31, stuck 0
leader       won 32, lost 8, stuck 0
slow         won 22, lost 18, stuck 0
```

`hasty` runs to the nearest can at once. `leader` waits beside a can until most of
the chasers are in its ring. `slow` is the leader, seeing everything 0.4 seconds late.

## After a win

`next` in `game.ts` offers the next of ten levels. Each asks for one more and sends
gangs a little sooner. Walls come in level 3, and fast blue ones in level 5. The luck
of each level was chosen so that `slow` can win it too.
