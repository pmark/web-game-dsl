# Courier Run

Stand on the doorstep and watch the street for as long as you like. Then dash: grab
the parcels, dodge whatever is red and reach the letterbox. The clock gives you five
seconds, and it starts when you leave the step. Three tries, and the streets never run out.

[`spec.ts`](spec.ts) holds the rules, [`streets.ts`](streets.ts) thinks up the streets,
[`tour.ts`](tour.ts) lists the first hundred, [`route.ts`](route.ts) finds the way home, [`art.ts`](art.ts) and
[`game.ts`](game.ts) have the looks and sounds, and [`bot.ts`](bot.ts) the players
that test it. The scaffold draws it. Stage it into a new directory with

```sh
npm run scaffold:stage -- /tmp/courier demos/courier/game.ts
```

Open `/tmp/courier/index.html` and press Play, or add `?autoplay` to watch the planner.

## What comes from what

| In the game | The rule |
| --- | --- |
| The clock waits on the doorstep | A `proximity` rule whose `leave` starts the state that has the timer |
| A plan stays good | Everything on a street comes round again every four seconds |
| Traffic with uneven gaps | Several gates in one lane, each with an `emitter` that fires once a loop, at its own moment |
| A grate hisses before it blows | `hiss` does no harm, and drops `steam` when it expires |
| A miss costs a try and no waiting | A state that puts the parcels and the courier back while the street goes on |
| Wires spark before they are live | As the grates, with a wide `box` |
| Balls and boulders roll for ever and never stray | `bounce` along `x` and along `y`, which turns them straight back |
| A thumb that is still down after a miss doesn't run off again | `regrips: 'look'` in `game.ts`, which makes the joystick wait for a new press |
| The letterbox opens | A timer turns `shut` into `open` when the state that needs every parcel begins |
| Ticking when time runs low | A status carries an unseen clock with a `lifetime`, which drops a `tick` |

Whatever has the tag `hot` hurts, and whatever has the tag `solid` is in the way. A new
danger needs only a tag and a way to come round every loop. The proof finds it by its tag too.

## A hundred streets, and then no end

[`tour.ts`](tour.ts) has a line for each of the first hundred levels, with a name and a mix that no
other level has: "Night Shift: portcullis minefield car". The 24 things a street can be made of arrive one by one, up
to level 91. Ten districts of ten levels each have their own colors, and start a little easier than the last one ended.
Where everything lies is drawn anew in every game. After level 100 the mixes are drawn too, for ever.

The library does the rest. Its guide is [A hundred levels](../../docs/gamespec-authoring.md#a-hundred-levels).

1. [`createCrossing`](../../docs/gamespec-reference.md#createcrossing) runs a street for two loops with nobody
   moving, and notes where the danger is in each tick. From the doorstep, a courier then spreads out to every cell that could be
   reached, leaving at 15 moments of the loop. That says whether the letterbox can be reached with 0.6 seconds
   to spare, and how wide a berth the danger can be given. The wider and the more often, the easier the street.
2. [`createLevelMaker`](../../docs/gamespec-reference.md#createlevelmaker) throws out streets that can't be won,
   and keeps one that is about as easy as its level should be.
3. The planner then plays it by the real rules, and has to win at the first try, and again with the heart if there is one.

That takes about a quarter of a second on a computer. So the page thinks up the next
street while this one is played, about three milliseconds at a time.

A heart lies in every fourth street, unless it has three parcels, and off the way: bring it home and it gives a try back.
Whoever loses can go on at the first level of the farthest district they reached.

The mean ease of five streets for each level, from 1 for no trouble at all to 0 for impossible:

| Levels | 1–10 | 11–20 | 21–30 | 31–40 | 41–50 | 51–60 | 61–70 | 71–80 | 81–90 | 91–100 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Ease | 0.85 | 0.68 | 0.55 | 0.50 | 0.36 | 0.32 | 0.27 | 0.27 | 0.16 | 0.18 |

## Does looking matter?

Whole runs from level 1 to 100, without going on after a loss, by a planner that is a little late and strays a little:

| Late or early by up to | Strays by up to | Levels reached |
| --- | --- | --- |
| 0 | 0 | past 100, in the one run tried |
| 0.13 seconds | 0.4 | 40, 40, 51, 57, 58 |
| 0.23 seconds | 0.6 | 7, 16, 17, 21, 33 |
| 0.33 seconds | 0.8 | 4, 4, 6, 10, 16 |

Someone who runs straight for the parcels without looking doesn't get to level 5. These are bots. Whether it is fun
takes a person.

The first Courier Run, one round of ten seconds, lives on in
[`scripts/courier-benchmark`](../../scripts/courier-benchmark/spec.ts), where
`scripts/lab-parity.mjs` checks it on the Lab's older runtime.
