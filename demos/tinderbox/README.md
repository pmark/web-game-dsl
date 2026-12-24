# Tinderbox

One room for trying the rules that combine: tags, statuses, triggers and chain
limits. Pick any of four powers, then defeat 45 enemies in 90 seconds.

```sh
npm ci
npx vite --open /demos/tinderbox/              # play it
node demos/tinderbox/build.mjs <new-directory> # one self-contained file
```

Drag, move the mouse or use the arrow keys. You shoot by yourself. Add
`?autoplay` to the address to watch the bot from [`bot.ts`](bot.ts).

## What to look for

The page lists seven combinations and ticks each one off when it happens. No
rule mentions any of them. For example, beetles have no `flammable` tag, so fire
can't hurt them. Oil makes whatever touches it `oily`, and `oily` grants
`flammable`. With Oil shots and Ember shots together, beetles burn.

One contact rule starts every fire: `hot` lights `flammable`. The brazier, ember
shots, explosions and anything already burning are all `hot`.

## What the bot measured

100 runs for each choice, each on a slightly different path. The bot avoids
enemies, oil and fire, but isn't told which powers it has. Its win rate shows how
powers affect each other, not how hard the room is for a person.

| Powers | Wins | Ticks per run with a beetle on fire |
| --- | --- | --- |
| None | 23% | 0 |
| Oil | 15% | 89 |
| Ember | 85% | 38 |
| Oil, Ember | 93% | 223 |
| Volatile | 41% | 0 |
| Ember, Volatile | 93% | 15 |
| Oil, Ember, Volatile | 32% | 139 |
| Ember, Frost | 53% | 33 |

Oil alone makes the bot worse, because it slips in its own puddles. With embers
it helps. Add explosions and the same trail becomes the biggest danger in the
room. Frost puts out the fires that embers start.

## Files

`game.ts` holds all the rules. Each entry in `powers` only adds its own data to
the room. `discoveries.ts` recognises combinations from snapshots, `main.ts`
draws and handles input, and `sprites.ts` paints the pictures. None of those
three changes the rules.

```sh
npx jest --runInBand demos/tinderbox
npm run check:fps
```
