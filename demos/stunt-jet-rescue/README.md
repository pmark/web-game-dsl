# Stunt Jet Rescue

People have fallen into the sea. Fly there, dive under the waves and leap out again. Twice on the way the jet stops in the air and grows
rotors, and the camera looks down. Hold the ring on the rope over someone for a moment and they are aboard. When nobody waits any more, the jet
flies on by itself. The village stands at the airstrip and waves.

There is no button. One kind turns into another: `jetWet` in the water, `jetHover` at a stop, and `jetDown` to land. A stop lasts at most four
seconds for each person, and whoever is left behind waits for the next flight.

## Something else every few seconds

There are no hoops here, because flying through one ring after another got boring fast. Each stretch has short scenes that ask for different things:

- **Lost baby turtles** follow whoever touches them, in a line that grows.
- **Jellyfish** scatter the whole line at a bump. The turtles float about for a while and can be fetched again. Nobody loses for it.
- **Ships** are as wide as the way. Dive under them, or leap over them.
- **Chicks on balloons** hang high in the sky, mostly over ships, with a whale's tail on each balloon. That is who can help them.

## The gift of the whale

In the second flight, the Coral Reef, a baby whale is caught in a net under water. Swim into its four pink knots, and it is free. The flight
waits while it swims to the jet to say thank you, with a fanfare and "New power!". From then on a bright whale's tail is always on the jet.

The player sets it off. Diving deep charges the tail, which glows, and coming up out of the water while it glows is a Big Leap. Right after the
gift, stars show the way: deep down, then up. The whale leaps along.

The next levels are the first flight again, at sunset and at night, and now the chicks can be reached. All of them can be won without the gift. It is a
counter, `whaleTail`, that stays with the player through `keeps`, and contacts in the sea's rules that ask for it with `when`. So it works
in every flight that has a sea.

| File | What it holds |
| --- | --- |
| [`game.ts`](game.ts) | Which flight each level is |
| [`sea-rescue.ts`](sea-rescue.ts) | People in the water at two stops, and the scenes in between |
| [`coral-reef.ts`](coral-reef.ts) | The whale, its net and its knots |
| [`reef.ts`](reef.ts) | What both flights share: how the window lies in the sea, and the reef at its bottom |
| [`models.ts`](models.ts) | People, coral, a wreck and whales as lists of plain shapes |
| [`bot.ts`](bot.ts) | The players that test it |

Everything else comes from the [kit of Stunt Jet](../stunt-jet/README.md#make-another-flight-from-it).

```sh
npm run scaffold:stage -- /tmp/stunt-jet-rescue demos/stunt-jet-rescue/game.ts
```

`npm run trials -- stunt-jet-rescue 8` plays each of the four levels twice:

```text
idle         won 0, lost 8, stuck 0
circler      won 0, lost 8, stuck 0
slow         won 8, lost 0, stuck 0
slam         won 0, lost 8, stuck 0
ace          won 8, lost 0, stuck 0
passer       won 0, lost 8, stuck 0
```

`passer` flies well and saves nobody.
