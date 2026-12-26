# Featherdown

A tribute to the 1979 arcade game Lunar Lander, with its own places, pictures
and sounds. Come down softly on a pad. Fuel is all you have: every landing gives
some back, every crash costs some, and the trip ends when it is gone.

```sh
npx vite --open /demos/featherdown/                 # play it while editing
node demos/featherdown/build.mjs <new-directory>    # one self-contained file
npm run trials -- featherdown 40                    # let four pilots try it
```

Hold a finger or the mouse down to burn, and slide it to lean. On a keyboard, up
burns, and left and right lean. Add `?autoplay` to watch a pilot.

## What comes from what

| In the game | The rule |
| --- | --- |
| Falling faster and faster | `gravity` on the lander's kind |
| The engine | A command with a `launch` that `adds`, given on every tick, with fuel as its `cost` |
| A soft touch lands and a hard one breaks | Two contacts, with a `speed` of `atMost` and `above` |
| A feather landing counts double | One more contact with a lower `atMost` |
| Little moons that pull | A wide unseen circle whose `launch` has a negative `speed` |
| Vents that push | A timer gives the vent a status that carries a wide circle, which pushes |
| Wreckage that tumbles down the hills | `drops` with the same `gravity`, on the same rocks |
| An empty tank isn't the end if you glide onto a pad | Nothing. The state `dry` only makes rock deadly |

No rule describes swinging around a moonlet to save fuel, or riding a vent to
soften a fall that is too fast. Both work.

## Files

- [`land.ts`](land.ts) makes each place from a number, and lays circles just under
  the ground so that it feels like one line.
- [`game.ts`](game.ts) has the rules, and [`trip.ts`](trip.ts) what goes from one
  place to the next.
- [`pilot.ts`](pilot.ts) turns a finger, the keys or a [bot](bot.ts) into orders.
  All three fly the same way.
- [`art.ts`](art.ts) draws it. The exhaust and dust are the engine's
  [sparks](../../src/gamespec/sparks.ts), which read the moonlets and vents from the
  rules, so they show where each one works. [`motes.ts`](motes.ts) drift in the same forces.
- [`looks.ts`](looks.ts) has the three palettes.

`npm run check:fps` measures it. Lines and pictures for a few hundred sparks were
too slow on a slow phone, so each one is a square on whole pixels.
