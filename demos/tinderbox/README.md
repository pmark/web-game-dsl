# Tinderbox

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/tinderbox/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/tinderbox.md).

**A case study in powers that combine.** No rule names two powers, or a power and an enemy. They only
share tags such as `hot` and `flammable`, so what they do together was never written down.

One room for trying the rules that combine: tags, statuses, triggers, chain
limits, links and power-ups. Pick any of seven powers, then defeat 45 enemies in 90 seconds.

```sh
npm ci
npx vite --open /demos/tinderbox/              # play it
node demos/tinderbox/build.mjs <new-directory> # one self-contained file
```

Slide your thumb anywhere on the screen, or use the arrow keys or WASD. You shoot by yourself. Add
`?autoplay` to the address to watch the bot from [`bot.ts`](bot.ts).

## What to look for

The page lists twelve combinations and ticks each one off when it happens. No
rule mentions any of them. For example, beetles have no `flammable` tag, so fire
can't hurt them. Oil makes whatever touches it `oily`, and `oily` grants
`flammable`. With Oil shots and Ember shots together, beetles burn.

One contact rule starts every fire: `hot` lights `flammable`. The brazier, ember
shots, explosions, the fireball and anything already burning are all `hot`.

## Companion and equipment

The fox, the fireball and the iceballs use one feature: the hero `carries` them.
The fox follows and chases enemies that come near the hero. The balls circle
the hero. Each is an ordinary entity with its own tags, so the rules above apply
to it with no extra work: moths chase the fireball, and an oily fox can burn.
Enemies chase any `friend`, so the fox draws them away from you. If it's beaten,
it returns after eight seconds.

## Power-ups

A power-up appears every ten seconds. Each one applies a status that grants
abilities for a while, and whoever touches it first gets it, enemies included.

| Power-up | What it grants |
| --- | --- |
| Flame | Two fireballs circle any creature for 12 seconds |
| Snowflake | Two iceballs circle any creature for 12 seconds |
| Star | A second shooter for 12 seconds. You and the fox shoot bolts, and an enemy spits at you |
| Bell | Enemies nearby run away for four seconds |

These are the same balls as the Fireball and Iceballs powers, so a beetle with a
flame draws moths and lights the slimes beside it.

## What the bot measured

100 runs for each choice, each on a slightly different path. The bot avoids
enemies, oil and fire, but isn't told which powers it has. Its win rate shows how
powers affect each other, not how hard the room is for a person. Power-ups are left out
here, so each row shows only its own powers.

| Powers | Wins | Ticks per run with a beetle on fire |
| --- | --- | --- |
| None | 23% | 0 |
| Oil | 15% | 89 |
| Ember | 85% | 38 |
| Oil, Ember | 93% | 223 |
| Volatile | 41% | 0 |
| Ember, Volatile | 93% | 15 |
| Oil, Ember, Volatile | 32% | 139 |
| Ember, Frost | 53% | 33 |
| Fox | 60% | 0 |
| Fireball | 64% | 40 |
| Iceballs | 37% | 0 |
| Fox, Fireball | 78% | 26 |
| Fox, Iceballs | 83% | 0 |
| Oil, Fireball | 31% | 150 |
| Oil, Fox, Fireball | 54% | 124 |
| Oil, Ember, Fox | 99% | 224 |
| All seven | 26% | 132 |

Oil alone makes the bot worse, because it slips in its own puddles. With embers
it helps. Add explosions and the same trail becomes the biggest danger in the
room. Frost puts out the fires that embers start. A fireball beside your own oil
is just as risky, and a fox makes up for some of that.

With power-ups, the same bot heads for them but often loses the race:

| Powers | Wins without power-ups | Wins with them |
| --- | --- | --- |
| None | 23% | 48% |
| Ember | 85% | 78% |
| Fox | 60% | 86% |
| Oil, Fox, Fireball | 54% | 79% |
| Oil, Ember | 93% | 100% |

## Files

`game.ts` holds all the rules. Each entry in `powers` only adds its own data to
the room. `discoveries.ts` recognises combinations from snapshots, `main.ts`
draws and handles input, and `sprites.ts` paints the pictures. None of those
three changes the rules.

```sh
npx jest --runInBand demos/tinderbox
npm run check:fps
```
