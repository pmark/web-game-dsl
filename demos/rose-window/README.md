# Rose Window

Clear the old glass out of a round window and let the morning in, inspired by the
1976 arcade game Breakout.

- Slide to move the lamp. The light leaves from where it lands on it, so the left
  side sends it left and the right side sends it right.
- The rose in the middle bends the light's path, and sends it off again on a touch.
- Red glass leaves a fire. What it touches may burn too, and light that flies
  through it sets fire to the next pane.
- Frozen glass spreads frost. The light goes straight on through frozen panes.
- Fire and frost together make steam, which takes everything near it.
- Pale gold glass has a second light in it. Green glass drops a lens that makes the
  lamp wide.
- Burning panes can drop cinders, which make the lamp small and slow. Stay clear.
- Every pane before the next touch of the lamp is worth more than the last.
- From the third window on, a stone slides across under the glass.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/rose-window demos/rose-window/game.ts
```

Open `/tmp/rose-window/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Panes and the stone | Kinds with a `box` |
| Bouncing off a pane | `bounce` on the light, then `remove` on the pane |
| A lamp that aims | A round kind that slides with `pointer` and an `axis`, and `launch`es the light straight away from its middle |
| Light that bends | A wide unseen circle that `launch`es with `adds` and a negative `speed` |
| Light that comes back down | A little `gravity` |
| Fire that spreads | A `fire` turns glass into `burning` glass by `chance`, which leaves another fire when it expires |
| Straight on through frozen glass | A status with a tag. Its rule comes first and removes the pane without a `bounce` |
| Another light for a life | Two states that take turns. Each one's `spawns` bring a `knock` and a light |
| No long wait for the last pane | After 80 seconds, a timer lets panes come loose, and you can catch them |
