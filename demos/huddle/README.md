# Huddle

A small merging game. Sweets turn up at random. Shove two of one color together
and they become the next size. Make the big gold one within 90 seconds.

It shows `push` and seeded chance working together. [`game.ts`](game.ts) holds
the rules, title and colors, and the scaffold draws it. Stage it into a new
directory with

```sh
npm run scaffold:stage -- /tmp/huddle demos/huddle/game.ts
```

Open `/tmp/huddle/index.html` and press Start. Each time the page loads you get
a new run. Start over plays the same one again.

## What comes from what

| In the game | The rule |
| --- | --- |
| Sweets turn up here and there, some more often | Emitters with a `chance` and `place: 'anywhere'` |
| Two of one color merge | A contact between a kind and itself spawns the next and removes both |
| Shoving one sweet moves the ones behind it | Everything solid pushes, half each |
| Sweets left too long turn to stone and get in the way | A `lifetime` with a drop on `expire` |
| A big merge breaks stones and pulls sweets in | It spawns a `gulp`, a wide circle with a negative push |

No rule describes a combo. A big merge pulls neighbors together, and if two of
them match, they merge too.
