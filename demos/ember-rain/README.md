# Ember Rain

A town to protect, inspired by the 1980 arcade game Missile Command. Tap where a
falling ember is about to be. A rocket leaves the launcher and bursts when it gets there, so the farther away, the earlier you have to tap. The
game ends when the last house falls, and every third level rebuilds one.

- A popped ember leaves a flame, which can pop the next.
- A popped ice shard leaves a cloud of frost that waits for more.
- Fire that meets frost turns to steam, which clears a wide patch of sky.
- Lanterns drift past with power-ups. Any blast collects one, so the end of a
  chain can too.

| Lantern | What it brings |
| --- | --- |
| Violet, with a plus | 6 more rockets |
| Blue, with a snowflake | For 10 seconds, every rocket leaves frost where it bursts |
| Peach, with a parasol | A parasol over each house, which takes one hit |

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/ember-rain demos/ember-rain/game.ts
```

Open `/tmp/ember-rain/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A tap shoots there | `tap` in the definition gives a command to `finger`, an unseen thing that follows the pointer |
| One rocket for each tap | The tap leaves a cross, where the rocket bursts, and for two ticks an unseen `mark` that the launcher's `emitter` aims at |
| Bursts swell and shrink | `bloom` makes a chain of kinds, each of which drops the next as it expires |
| One pop sets off the next | Bursts, flames, frost and steam all have the tag `blast`, and one contact rule names it |
| Fire and frost make steam | One contact between the tags `fire` and `ice` |
| A power-up reaches things far away | A lantern drops unseen `news` that lasts two ticks, and a wide `proximity` rule gives the launcher or every house a status |
| Frost rockets | The status `icy` carries an unseen `cold`, and a rocket near it becomes an `icicle` |
| Parasols | The status `shaded` `carries` one over each house |
| A lost house stays lost | Each house has a counter that `levels` carries |

`bloom` works for anything that grows, such as a shockwave or a bubble.
