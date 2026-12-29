# Chain Reaction

You get one match. A tap lights a fire, and whatever drifts into a fire goes off
with a fire of its own. Wait for a crowd, then tap before the fuse runs out, and set
off as many as the level asks for. Nothing in the rules says how long a chain gets.

There are a hundred levels. Every ten of them bring something new, first nearly by
itself and then mixed with what you know:

| Levels | New | What it does |
| --- | --- | --- |
| 1 | Red keg, orange powder keg, slime | Kegs light a fire, small ones a small fire. A slime splits into two that can go off too |
| 11 | Blue sparkler | Throws six sparks, and each can set off one thing far away |
| 21 | Rocket | Flies up and bursts there. Near the top it bounces back down first |
| 31 | Tar keg | Burns low for a long time |
| 41 | Golden keg, rock | Only the gold counts where there is any. Everything bounces off a rock |
| 51 | Purple magnet | Pulls everything near it toward its fire |
| 61 | Duck | Scorch it and the level is lost |
| 71 | Rain cloud | Nothing under it can be lit |
| 81 | Whirlpool, bomb | One stirs what floats near it. The other has the biggest fire |
| 91 | Diving keg | No fire reaches it while it is under water |

Some levels lie still, race, drift in lanes, meet in the middle or fly apart, and some
give you two matches.

The first level teaches this without words, for a child who can't read yet. A
hand points at a curl of kegs that lie still, and a tap in most places sets
them all off one after another. The match goes to the tap and burns up. A
tap after that gets only smoke, and changes nothing.

Each thing in a chain scores 10 more than the one before it, and a second match
carries on from where the first stopped. A level is won
when the chain burns out, so a long chain keeps paying after the goal. A level
you lose starts again with the same layout, so you can learn it.

- [`spec.ts`](./spec.ts) has the rules, which make any level from a short list of things.
- [`levels.ts`](./levels.ts) has one line of text for each level, and lays it out by luck.
- [`picks.ts`](./picks.ts) says which layouts were chosen. A hurried player tries each one
  24 times, and the one that is as hard as its place in the list asks for stays. A patient
  player has to win it too.
- [`players.ts`](./players.ts) has those players, and [`bot.ts`](./bot.ts) lends them to
  `npm run trials` and `npm run check:game`.
- [`art.ts`](./art.ts) has the pictures and sounds, all written as data, so the
  game has no asset files and no licenses to track.

After changing a rule, a player or a line of the list, choose the layouts again, which
takes about a minute:

```sh
npm run pick:levels -- demos/chain-reaction/levels.ts
```

Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/chain-reaction demos/chain-reaction/game.ts
```

The older game of the same name, with a hero who shoots and collects gems, is
still `chainReactionExample` in
[`examples.ts`](../../src/gamespec/examples.ts), because the guides use it.
