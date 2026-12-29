# Honey Hurry

Steer a swarm that grows. Every flower turns out another bee, and they all share one
load. Only the queen can bring it home. A big load is worth far more than two small ones, but rain washes it off, so
watch the sky: one more flower, or home now? Each of the hundred levels asks for more
honey, and every ten bring something new.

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

[`spec.ts`](spec.ts) holds the rules of the first level, which are the whole game in
small. [`game.ts`](game.ts) has the looks and sounds, and [`player.ts`](player.ts) and
[`bot.ts`](bot.ts) the players that test it. Start with these. The rest is for [the hundred levels](#a-hundred-levels).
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

## A hundred levels

| From level | Comes | Made of |
| --- | --- | --- |
| 11 | **Toadstools** keep a load dry when the queen waits under one | A status while she touches it, and a timer that gives back what the rain took |
| 21 | **Webs** hold bees back, and a rush tears them for a golden flower | Two contacts, one for each `speed` |
| 31 | **Wind** carries bees and flowers, after a breeze that shows which way | An unseen box as wide as the meadow, whose `push` has a `way` |
| 41 | **Hedgehogs** are brambles that walk | A kind with the bramble's tags and a `patrol` |
| 51 | **Big buds** open into golden flowers, sooner for a big swarm | `health` that every worker nearby takes a little of |
| 61 | **Bears** hug the hive and keep it shut until enough workers sting them | `seek`, and a hive that turns into a kind without the tag `home` |
| 71 | **The hive** hangs from a balloon and drifts | A velocity, and an `edge` that bounces |
| 81 | **Wasps** chase the queen and daze her, unless workers meet them first | `seek`, and the daze that brambles have |

The last ten mix all of it. Each thing is a few rules in [`later.ts`](later.ts), added to
the first level's, and drawn in [`laterArt.ts`](laterArt.ts).

[`meadows.ts`](meadows.ts) has a line for each level with its name and what is in it, and
lays it out by luck. In [`judge.ts`](judge.ts) the keeper plays a layout six times with a
person's slow and shaky hands, and [`picks.ts`](picks.ts) keeps the layout that was as hard as
its place asks for. After any change to the rules, the bot or the lines, choose again. It takes
some 10 minutes on four processors:

```sh
npm run pick:levels -- demos/honey-hurry/meadows.ts
```

Add `?level=61` to the page's address to start at a level.

`npm run trials -- honey-hurry 20` plays level 1 and then levels all over the hundred with each
bot. The keeper gathers until the sky darkens or the load is enough, and keeps away from gold in
a rush. In the first levels a habit such as ten flowers a trip wins too. From about level 20 on it
hardly ever does.

## A hundred levels

| From level | Comes | Made of |
| --- | --- | --- |
| 11 | **Toadstools** keep a load dry when the queen waits under one | A status while she touches it, and a timer that gives back what the rain took |
| 21 | **Webs** hold bees back, and a rush tears them for a golden flower | Two contacts, one for each `speed` |
| 31 | **Wind** carries bees and flowers, after a breeze that shows which way | An unseen box as wide as the meadow, whose `push` has a `way` |
| 41 | **Hedgehogs** are brambles that walk | A kind with the bramble's tags and a `patrol` |
| 51 | **Big buds** open into golden flowers, sooner for a big swarm | `health` that every worker nearby takes a little of |
| 61 | **Bears** hug the hive and keep it shut until enough workers sting them | `seek`, and a hive that turns into a kind without the tag `home` |
| 71 | **The hive** hangs from a balloon and drifts | A velocity, and an `edge` that bounces |
| 81 | **Wasps** chase the queen and daze her, unless workers meet them first | `seek`, and the daze that brambles have |

The last ten mix all of it. Each thing is a few rules in [`later.ts`](later.ts), added to
the first level's, and drawn in [`laterArt.ts`](laterArt.ts).

[`meadows.ts`](meadows.ts) has a line for each level with its name and what is in it, and
lays it out by luck. In [`judge.ts`](judge.ts) the keeper plays a layout six times with a
person's slow and shaky hands, and [`picks.ts`](picks.ts) keeps the layout that was as hard as
its place asks for. After any change to the rules, the bot or the lines, choose again. It takes
some 10 minutes on four processors:

```sh
npm run pick:levels -- demos/honey-hurry/meadows.ts
```

Add `?level=61` to the page's address to start at a level.

`npm run trials -- honey-hurry 20` plays the first level with each bot. The keeper
gathers until the sky darkens or the load is enough, and keeps away from gold in a rush.
