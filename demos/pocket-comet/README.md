# Pocket Comet

A small flicking game. Pull back anywhere and let go to flick the comet. Knock
all five moons into black holes before you run out of flicks. Each moon that
goes down gives one flick back. There are four tables. Sand and ice change how
things roll on the later ones, and blooms turn whatever eats them into a giant.

```sh
npx vite --open /demos/pocket-comet/                # play it while editing
node demos/pocket-comet/build.mjs <new-directory>   # one self-contained file
```

## What comes from what

| In the game | The rule |
| --- | --- |
| Pull back, let go | `flick` in [`play`](../../src/gamespec/play.ts), and a command with a `launch` |
| Moons roll and slow down | `friction` and `edge: 'bounce'` on every ball |
| A moon that is hit takes the speed | `bounce` with a `share` of 0.5 on both sides |
| Green springs throw things back | A contact with a `launch` |
| The red star goes off | It spawns a wide `blast`, and touching that is a `launch` too |
| Sand is slow and ice is fast | Wide circles that apply a status with a `friction` for one tick |
| Sinking several in one flick scores more | Each moon adds 1 to `chain`, then 100 `times` it. The flick uses `set` to put it back to 0 |
| Eating a bloom makes a giant | A contact that applies a status with a `size` for six seconds |
| You wait until everything lies still | A `count` of `launched` moves the game from `roll` to `aim` |
| Falling in costs you the flick | A spawn in the state `lost` brings a new comet |

No rule describes a trick shot. A moon can set off the star, the star can throw
three moons at once, and a spring can send one of them into a hole.

[`game.ts`](game.ts) holds the rules and `main.ts` draws them. To add a table,
add a list of places to `TABLES`. A test checks that it can be won.
