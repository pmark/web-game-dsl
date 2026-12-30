# Kitchen Sink

**[Build it step by step](https://pmark.github.io/web-game-dsl/learn/kitchen-sink/)**, with every step to play. The same as [text for agents](https://pmark.github.io/web-game-dsl/learn/kitchen-sink.md).

**A case study in how the options fit together.** It is the longest game here, because nothing is
left out. Look an option up in it rather than reading it from the top.

You are a sponge in a greasy sink. The game uses every GameSpec option, so it is
both the sample to copy from and the place to try an engine change.

```sh
npm ci
npm run demo:kitchen-sink                          # Vite opens the page
node demos/kitchen-sink/build.mjs <new-directory>  # one self-contained file
```

## How to play

Slide your thumb anywhere on the screen, or use the arrow keys or WASD. Bubbles fire by themselves.

1. **Scrub.** Pop the brown grease, then wipe up the orange droplet it leaves.
   A droplet grows back into grease when its ring runs out. Wipe up 15.
2. **Pull.** The plug comes loose. Touch it.
3. **Clog.** The drain gurgles, then the clog comes out. Grab the duck's
   tablets to launch homing fizz at it. Dodge trades places with a cork. Gunk circles it and soaks up bubbles.
4. **Rinse.** Touch the whirlpool to win. It also rinses off any suds.

A tablet also gives you suds for five seconds: a second shooter, and three
bubbles that circle you and scare grease away.

Soap heals. Soda cans burst, and a burst sets off other cans and hurts everyone.
It also leaves greasy things foaming. Foam eats at them and spreads by touch.
Cups are solid, so you and the grease have to go around them, and a burst
throws you back.
Grease and the clog's spit slow you for a second, or until you reach soap.
Marbles hurt you, but they also flatten grease. Corks don't hurt you, so kick
them at the grease. You lose when your health runs
out or after three minutes.

## Using it as a test game

- The page ticks off each engine feature when it happens in play. The list is
  [`features.ts`](features.ts).
- Pause, press **Features** and open the **Event log**, then use **Step one tick** to inspect a rule.
- **Show hit circles and ranges** draws what the rules see.
- Add `?autoplay` to the address to watch the bot from [`bot.ts`](bot.ts), which
  the tests also use. It plays the same winning run each time.

[`kitchen-sink.test.ts`](kitchen-sink.test.ts) fails when `spec.ts` gains an
option that the game doesn't use. To fix it, use the option in
[`game.ts`](game.ts) and add a line to `features.ts`.

## Patterns worth copying

| To get this | The rules do this |
| --- | --- |
| Damage once per touch, not every tick | A `proximity` rule with `enter` |
| A warning before a boss appears | `gurgle` has a `lifetime` and drops the clog on `expire` |
| Homing shots that fly straight until they lock on | `fizz` lists `seek` rules, then falls back to its launch `velocity` |
| Loot that drifts to the player | `sparkle` seeks the sponge at short range |
| A reward or state change when something is defeated | A drop with a `counter`, or a `count` condition that no more are left |
| A purchase | The `swap` command costs points, and soap becomes a tablet |
| Two things that trade places | The `dodge` command names a cork `with` the sponge, and `swap` moves both |
| Something solid | A `push` on the side that has to give way, as with cups |
| Something to kick | The cork: a `launch` on touch, with `friction` and an `edge` |
| A stronger hit while a counter is high | A contact's `when`: a cork hurts grease twice as much on a streak of 3 |
| Only a hard hit counts | A `speed` limit: a cork hurts grease only when it is moving |
| Something that falls | `fizz` has `gravity` until it locks on |
| Knockback | A `push` with a `distance`, as with a burst |
| Luck that can be repeated | A `chance` on the grease's sparkle, and the cups' glint |
| One rule for several kinds | `grease`, `pan` and `clog` share the `greasy` tag |
| Something that happens a moment into a phase | A timer with the `clog` state and the `sponge` as its `target` |
| Something that spreads | `fizzy` grants a tag, and touching that tag applies `fizzy` |
| Something fixed to its owner, which turns slowly | Foam is a `mount` on the duck, which has `turns` |
| A guard that comes back | The clog `carries` two orbiting `gunk`, with a `return` time |
| A power-up | A tablet applies `sudsy`, a status with an `emitter` and `carries` |
| Splitting without endless growth | One popped grease leaves one droplet that can grow back |

## Files

`game.ts` holds all the rules. `main.ts` draws snapshots and handles input,
`sprites.ts` paints the pictures once at start-up, and neither changes the rules.

## Checks

```sh
npx jest --runInBand demos/kitchen-sink
npm run check:fps
npx biome check demos/kitchen-sink
```
