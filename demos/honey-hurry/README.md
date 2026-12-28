# Honey Hurry

Fly a bee through the flowers and carry the pollen home. A big load is worth far more
than two small ones, but rain washes it off, so watch the sky: one more flower, or
home now? There are ten days, and each is two seconds shorter than the last.

A new game folder starts from this one, and [`llms.txt`](../../llms.txt) has an agent
turn its bee into a swarm.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks, sounds and
levels, and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/honey-hurry demos/honey-hurry/game.ts
```

Open `/tmp/honey-hurry/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Each flower is worth two more than the last | `add` with `times` on the flowers carried so far |
| Rain washes off the load | A timer that sets the load to 0 |
| Clouds, a dark sky and first drops before it | A counter that runs down, `fades` in `game.ts`, and spawns with a `tick` |
| Flowers grow anywhere | An unseen `meadow` whose `emitter` has the `place` `anywhere` |
| Ten days, each a little shorter | `next` in `game.ts` |

## Does thinking matter?

`npm run trials -- honey-hurry 40` plays the first day 40 times with each bot. One
flower at a time, or three, never wins. Loads of five win 25 times. The keeper, which
fills up to seven and goes home when the sky darkens, wins 38.
