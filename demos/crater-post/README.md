# Crater Post

Drive the mail across a small moon, inspired by the 1982 arcade game Moon Patrol.

- Tap, or press the space bar, to jump. The buggy drives and shoots by itself.
- The hills change your speed: faster down, slower up. So jump later on a climb and
  sooner on the way down.
- Clear craters and boulders, or shoot the boulders before you get there.
- From level 2, drones throw bombs. A bomb that lands leaves a new crater, and your
  shots can burst it on the way down.
- From level 3, little moons pull the buggy up for a longer jump, and bend the bombs.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/crater-post demos/crater-post/game.ts
```

Open `/tmp/crater-post/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Driving over hills | `seek` the post office with `axis: 'x'`, while `gravity` holds the buggy down |
| Jumping | A tap applies the status `eager` for 6 ticks. The ground launches whatever is `eager`, so a tap just before landing counts too |
| Two guns | The buggy's `emitter` fires ahead, and an unseen `mast` that it carries fires up. Both have a fixed `velocity`, and `near` keeps them quiet until there is something to hit |
| New craters | A bomb that touches the ground is removed and `spawn`s a `dent`, which drops a `pit` a little deeper |
| Longer jumps | A moonlet carries a wide unseen `well`, which pulls with a negative `launch` |
| Smooth hills | `smooth` around `hills` |
| Faster downhill, slower uphill | `rolls` in that `seek` |
| Wheels that follow the slope | `tilts` in the buggy's look |
| Craters and boulders that lie on the slope | `lies` in their looks |
