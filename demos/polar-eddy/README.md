# Polar Eddy

Clear a polar sea that goes on in every direction, inspired by the 1979 arcade
game Asteroids.

- Hold and slide to sail. The guns shoot by themselves, but only at what is
  ahead of the bow. Radar arcs pulse there while ice is in range but outside
  that cone, and fade once the guns can shoot. So you have to sail at the ice, and
  turn away in time.
- Ice splits in three when it breaks, twice.
- Whirlpools drag the ship, the shots and the ice around. What reaches the middle
  is crushed, so you can let them do the work, but keep out yourself.
- Some of the largest ice has a seal on it. Each one that you pick up in a level is
  worth 100 more than the last.
- Whalers keep coming for as long as there is ice. Their harpoons break ice too.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/polar-eddy demos/polar-eddy/game.ts
```

Open `/tmp/polar-eddy/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| A sea without edges | `loops` and `loopsY` in the spec's `arena` |
| Whirlpools | A wide unseen `pool` with two `launch` effects: one pulls, and one with `around` turns |
| Guns that only reach ahead | `within` in the emitter's `aim`, and `scanner` on the page |
| The wake | `wake` in the page's `exhaust` |
| Ice that splits | `drops` with a `velocity` each |
| Shots that curve | The same contact as for everything else, only stronger |
| Whalers that keep coming | An unseen `horizon` whose `emitter` has `place: 'edge'` |
| Things that point where they go | `heads` in their look |
| Closer when slow, farther when fast | `view` in a world with `loopsY` |
| Waves | A `ripples` layer |
| The turning rings of a whirlpool | A `ring` picture, which is much faster to draw than a large see-through one |
