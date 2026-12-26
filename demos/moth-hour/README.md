# Moth Hour

Gather all the pollen in a hedge maze at night, inspired by the arcade games Pac-Man
(1980) and Ms. Pac-Man (1982).

- Slide the way you want to go. The moth takes the next opening that way, and turns
  back at once.
- Four spiders hunt you by the rules of the ghosts in Ms. Pac-Man (see below).
- Touch a lamp to light it for nine seconds. Spiders are helpless in its glow, but
  only there. So the light is a place to lead them to, and not a power that you take
  with you.
- Each spider that you catch by one lamp is worth more than the last. It goes home,
  and wakes up in its web.
- There are three mazes, each also upside down.

[`spec.ts`](spec.ts) holds the rules, [`game.ts`](game.ts) the looks and sounds,
and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/moth-hour demos/moth-hour/game.ts
```

Open `/tmp/moth-hour/index.html` and press Start. Add `?autoplay` to watch the bot.

## How the spiders think

They follow the ghosts of Ms. Pac-Man, as worked out in the open source
[arcade remake by Shaun Williams](https://github.com/masonicgit/pacman). A spider
picks its way one cell early: the open one that ends nearest to its target as the
crow flies, and never back the way it came. When two are as good, up goes before left, down and right.

| Spider | Its target |
| --- | --- |
| Red | The moth |
| Pink | 4 tiles ahead of the moth |
| Teal | The other side of the spot 2 tiles ahead of the moth, seen from the red one |
| Purple | The moth from 8 tiles away or more, and closer than that its own corner |

- When the moth flies up, "ahead" is also as far to the left. That is a slip in the
  arcade machine that players know, so it is kept.
- For the first 7 seconds (5 from level 5) red and pink draw a random corner at every
  cell, and the other two go to their own. Then all turn back and hunt. 20 seconds
  later they turn back once more, and never leave the hunt again.
- In lamplight a spider turns back, and then takes random turns at 65% of its speed.
- The third and fourth come out after some pollen, or when the moth finds none for
  4 seconds (3 from level 5).
- When little pollen is left, the red one speeds up twice.

What differs from the arcade:

- This maze is about half as many cells wide as that one is tiles, and takes as long
  to cross. So distances are half as many cells, and times are the same.
- Spiders start at 56% of the moth's speed and reach the arcade's 95% in level 8.
- Light only works inside a lamp's glow. An eaten spider takes the shortest way home.
- After a bite the game goes on, and the spider wanders off for a while.

## What comes from what

| In the game | The rule |
| --- | --- |
| The maze | A drawing for `readMap` |
| The hedges you see | `scene` draws them from the level's `spawns`, all at once |
| Taking the next turn | `lanes` in the `pilot` |
| Spiders that keep to the lanes | `prowl` |
| Four ways to hunt | `ahead`, `mirror` and `beyond` in that rule |
| Corners first, then the hunt | An unseen `box` over the whole garden with a `lifetime` gives a status with its own `prowl` to `corners` |
| Turning back together | A timer applies a status that `reverses` |
| Harmless in the light | A `glow` around the lamp that applies a status with a tag, and a `prowl` that has no target |
| Eaten, not biting | The rule for the tag `dazzled` comes first and removes the spider, so the bite never happens |
| Going home | It `drops` a husk that seeks the web, and there `become`s a spider again |
| Backing off after a bite | A status on the spider, so the two safe seconds do end |
