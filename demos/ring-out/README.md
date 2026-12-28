# Ring Out

You are the red penguin on a round sheet of ice. Bump every purple rival into the
sea, and stay on the ice yourself. There are ten levels and three lives in each.

[`spec.ts`](spec.ts) holds the rules and levels, [`rival.ts`](rival.ts) how the rivals
think, [`game.ts`](game.ts) the pictures and sounds, and [`bot.ts`](bot.ts) the test
players. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/ring-out demos/ring-out/game.ts
```

Open `/tmp/ring-out/index.html` and press Play.

## What comes from what

Nobody has health, and no rule is about clusters or combos. Most of the game follows
from a few rules that everybody shares, the player and the rivals alike:

| In the game | The rule |
| --- | --- |
| Whatever you bump glides on | `friction`, and no movement rules |
| A shove goes through a whole bunch | `push` and `bounce` on both sides, each with a `share` |
| Seals fly off while you skate on | A larger `share` for the seal than for the skater |
| A bump has some pop | A small `launch` with `adds`, only above a `speed` |
| Only what you set off scores | A `marked` status that goes from one to the next as they touch, and `beaten` for a rival |
| Several at once score more | Each one that falls in raises `chain`, and an unseen `beat` lowers it later |
| Eating makes you grow | A seal or rival that falls in drops a fish. Each `grown` status has a `size` and a tag that lets the next one in |
| Big ones shove harder | One `launch` for each of those tags |
| No round goes on for ever | Scheduled cracks turn into open water, from the edge inward |

A gold coin holds a power-up: a star makes you a giant, a horn blows everyone away,
and two snowballs circle you. The rivals can take fish and coins too.

## How the rivals think

The page can give a game a `mind`, which sees every snapshot and gives orders. This
one gives each rival the same order that the player's stick gives, so they skate by the
same rules. Every few ticks a rival imagines skating each of 16 ways, or not at all, with everybody
else sliding on and bumping into each other, and takes the way that ends best.

- They are told what is good, such as you in the water, a fish or a place behind you,
  and what is bad, such as the edge, cracks and holes. No rule says how to get there or
  when to send a seal at you. That comes from looking.
- Before a charge they stop and glare, with a red `!`. That is the moment to move away.
- `WITS` says how far ahead each kind looks, how often, and how fast it skates. The
  masked one also expects you to come straight at it, so go around.

## Tuning

`npm run trials -- ring-out 40` plays levels 6 to 10 in turn. The one that looks ahead
should win far more often than the one that rushes at the nearest rival. The levels
before that teach, and a careless player wins most of them on purpose. The strength
of the player's own shove is `strength` in `spec.ts`, which goes down a little with each level.
