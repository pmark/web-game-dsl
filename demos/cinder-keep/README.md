# Cinder Keep

A short roguelite: five rooms, each with three waves, and a boss in the last.
After each room you choose one of three upgrades. Hearts, gold and upgrades
carry over.

```sh
npm ci
npx vite --open /demos/cinder-keep/              # play it
node demos/cinder-keep/build.mjs <new-directory> # one self-contained file
```

Slide your thumb anywhere on the screen, or use the arrow keys or WASD. You shoot by yourself. Defeats pay
gold. The buttons, or keys 1, 2 and 3, build, upgrade and sell totems. Each acts
on the nearest one it can: Build on a free pad, Upgrade on a plain totem. Add `?autoplay` to the address to
watch the bot.

## How it is made

A GameSpec is one room. `keepRoom` in [`game.ts`](game.ts) turns a plan (seed,
room number, health, gold and upgrades) into a spec, starting from
[Tinderbox's room](../tinderbox/README.md). Its seven powers are upgrades here
with no changes. [`run.ts`](run.ts) makes the next plan from the end of a room.

| Piece | Where |
| --- | --- |
| Gold for a defeat | A drop with a `counter` |
| A wave starts when the last is cleared | Spawns with a `state`, and a `count` condition |
| Build, upgrade and sell | `commands`, whose effect is `become` |
| Hearts carried from the last room | `health` on the hero's spawn |
| Different rooms from a seed | `encounter`, which spends a budget on enemies |
| A keep number to type or roll | [`createDice`](../../docs/gamespec-reference.md#createdice) |
| Hearts, gold, buttons and menus | [`hud.tsx`](hud.tsx), in the engine's [React overlay](../../docs/gamespec-authoring.md#add-a-hud-or-menus-with-react) |
| The saved unlock | `progress` and `readSave`. The page keeps it for each player with `openRecord` |

The rules themselves have no randomness. All luck comes from the seed while a
room is being made, so the same seed, choices and input replay exactly.

Totems shoot the player's own bolts. Oil, Ember, Frost and Heavy shots therefore
change every totem too, and no rule says so. The king's coals are `hot`, so they
light slimes, moths and any oil you leave near him.

## What the bot measured

90 runs with different seeds, taking a different offer in turn. The bot dodges
well but plans nothing, so use this to compare, not to judge how hard it is for a
person.

| | Runs that clear the keep |
| --- | --- |
| Builds and upgrades totems | 68% |
| Never builds | 11% |

A room takes the bot from 35 seconds at first to about 95 at the end.

```sh
npx jest --runInBand demos/cinder-keep
npm run check:fps
```

## 3D background

`backdrop.ts` describes the forge under the keep, drawn with ThreeJS behind the
game. The camera directs itself. Add `?backdrop=off` to the address to play
without it, or `?backdrop=force` to draw it on a computer without a graphics
processor, which is slow.
