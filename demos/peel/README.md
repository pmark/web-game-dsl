# Peel

Pull the skin off an orange. A slow pull lifts a wide sheet. A fast one leaves a
narrow strip, and too much force splits the skin, first of all at its cracked
spots. Finish for one star, in at most 5 pieces for another, and within 15 seconds
for the third. The two are at odds, and that is the game.

Drag loose skin to peel. Drag anywhere else to roll the orange.

```sh
node demos/peel/build.mjs /tmp/peel   # one page that needs no network
```

## What comes from what

[`peel.ts`](peel.ts) holds the rules and draws nothing. The skin is a net of about
a thousand cells, each glued to the fruit and bonded to its neighbors. There are
only three rules:

| Rule | What it says |
| --- | --- |
| Glue drains | While a hand pulls, skin that is lifted pulls on the cells beside it, and wears their glue away with time |
| Bonds tear | A bond that is stretched too far wears out, sooner the further it is stretched |
| Spots are weak | Bonds near a cracked spot take a quarter of the stretch |

Nothing in the code decides how wide a strip is or where a flap splits:

| In the game | Why |
| --- | --- |
| A slow pull takes a wide sheet | Glue needs time to drain, and a slow pull gives it to more cells |
| A fast pull takes a narrow strip | The bonds at its sides wear out before the glue beside them does |
| A flap splits at a cracked spot | The load runs through all of its bonds, and the weak ones go first |
| A strip narrows to a point | The narrower it is, the more each bond carries |
| A pull along a tear widens it | The last whole bond at its tip carries the most |

The ring around the finger shows how near the skin is to splitting.

## Another thing to peel

`ORANGE` is a `Skin`, which is a handful of numbers. More `glue` and `strength`
with no `spots` would be a sticker. Less `strength` would be an egg. For now
everything that is peeled is a ball, and [`paint.ts`](paint.ts) holds the pictures
of the orange.

## How it stays smooth

- Skin that nobody has touched is one still shape. Only loose skin is worked out and
  sent again in each frame, and pieces that lie still are left alone.
- The page starts with the best picture and gives up sharpness and shadows until the
  frames keep up.
- A browser without a graphics processor gets fewer cells, no bumps and a coarse
  picture. That is the version `npm run check:fps` measures on such a machine, so
  also try a real phone.
- `?autoplay` lets a bot play. `?best` keeps the best picture however slow it is
  and holds still after three seconds, for taking pictures.
