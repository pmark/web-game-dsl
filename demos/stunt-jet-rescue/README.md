# Stunt Jet Rescue

People have fallen into the sea. Fly through hoops, dive under the waves and leap out again. Twice on the way the jet stops in the air and grows
rotors, and the camera looks down. Hold the ring on the rope over someone for a moment and they are aboard. When nobody waits any more, the jet
flies on by itself. The village stands at the airstrip and waves.

There is no button. One kind turns into another: `jetWet` in the water, `jetHover` at a stop, and `jetDown` to land. A stop lasts at most four
seconds for each person, and whoever is left behind waits for the next flight.

## The gift of the whale

The first flight shows balloons high over the waves that nobody can reach. In the second, the Coral Reef, a baby whale is caught in a
net under water. Swim into its four pink knots, and it is free. From then on the jet has the whale's tail: whoever comes out
of the water at full speed makes a Big Leap, twice as high as before, and the whale leaps beside it. Coming up slowly still just flies on.

The next levels are the first flight again, at sunset and at night, and now the balloons can be reached. All of them can be won without the gift. It is a
counter, `whales`, that stays with the player through `keeps`, and contacts in the sea's rules that ask for it with `when`. So it works
in every flight that has a sea.

| File | What it holds |
| --- | --- |
| [`game.ts`](game.ts) | Which flight each level is |
| [`sea-rescue.ts`](sea-rescue.ts) | People in the water at two stops, and balloons out of reach |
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
hoops        won 0, lost 8, stuck 0
```

`hoops` flies well and saves nobody.
