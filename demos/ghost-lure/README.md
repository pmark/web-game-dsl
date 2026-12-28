# Ghost Lure

You are a child in pajamas with a lantern, and ghosts can't resist its light. They always drift toward you, and touching one ends the run.
You can walk through a trap safely. A ghost that touches a trap's ring is caught, and that trap is used up.
Each yard is won only by catching enough ghosts: two in yard one and two in yard two, shown as caught/needed.
Running out of time is a loss. Win yard one, choose Quick Feet or Decoy Lantern, then win yard two.
Winning a run unlocks a third trap in yard two for later runs in the same page session.

## How it is drawn

Every picture is drawn in code, in arena units, so nothing is downloaded.
What moves in a loop is drawn once for each step of it and then copied, because drawing it all in every frame took the game
from 60 to 17 frames per second on a slowed phone-sized page. For the same reason the grass has a canvas of its own.

- `art.ts` has the child, the ghosts, the traps, the lantern and the two yards. Each function draws one of them around (0, 0).
- `capture.ts` says what a catch looks like at any time after it. The trap's light grabs the ghost and pulls it into another
  dimension, the doors slam, the ghost bangs on the inside, and the trap folds up and winks away. Change `PARTS` to change the timing.
  `catchesIn` finds the catches in what [left the world](../../docs/gamespec-reference.md#departure) in a tick, so the rules know nothing about it.
- `scene.ts` draws a run, and `how.ts` draws the moving picture on the first screen that shows how to play without words.

## Run

- Build one self-contained page: `node demos/ghost-lure/build.mjs <new-empty-directory>`, then open its `index.html`.
- Tests and bars: `npx jest --runInBand demos/ghost-lure`
- Types: `npx tsc --noEmit --strict --skipLibCheck --target es2022 --lib es2023,dom --module esnext --moduleResolution node --types jest,node demos/ghost-lure/*.ts src/gamespec/*.ts`
- Lint: `npx biome check demos/ghost-lure`

## Browser QA

Coordinates are percentages of the square arena from its top-left corner. A tap or drag sets a destination;
the child keeps walking to the last one. The game runs at 12 ticks per second. Wait for the words above the arena, not the clock.

1. Press Start run. Do nothing. Within about three seconds a menu says "A ghost touched you" and "caught 0/2".
2. Press Try again. Tap (10%, 25%). Wait for "caught 1/2" (about two seconds). Tap (87.5%, 80%).
   The second ghost is pulled in, and then a menu says "Yard one cleared" with the two upgrade buttons, each at least 44 px tall.
3. Tap Take Quick Feet. The words read "Yard two" and "caught 0/2". Tap (92.5%, 40%), wait for "caught 1/2", then tap (90%, 80%). The menu says "You won!".
4. It also says that one more trap is unlocked. Press Play again and repeat step 2, then Take Quick Feet:
   a third trap now sits at the centre of the arena, at (55%, 50%). Tap (90%, 80%) once: you win in about a second.
5. On a fresh page load (no unlock), the same single tap at (90%, 80%) in yard two loses, because the extra trap is missing.
6. Take Decoy Lantern instead in a fresh page: a yellow lantern appears near (65%, 20%). Tap (90%, 80%) once and you win.
7. Phone check, upright and on its side: nothing scrolls, and buttons are at least 44 px.

An automated version of these steps, before the menus were added, ran in headless Chrome with touch input; its result is in RECORD.md.
