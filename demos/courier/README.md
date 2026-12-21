# Courier Run

Hold and drag to the gold parcel, then the green exit. Avoid the red patrol.
The round ends after 180 ticks (15 seconds at the scaffold's 12 Hz).

Stage into a new directory with

```sh
npm run scaffold:stage -- /tmp/courier-preview demos/courier/game.ts
```

Run the deterministic proof with

```sh
./node_modules/.bin/esbuild demos/courier/proof.ts --bundle --platform=node --format=esm --outfile=/tmp/courier-proof.mjs
node /tmp/courier-proof.mjs
```

The baseline route holds (7,3), then (18,6) after pickup, in arena units.
It wins at tick 20 with one delivery. Reducing speed to 0.55 wins at tick
28. Setting the deadline to 15 loses at tick 15 with zero deliveries.
Holding (12,6) collides at tick 31. The proof compares complete replay
snapshots and checks reset.

For a phone preview, press Start and hold near (35%,25%) of the canvas
until the parcel disappears. Move to (90%,50%) and hold for a win.
Restart and hold (60%,50%) to encounter the patrol. Restart again and
leave the canvas untouched for the timeout. Restart should restore
the parcel, counters and initial state.
