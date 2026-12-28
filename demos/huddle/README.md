# Huddle

Puffs on a frozen pond keep warm by huddling. Shovel two of one color together and
they become a bigger one. The bigger the huddle, the more it warms the pond, draws in
whoever is near and thaws ice, so one huddle can set off the next. Puffs that are left
alone shiver and then freeze, and eight blocks of ice lose the level. There are ten levels.

It shows [mounts and turning](../../src/gamespec/README.md#23-mounts-and-turning-shovels-plows-and-bats),
things that glide, merging and seeded chance. [`spec.ts`](spec.ts) holds the rules,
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
| Points grow with a chain | Each huddle leaves an unseen `beat` for 1.5 seconds, which counts in `chain`. Points are `times` that |

No rule describes a chain. A big huddle draws neighbors together, and if two of them
match, they huddle too. A block of ice that you shovel into a crowd scatters it, and
swinging the flat side hits like a bat.

## Tuning

`numbers` in `spec.ts` has everything that changes with the level. `npm run trials -- huddle`
plays the levels in turn with each test player. One that matches colors should win
nearly always, and one that shoves whatever is nearest should lose some of the later levels.
