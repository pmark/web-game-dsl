# Huddle

Puffs on a frozen pond keep warm by huddling. Shovel two of one color together and
they become a bigger one. The bigger the huddle, the more it warms the pond, draws in
whoever is near and thaws ice, so one huddle can set off the next. Puffs that are left
alone shiver and then freeze, and eight blocks of ice lose the level. There are a hundred levels.

It shows [mounts and turning](../../src/gamespec/README.md#23-mounts-and-turning-shovels-plows-and-bats),
things that glide, merging, seeded chance and levels made by recipe. [`spec.ts`](spec.ts)
holds the rules, [`ponds.ts`](ponds.ts) the levels, [`judge.ts`](judge.ts) says how hard each is,
[`game.ts`](game.ts) the pictures and sounds, and [`bot.ts`](bot.ts) the test players.
Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/huddle demos/huddle/game.ts
```

## What comes from what

| In the game | The rule |
| --- | --- |
| The shovel has a flat side in front and a round back | It carries seven circles, each with a `mount` |
| It backs away before it turns round, so you can let go of a pile | `turns` with `backs` |
| Shoved puffs glide on, and knock others along | A `bounce` beside each `push`, and a low `friction` |
| Two of one color become the next size | A contact between a tag and itself spawns the next and removes both |
| They shiver before they freeze | A `lifetime` that drops the same puff, but `cold`, and then `ice` |
| A huddle draws others in, warms and thaws | It spawns a wide circle that lasts one tick, with a `launch` that `adds` a negative speed |
| A hole chills, a campfire warms and melts, an imp runs after warm puffs | `proximity` rules that make one kind `become` another |
| Boulders and penguins shove everyone | One tag, `firm`, that pushes. The penguin has a `patrol` |
| Gusts of wind | An unseen box as large as the pond with a `launch` that has a `way` |
| Points grow with a chain | Each huddle leaves an unseen `beat` for 1.5 seconds, which counts in `chain`. Points are `times` that |

No rule describes a chain. A big huddle draws neighbors together, and if two of them
match, they huddle too. A block of ice that you shovel into a crowd scatters it, and
swinging the flat side hits like a bat.

## A hundred levels

A line of `RECIPES` in `ponds.ts` is a level, such as `Hot Rocks: fire rock rock ice`.
Every ten levels something new comes along, first by itself and then together with what
is known. `draft` lays the things out by luck, with a pace that fits the level.

`judge` then has a player that sees everything 0.45 seconds late, and whose thumb strays,
try the pond six times. A pond is worth 1 if it never got into trouble, about 0.5 if it only just
won and less if it lost. Later on, a pond also counts as faulty when shoving
whatever is nearest wins it as often as looking for a match does. [`createLevelMaker`](../../docs/gamespec-reference.md#createlevelmaker)
draws up to 10 ponds that can be won and keeps the one nearest to what the level should be.
That goes from about 0.95 at the start down to 0.33, with a breather after every tenth level.

Judging is too slow for a phone, so `picks.ts` holds which draft each level uses. After any change to
the rules, the player or a recipe, choose again, which takes a few minutes:

```sh
npm run pick:levels -- demos/huddle/ponds.ts
```

It prints how easy each level is. `?level=37` in the page's address starts there.

## Does matching pay?

Bots with a person's slow hands, four runs of each level with luck that wasn't used to choose the levels:

| Levels | Looks for a match | Shoves whatever is nearest |
| --- | --- | --- |
| 1 to 20 | 94% won | 94% won |
| 21 to 60 | 77% | 65% |
| 61 to 100 | 57% | 45% |

So it helps, but not by much: a lively shovel gets far here. Someone who waits never wins.
