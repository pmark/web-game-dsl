# Ember Road

A one-map tower defense. Ten waves walk a winding road to the gate. You build on
eight pads and start each wave when you're ready.

```sh
npm ci
npx vite --open /demos/ember-road/              # play it
node demos/ember-road/build.mjs <new-directory> # one self-contained file
```

Tap a pad, then a tower. Tap a tower to upgrade or sell it. On a keyboard, left
and right choose a pad, 1 to 4 build, U upgrades, S sells and N starts the wave.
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

## How it is made

| Piece | Where |
| --- | --- |
| The road | `paths`, and a `path` movement rule |
| Halves of a slime walk on from where it was | Drops go on along their parent's path |
| Archers aim at whoever is closest to the gate | `select: 'furthest-along'` |
| Build, upgrade and sell | `commands` with a `cost` and `become` |
| Waves | Spawns with a `state`, and a `count` condition for the end |
| The start button | A command that adds to a counter, which a transition reads |

## What the bot measured

The bot builds towers in the listed order over and over, upgrades them, and
starts every wave as soon as it can't afford more. It never adapts or sells.

| Towers | Result |
| --- | --- |
| Archers | Lose at the king, wave 10 |
| Oilers | Lose in wave 3 |
| Torches | Lose in wave 9 |
| Frost | Lose in wave 2 |
| Archers, Torches | Lose in wave 9 |
| Oilers, Torches | Lose at the king |
| Archers, Oilers | Win with 11 of 12 lives |
| Archers, Frost | Win with 3 lives |
| Oilers, Torches, Archers | Win with all 12 lives |

A game takes the bot five to eight minutes.

```sh
npx jest --runInBand demos/ember-road
npm run check:fps
```
