# Ghost Lure

A wisp of light sits in a 20 by 20 arena. Ghosts always drift toward it.
Touching a ghost, or a salt circle, ends the run. Ghosts that cross a salt
circle are caught. Win yard one, choose one upgrade, then win yard two.
Winning yard two unlocks a second salt circle for later runs in the same page session.

## Run

- Build one self-contained page: `node demos/ghost-lure/build.mjs <new-empty-directory>`, then open its `index.html`.
- Tests and bars: `npx jest --runInBand demos/ghost-lure`
- Types: `npx tsc --noEmit --strict --skipLibCheck --target es2022 --lib es2023,dom --module esnext --moduleResolution node --types jest,node demos/ghost-lure/*.ts src/gamespec/*.ts`
- Lint: `npx biome check demos/ghost-lure`

## Browser QA

Coordinates are percentages of the square arena, measured from its top-left corner.
Each tap or drag sets a destination. The wisp keeps moving toward the last one.
Ticks run at 12 per second, so tick 24 is about two seconds after Start.

1. Press Start run. Tap (50%, 50%) and do nothing else. The run should end as lost within about one second, because the wisp drifts into the salt circle.
2. Press Start run again and play yard one with these taps, in order:
   (60%, 5%) at once; (76%, 19%) at 0.6 s; (93%, 82%) at 2 s; (43%, 71%) at 3.5 s;
   (27%, 69%) at 3.9 s; (30%, 93%) at 4.1 s; (21%, 34%) at 4.7 s; (5%, 11%) at 4.7 s;
   (93%, 57%) at 6.8 s; (33%, 17%) at 7.4 s; (14%, 16%) at 7.5 s; (92%, 66%) at 7.7 s.
   The run should reach the choice screen at about 8 s with the status "Yard one cleared".
3. Tap Take Quick Feet. Its explanation should read "about 57% faster". Yard two starts at tick 0.
4. Verify the unlock line says "Win once to unlock" before any win, and "Unlocked" after yard two is won.
   A loss in either yard leaves the unlock unchanged.
5. Phone check: at 390 px width, the arena, buttons (44 px or more) and text should fit without horizontal scrolling.

Touch steering and the frame-by-frame look were not exercised by automated tests. Verify them by hand.
