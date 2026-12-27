# Ducks in a Row

A small game about a growing line. Lost ducklings line up behind their mother.
Lead them to the pond, where each one in a row is worth 10 more than the one
before it. Foxes snatch ducklings, and she can turn back and chase them off. Get
800 points within 90 seconds.

[`game.ts`](game.ts) holds the rules, title and pictures, and the scaffold draws
it. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/ducks demos/ducks-in-a-row/game.ts
```

Open `/tmp/ducks/index.html` and press Start. Each time the page loads you get a
new run. Start over plays the same one again.

## What comes from what

| In the game | The rule |
| --- | --- |
| A duckling lines up behind you | `join`, then `become` a kind with a `follow` that has `trail` |
| The row closes up when a fox takes one | `trail` follows whoever is ahead now |
| A long row is worth much more | The pond adds 1 to `row`, then 10 `times` it. Meeting a lost duckling uses `set` to start a new row |
| Foxes go for the nearest duckling | They `seek` it, and `flee` from the mother when she is close |
| Chasing off a fox takes time | She is faster, but the row gets no longer meanwhile |

No rule weighs greed against safety. A long row pays more, takes longer to
gather, and trails farther behind the only one who can guard it.
