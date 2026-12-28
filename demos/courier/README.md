# Courier Run

Slide your thumb to run the blue courier. Pick up both gold parcels, dodge the two red
patrols, and reach the green exit before the 10-second countdown ends.

## Stage and test

Run these from the repository root. The output directory must be new.

```sh
npm run scaffold:stage -- /tmp/courier-preview demos/courier/game.ts
npm run check:fps -- /tmp/courier-preview/index.html
npm test -- --runInBand demos/courier src/__tests__/lab-parity
```

The staged page uses the normal scaffold. To verify the same rules on the exact
runtime loaded by Lantern Run and Beacon Defense, run
`node scripts/lab-parity.mjs <lab checkout>`. This checks the pinned runtime
even when the scaffold is built from newer GameSpec source. The winning input
in [route.json](route.json) lists `[ticks, x, y]` runs in arena units.

## Two spec edits

Each comparison changes one number in the two-parcel round and replays the
same input at 12 ticks per second. Score is the `delivered` counter.

| Edit | Before | After |
| --- | --- | --- |
| Courier pointer speed, 0.8 → 0.65 units per tick | Win at tick 44, score 1 | Win at tick 45, score 1 |
| Round budget, 15 → 10 seconds, holding short of the exit for seven seconds | Win at tick 129, score 1 | Timeout at tick 120, score 0 |

Both tuned settings are kept in the game.

## Spec boundary

Pickups, patrol movement, collision, the exit gate, the countdown and outcomes
are all GameSpec rules. The repeating timer decrements a counter that the
scaffold displays. A pickup counter opens the exit after the last parcel and
works on the Lab's pin. No gameplay rule needs game-specific JavaScript.

Canvas drawing, touch input and restart belong to the shared scaffold. The
courier's colors and instructions are presentation. A reusable scaffold gap is
that it prints raw counters and a generic `lost` for both a hit and a timeout.
A different timed game needing distinct messages for each outcome would be a
reason to add reusable result labels to the scaffold.

## Phone QA

1. Open the staged build through the Lab's Tailnet preview on a phone and tap
   **Start**. Check that both red patrols move and `seconds` counts down.
2. Rest a thumb anywhere and slide it to run to roughly (35%, 25%) and then (35%, 75%)
   of the canvas, to collect both parcels. Run down to (35%, 90%). When the middle
   patrol is heading up past the center, run across to (90%, 90%), then up to the
   exit at (90%, 50%).
   Check `delivered: 1` and `won`.
3. Tap **Play again**. Stand at (60%, 50%) until the middle patrol makes contact.
   Check `hit: 1` and `lost`.
4. Tap **Play again** and idle for 10 seconds. Check `seconds: 0`, `hit: 0` and
   `lost`. Tap **Play again** to restore the two parcels and 10 seconds. Holding
   and dragging on the arena should leave the page position and zoom steady.
