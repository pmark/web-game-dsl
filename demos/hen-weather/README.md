# Hen Weather

A catching game with levels, inspired by the 1981 game Kaboom!. Slide the nest
under the eggs. Each catch in a row is worth one more than the last, and a broken
egg costs a life and the row.

Icy eggs chill the nest, so you have to let them fall. Unless something is warm:
a hot egg thaws the icy ones it passes, and a nest that caught one stays warm for
four seconds. What thaws turns to gold, worth five times as much.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/hen-weather demos/hen-weather/game.ts
```

Open `/tmp/hen-weather/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Hens change their minds | A timer gives each one `dash` or `rest`, by `chance` |
| Hens lay three kinds of egg | Each kind has its own `emitter`: one on the hen, two on statuses it carries |
| A row pays more and more | Add 1 to `row`, then 1 `times` it to `score` |
| Warm things thaw icy eggs | Hot eggs and the `warm` status share the tag `heat`, and one `proximity` rule names it |
| Levels get faster | `levels` makes each one's rules from its number, and carries `score`, `lives` and `row` |

One rule covers both a hot egg in the air and a warm nest. Nothing in it says
where the warmth comes from, so a new warm thing needs only the tag.
