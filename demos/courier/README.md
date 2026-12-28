# Courier Run

Stand on the doorstep and watch the street for as long as you like. Then dash: grab
the parcels, dodge whatever is red and reach the letterbox. The clock gives you five
seconds, and it starts when you leave the step. Three tries, and the streets never run out.

[`spec.ts`](spec.ts) holds the rules, [`streets.ts`](streets.ts) thinks up the streets,
[`route.ts`](route.ts) proves that each can be won, [`art.ts`](art.ts) and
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
| A thumb that is still down after a miss doesn't run off again | `regrips: 'look'` in `game.ts`, which makes the joystick wait for a new press |
| The letterbox opens | A timer turns `shut` into `open` when the state that needs every parcel begins |
| Ticking when time runs low | A status carries an unseen clock with a `lifetime`, which drops a `tick` |

Whatever has the tag `hot` hurts, and whatever has the tag `solid` is in the way. A new
danger needs only a tag and a way to come round every loop. The proof finds it by its tag too.

## Streets for ever

A level draws up to eight streets or so from its number. Each one is played before anybody sees it:

1. It runs for two loops with nobody moving, to note where the danger is in each tick.
2. From the doorstep, a courier spreads out to every cell that could be reached, leaving at
   15 moments of the loop. That says whether the letterbox can be reached with 0.6 seconds
   to spare, and how wide a berth the danger can be given.
3. Streets that can't be won are thrown out. The level keeps one that is about as easy as it
   should be, from 0.88 in level 1 down to 0.08.
4. The planner then plays it by the real rules, and has to win at the first try, and again with the heart if there is one.

Finding one takes about a tenth of a second on a computer. So the page thinks up the next
street while this one is played, about three milliseconds at a time.

New things arrive in levels 1, 3, 5, 7, 8 and 11, and from level 10 every fifth street is all of a
kind. A heart lies in every fourth street, off the way: bring it home and it gives a try back.

## Does looking matter?

Whole runs, stopped at level 25, by a planner that is a little late and strays a little:

| Late or early by up to | Strays by up to | Levels reached in seven runs |
| --- | --- | --- |
| 0 | 0 | 25 in both of two runs |
| 0.13 seconds | 0.4 | 8, 16, 20, 21, 23, 25, 25 |
| 0.23 seconds | 0.6 | 7, 8, 9, 10, 13, 14, 16 |
| 0.33 seconds | 0.8 | 1, 2, 2, 4, 7, 11, 13 |

Someone who runs straight for the parcels without looking doesn't get to level 5. These are bots. Whether it is fun
takes a person.

The first Courier Run, one round of ten seconds, lives on in
[`scripts/courier-benchmark`](../../scripts/courier-benchmark/spec.ts), where
`scripts/lab-parity.mjs` checks it on the Lab's older runtime.
