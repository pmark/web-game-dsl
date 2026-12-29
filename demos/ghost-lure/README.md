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

Slide a thumb anywhere to walk, or hold the arrow keys or WASD. Let go to stop. The game runs at 12 ticks per second.
Wait for the words above the arena, not the clock.

1. Press Start run. Do nothing. Within about three seconds a menu says "A ghost touched you" and "caught 0/2".
2. Press Try again. Hold Up until the child is beside the upper trap, and let go. Within about two seconds the ghost from the right
   is pulled in, and the words read "caught 1/2". Walk past the lower trap to the right edge.
   The second ghost is pulled in, and then a menu says "Yard one cleared" with two upgrade buttons, each at least 44 px tall.
3. Take Quick Feet or Decoy Lantern, and lead two more ghosts over the traps. The menu says "You won!" and that one more trap is unlocked.
4. Press Play again and win yard one: a third trap now sits at the centre of yard two.
5. Press Pause during a catch. Everything stands still until Resume.
6. The joystick on the panel leans with the thumb, and stands up straight when nobody holds it.
7. Phone check, upright and on its side: nothing scrolls, and buttons are at least 44 px.

`ghost-lure.test.ts` also wins both yards with only the eight ways of the arrow keys.
