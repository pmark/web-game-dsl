# Ducks in a Row

A small game about a growing line and a loud mother. Lost ducklings line up
behind her. Lead them to the pond, where each one in a row is worth 10 more than
the one before it. Foxes carry ducklings off to their dens. Quack, and they drop
what they stole and run. A level lasts a minute at most, and there are eight.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the pictures and
sounds, and [`bot.ts`](bot.ts) the players that test it. Stage it into a new
directory with

```sh
npm run scaffold:stage -- /tmp/ducks demos/ducks-in-a-row/game.ts
```

Open `/tmp/ducks/index.html` and press Play.

## What comes from what

| In the game | The rule |
| --- | --- |
| A duckling lines up behind you | `join`, then `become` a kind with a `follow` that has `trail` |
| A long row is worth much more | The pond adds 1 to `row`, then 10 `times` it. Two `states` follow whether anyone is in the row, and the first to join uses `set` to start a new row |
| She quacks again only after a breath | The command goes to her unseen `voice`, which it removes. She `carries` a new one after `BREATH` ticks |
| The row answers, one after another | Three unseen rings, each a `drop` of the last, reach farther down the row and `apply` the status `peeping` |
| Foxes run from quacks, peeps and the goose | One rule: what is `loud` scares what is `sly` |
| Lost ducklings run to a quack | What is `loud` also gives them a status with a `seek` |
| A stolen duckling can be saved | The fox gives way to a `thief` that seeks its den. Scared, it leaves a lost duckling behind |
| Bread calls every duckling | An unseen `smell` with a range as wide as the arena |
| A golden egg makes her a goose | A status that makes her fast and `carries` something `loud` |

No rule says that a long row protects itself. Every duckling in it is `loud` when
it answers, so a long row reaches farther than she does, and picks up more lost
ducklings on the way. It also takes longer to gather and has more for foxes to take.

A thief and a scared fox are each a new entity: `spawn` and then `remove`. With
`become`, which waits for the end of the tick, three peeps at once would each make
the same thief drop a duckling.

## Levels

Each level asks for 150 points more, and foxes come 10% sooner. Dens open in level 3
and level 5. The first level can be won without a quack, and the last one hardly ever:

```sh
npm run trials -- ducks-in-a-row   # goes through the levels in turn
```
