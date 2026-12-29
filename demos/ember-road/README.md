# Ember Road

A one-map tower defense. Ten waves walk a winding road to the gate. You build on
eight pads and start each wave when you're ready.

```sh
npm ci
npx vite --open /demos/ember-road/              # play it
node demos/ember-road/build.mjs <new-directory> # one self-contained file
```

Tap a pad, then a tower. Tap a tower to upgrade it, sell it or swap it with
another. On a keyboard, left and right choose a pad, 1 to 4 build, U upgrades,
S sells and N starts the wave. W starts a swap, left and right then choose the
other tower, and Enter trades them.
Add `?autoplay` to the address to watch the bot.

## Towers that help each other

Fire, oil and cold come from [Tinderbox](../tinderbox/README.md). No rule names
two towers, or a tower and an enemy. These follow from shared tags:

- Beetles don't burn, and their shells blunt arrows. Oil grants `flammable` and
  `soft`, so an Oiler makes both Torches and Archers work on them.
- A Torch lights the Oiler's puddles, and the fire spreads along the road.
- Moths fly to a fire nearby, so burning oil holds them up.
- Frost slows the strongest enemy, but puts out its fire.
- The king's own coals light the slimes and oil around him.

## Three upgrades each

The first makes a tower faster and gives it more reach. The other two change
what its shots do. A gold rim and a stud for each upgrade show how far it is.

| Tower | First | Second | Third |
| --- | --- | --- | --- |
| Archer | Quick hands | Piercing: arrows fly on through a crowd | Fire arrows: they light oil, slimes and moths |
| Oiler | Quick pour | Wide puddles | Thick oil: puddles last and burn far longer |
| Torch | Quick flame | Fire burst: lights a whole group | Embers: they stay on the road, scorch, and draw moths |
| Frost | Quick chill | Cold burst: slows a whole group | Brittle: cold cracks shells, so arrows bite |

A game pays enough gold for about three towers with everything, or for all eight
with a little, so you choose. The new shots only bring tags and kinds that the
rules already know. Fire arrows and embers are `hot`, and brittle cold is `soft`
as oil is, so they mix with the rest without a rule for any pair.

## Swapping

Two towers can trade places at any time, for free. They keep their upgrades and
the wait for their next shot. Simple bots measured whether that breaks the game:

- The same eight towers, shuffled over the pads 24 times against enemies with
  double health, cost 12 lives in most orders and 26 in the worst. Where a tower
  stands matters.
- A bot that swaps strong towers to wherever enemies are never did much better
  than one that stands still, and often did worse.
- Walking one tower with all its upgrades along beside the king did 30% more
  harm to him. With the upgrades spread over a few towers it did none.

## How it is made

| Piece | Where |
| --- | --- |
| The road | `paths`, and a `path` movement rule |
| Halves of a slime walk on from where it was | Drops go on along their parent's path |
| Archers aim at whoever is closest to the gate | `select: 'furthest-along'` |
| Build, upgrade and sell | `commands` with a `cost` and `become` |
| Swap | A command `with` a second tower, and the `swap` effect |
| Arrows that fly on | A `proximity` rule, which hurts each enemy once |
| Bursts | A shot drops a wide kind that lives for one tick of touching |
| Waves | Spawns with a `state`, and a `count` condition for the end |
| The start button | A command that adds to a counter, which a transition reads |

## What the bot measured

The bot builds towers in the listed order over and over, upgrades each once and
then one tower at a time, and starts every wave as soon as it can't afford more.
It never adapts, sells or swaps.

| Towers | Result |
| --- | --- |
| Archers | Lose at the king, wave 10 |
| Oilers | Lose in wave 3 |
| Torches | Lose in wave 9 |
| Frost | Lose in wave 2 |
| Archers, Torches | Lose in wave 9 |
| Oilers, Torches | Win with all 12 lives |
| Archers, Oilers | Win with all 12 lives |
| Archers, Frost | Win with 11 lives |
| Archers, Frost, Torches | Win with 4 lives |
| Oilers, Archers, Frost | Win with 2 lives |
| Oilers, Torches, Archers | Win with all 12 lives |

A game takes the bot five to ten minutes.

```sh
npx jest --runInBand demos/ember-road
npm run check:fps
```
