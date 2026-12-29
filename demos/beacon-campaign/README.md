# Beacon Defense

A lamp barge sails down a winding sea canyon and never stops. You sail the beacon
that guards it.

- Hold and slide to sail. Let go and the beacon comes to rest. It shoots by itself,
  but only at what is inside its ring.
- Wrecks block the way. Go ahead and break them before the barge gets there.
- Drifters fly in over the cliffs. Be back before they reach the barge, which
  can take three hits.
- The lamp pushes you away, so you can't sit on top of what you protect.
- Wind bends your shots, and pushes you too.
- Whirlpools swallow drifters, for points. They only spit you out.
- An ember in a cove doubles your fire for 8 seconds, if you have the time to fetch it.
- After the harbor you tap a coast on the sea chart: whirlpools and fast drifters, or hard
  wind and more wrecks. Both lead to the lighthouse.
- The chart shows how many of its three lamps each place was won with, and is still there on the
  next visit. Every 3 lamps put an extra ember in every canyon, up to 3, so it pays to go back.

[`spec.ts`](spec.ts) holds the rules and the four places, [`game.ts`](game.ts) the looks
and sounds, [`map.ts`](map.ts) the sea chart, and [`bot.ts`](bot.ts) the players that test it. The scaffold draws it:

```sh
npm run scaffold:stage -- /tmp/beacon demos/beacon-campaign/game.ts
```

Open `/tmp/beacon/index.html` and press Play. Add `?autoplay` to watch the bot.

## Where it comes from

The first version here was a gate that stood still, and one good spot to stand in won
every battle. pmark turned it into an escort in the Arcadia Lab, with a lamp that pushes the
beacon away and wind that bends shots. This one builds on that: the canyon,
the wrecks, the whirlpools and the embers are new. [Its tests](beacon-campaign.test.ts) park
the beacon in 11 spots along every canyon, and lose from all of them.

## What comes from what

| In the game | The rule |
| --- | --- |
| The canyon | `createCanyon`: a `course` for the barge, `banks` for the cliffs, `paint` for the picture |
| A barge that never stops | `path` movement |
| Sailing | The scaffold's `pilot`, and `friction` that brings the beacon to rest |
| The lamp that pushes | An unseen `halo` that the barge carries, with a `launch` that `adds` |
| Wind | A wide unseen circle, with a `launch` that `adds` and has a `way` |
| Whirlpools | Two `launch` effects, one that pulls and one with `around` |
| An ember | A status that grants a second `emitter` |
| The sea chart and a journey that is kept | `places` in the definition, with its `map` |
| Extra embers for saved lamps | `marks` in `places`, which each `spec` gets the total of |
