# Fathom

A dive through ten floors that nobody drew. A number digs them, as mazes, caves
and chambers. Take every pearl to open the hatch, and get to the bottom fast.

```sh
npm ci
npx vite --open /demos/fathom/              # play it, or watch the AI
node demos/fathom/build.mjs <new-directory> # one self-contained file
node demos/fathom/practice.mjs [seed]       # let the AI practice, a few minutes
node demos/fathom/film.mjs <video.mp4>      # record its best dive, needs ffmpeg
```

Slide your thumb anywhere on the screen, or use the arrow keys or WASD.

## What to look for

- [`levels.ts`](levels.ts) digs the floors as map drawings. Each starts where the
  last hatch was. Pearls, jets and the hatch can always be reached without
  breaking coral, which only ever blocks a shortcut.
- [`game.ts`](game.ts) has the rules. They name tags, not pairs: anything
  `ramming` smashes anything `brittle`. An eel that swims into a jet therefore
  breaks coral and urchins as well.
- [`bot.ts`](bot.ts) is the AI. It is a search, not a trained model. It sees the
  whole floor, plans the quickest way through every pearl, and then practices
  from random moments of its best dive. `run.ts` holds what it found.
- [`film.ts`](film.ts) draws the saved dive one frame at a time, so a slow
  computer still makes a smooth video.

After changing the rules or the levels, run `practice.mjs` again. A test fails
while the saved dive no longer works.
