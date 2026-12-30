# Honey Hurry

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/honey-hurry/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/honey-hurry.md).

**A case study in how little a whole game takes.** The rules are one file,
[`spec.ts`](spec.ts), and everything below comes from them.

Steer a swarm that grows. Every flower turns out another bee, and they all share one
load. Only the queen can bring it home. A big load is worth far more than two small ones, but rain washes it off, so
watch the sky: one more flower, or home now? Each of the five levels asks for more honey.

- **The hive** is shut until the queen comes near. When workers reach it without her, her
  crown sparkles.
- **A bell** rings as soon as the load is enough to finish the level, and the hive sends
  out rings until it is home. Rain can still take it.
- **Stones and logs** part the swarm, and it closes up again behind them.
- **Golden flowers** count as four. They grow only in tight gaps between brambles,
  which a big swarm has to squeeze through.
- **Royal jelly** makes every bee fast for six seconds.
- **Brambles** are harmless to a slow bee, and daze a fast one for three seconds. So
  jelly makes the way to the gold risky.

A new game folder starts from this one, and [`llms.txt`](../../llms.txt) has an agent
make flowers bloom where its rain lands.

[`game.ts`](game.ts) has the looks and sounds, and [`player.ts`](player.ts) and
[`bot.ts`](bot.ts) the players that test it.
The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/honey-hurry demos/honey-hurry/game.ts
```

Open `/tmp/honey-hurry/index.html`. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A swarm that flies as one | The `bee` and every `worker` have `pointer` movement, and a `push` keeps them apart |
| The queen has room around her | She `carries` an unseen `court`, which pushes workers away |
| Workers hover about without upstaging her | `sways` and a little `recedes` in their look, and a `glow` in hers |
| A buzz when she turns, higher for a sharp turn and deeper for a big swarm | A sound cue with `on: 'turn'`, a `crowd` and a `rest`, and tones that `flutter` and `swell` |
| The hive opens for her | A `proximity` rule that turns it into another kind and back |
| It flows around things | A `push` from anything with the tag `solid` |
| Each flower is worth two more than the last | `add` with `times` on the flowers carried so far |
| A bell when the load is enough | A counter of honey and load together, and a `transition` when it reaches the goal |
| Rain washes off the load | A timer that sets the load to 0 |
| Clouds, a dark sky, first drops and a last roll of thunder before it | A counter that runs down, `fades` in `game.ts`, and spawns with a `tick` |
| Jelly reaches every bee, also a new one | An unseen circle as wide as the meadow, which applies `fast` while it lasts |
| Only a rush is dangerous | `speed: { above }` on the contact with a bramble |
| Dazed bees come back | `become` a kind whose `lifetime` ends in a `drop` of the old one |
| Each level asks for more honey | `next` in `game.ts`, and a `goal` counter that the page shows |

## Does watching the sky matter?

`npm run trials -- honey-hurry 20` plays each of the five levels four times with each bot:

```text
idle         won 0, lost 20
one          won 0, lost 20
three        won 0, lost 20
six          won 3, lost 17
ten          won 11, lost 9
greedy       won 5, lost 15
keeper       won 20, lost 0
slow         won 16, lost 4
```

`one` to `ten` go home after that many flowers, and `greedy` after 30. The keeper gathers until the
sky darkens or the load is enough, and keeps away from gold in a rush. `slow` does the same with a person's
hands, almost half a second late. The first level is meant to be kind, so going home every ten flowers
wins it too. The later ones ask for more.
