# Undertow

A toy, not a game: there is nothing to win. Up to 52,000 grains drift on a
screen, and you decide what pulls them. Tap to drop a stone, tap it again to take
it away, drag or flick it to move it. Hold a finger down to gather the grains, and
let go to throw them out.

```sh
node demos/undertow/build.mjs /tmp/undertow   # one page that needs no network
```

## What comes from what

Every stone is one line of [`sea.ts`](sea.ts), in the shape of the engine's
[`Field`](../../docs/gamespec-reference.md#field):

| In the toy | The rule |
| --- | --- |
| Well | `pull` |
| Spring | Negative `pull` |
| Whirl | `pull` with a little `swirl`. Each color settles into a ring where the two balance |
| Magnet | `pull` that is `charged`, so it draws one color and pushes the other |
| Wind | A drawn line that grains are dragged along |
| Letting go | A strong negative `pull` for a sixth of a second |

The orbit button lets the stones feel each other's fields. Two wells then circle
each other, unlike poles pair up and springs scatter the rest. No rule says so.
The grains of one color also glide farther than the other, which is why the
colors part around a well.

## How it stays smooth

- [`paint.ts`](paint.ts) draws all grains in one WebGL call. Their trails hold how
  much, how fast and which charge, never a color, so a [palette](palettes.ts)
  repaints everything at once.
- The page starts with the best picture and gives up grains and sharpness until
  the frames keep up. If less to draw doesn't help, the phone is saving power, and
  the page goes back.
- A browser without a graphics processor gets 600 grains and no haze. That is the version
  `npm run check:fps` measures on such a machine, so also try a real phone.
- `?best` keeps the best picture however slow it is, for taking pictures.

People who ask for reduced motion get a slower sea, and stones that hold still.
