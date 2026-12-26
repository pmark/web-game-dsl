# Brass Parade

Stop a wind-up tin band before it marches off the shelf, inspired by the 1978
arcade game Space Invaders.

- Slide to move the cork cannon. It only shoots when something is above it.
- The band marches in step, turns at the edge, comes a row lower, and is faster the
  fewer are left.
- A toy that you hit flies up into the row above, and can knock others loose. Catch
  it on its way down for points.
- Drummers make the whole band quicker. Each one that falls slows it.
- Small notes can be shot down. A big one from a tuba goes through corks and blocks.
- A tin bird drops a key, which winds the cannon up to shoot three ways.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/brass-parade demos/brass-parade/game.ts
```

Open `/tmp/brass-parade/index.html` and press Start. Add `?autoplay` to watch the bot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Marching in step | `march` with `together` |
| Faster when few are left | `hurry` in that rule |
| Drummers that quicken the band | A `beat` around each one gives its neighbors a status with more `speed`, and a march goes at the middle speed of all in it |
| Only shooting at what is above | An unseen tall `box` slides with the cannon and marks what it touches `aimed`. The emitter waits for that with `near` |
| Toys that knock others loose | A `defeat` drops a loose toy with a `velocity` and `gravity`. A `proximity` rule damages each toy that it meets, once, by `chance` |
| Shooting three ways | A status that `carries` two unseen guns |
| One life for a hit | A status that carries a one-tick `knock` |
